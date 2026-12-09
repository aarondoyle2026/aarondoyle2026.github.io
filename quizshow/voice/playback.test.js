const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

// Exercise the actual browser playback code with controlled network/audio failures.
const source = fs.readFileSync(path.join(__dirname, '../tv.js'), 'utf8');
const playback = source.slice(source.indexOf('  /* ---------- Dessie\'s recorded voice'), source.indexOf('  /* ---------- questions'));
const cancellation = source.slice(source.indexOf('  function stopVoice()'), source.indexOf('  /* ---------- Dessie on the move'));
function setup(manifest, failures = {}) {
  const spoken = [], played = [], pending = [], timers = [], cleared = [], talks = [], motionLevels = [], intervals = new Map();
  let intervalId = 0;
  const audio = {
    destination: {}, currentTime: 0,
    createGain: () => ({ connect() {}, gain: {} }),
    decodeAudioData(raw, success, failure) {
      if (failures.decode) failure(); else success({ file: Buffer.from(raw).toString('utf8').replace(/^voice\//, ''), ...(failures.samples ? { getChannelData: () => failures.samples, sampleRate: 1000 } : {}) });
    },
    createBufferSource() {
      return { connect() {}, stop() {}, start() { played.push(this.buffer); pending.push(() => this.onended && this.onended()); } };
    }
  };
  function XHR() {}
  XHR.prototype.open = function (method, url) { this.url = url; };
  XHR.prototype.send = function () {
    if (this.responseType === 'json') { this.response = manifest; this.onload(); return; }
    if (failures.defer) { pending.push(() => this.onerror()); return; }
    if (failures.timeout) { this.ontimeout(); return; }
    this.status = failures.missing === this.url ? 404 : 200;
    this.response = Uint8Array.from(Buffer.from(this.url)).buffer;
    this.onload();
  };
  const elements = { bubble: { classList: { remove() {} } }, btext: {}, host: failures.samples ? { dessieActor: { setLevel: value => motionLevels.push(value) } } : null };
  const ctx = {
    XMLHttpRequest: XHR, Date, RegExp, Object, Math,
    ac: () => audio, LVL: [0, 1], OPT: { voice: 1 },
    S: {}, mood() {}, talking: on => talks.push(on), $: id => elements[id],
    typeI: null, talkT: null, sayT: 'pending-speech',
    setInterval(fn, ms) { const id = ++intervalId; intervals.set(id, { fn, ms }); return id; }, clearInterval(id) { intervals.delete(id); },
    setTimeout(fn, ms) { if (ms === 180) pending.push(fn); else timers.push({ fn, ms }); return 1; }, clearTimeout(id) { cleared.push(id); },
    window: { speechSynthesis: { cancel() {} } }, speak: text => spoken.push(text)
  };
  vm.createContext(ctx);
  vm.runInContext(cancellation + playback, ctx);
  return { ctx, spoken, played, pending, timers, cleared, talks, motionLevels, intervals, audio, drain() { for (let guard = 0; pending.length && guard < 100; guard++) pending.shift()(); } };
}

test('matches named lines and plays joined lines in order', () => {
  const h = setup({ clips: { '{n}, well done!': 'first.mp3', 'Catch!': 'second.mp3' } });
  h.ctx.say('Aaron, well done! Catch!');
  h.drain();
  assert.equal(h.played.length, 2);
  assert.deepEqual(h.played.map(buffer => buffer.file), ['first.mp3', 'second.mp3']);
  assert.deepEqual(h.spoken, []);
  assert.equal(h.ctx.S.msg, 'Aaron, well done! Catch!');
});

test('falls back to device speech before either clip when the second file is missing', () => {
  const h = setup({ clips: { 'Well done!': 'first.mp3', 'Catch!': 'second.mp3' } }, { missing: 'voice/second.mp3' });
  h.ctx.say('Well done! Catch!');
  h.drain();
  assert.equal(h.played.length, 0);
  assert.deepEqual(h.spoken, ['Well done! Catch!']);
});

for (const failure of ['decode', 'timeout']) {
  test(`falls back when clip ${failure} fails`, () => {
    const h = setup({ clips: { 'Catch!': 'catch.mp3' } }, { [failure]: true });
    h.ctx.say('Catch!');
    assert.deepEqual(h.spoken, ['Catch!']);
  });
}

test('a late network failure cannot speak over a newer line', () => {
  const h = setup({ clips: { 'Catch!': 'catch.mp3' } }, { defer: true });
  h.ctx.say('Catch!');
  h.ctx.say('Another line.');
  h.drain();
  assert.deepEqual(h.spoken, ['Another line.']);
});

test('uses Android speech when a recorded file is missing', () => {
  const h = setup({ clips: { 'Catch!': 'catch.mp3' } }, { missing: 'voice/catch.mp3' });
  const android = [];
  h.ctx.window.AndroidTTS = { ready: () => true, speak: text => android.push(text) };
  h.ctx.say('Catch!');
  assert.deepEqual(android, ['Catch!']);
  assert.deepEqual(h.spoken, []);
});

test('uses device speech if the manifest has not been generated', () => {
  const h = setup(null);
  h.ctx.say('Hello!');
  assert.deepEqual(h.spoken, ['Hello!']);
});

test('recorded speech cancels pending browser speech and prior Android speech', () => {
  const h = setup({ clips: { 'Catch!': 'catch.mp3' } });
  let stopped = 0;
  h.ctx.window.AndroidTTS = { stop() { stopped++; } };
  h.ctx.say('Catch!');
  h.drain();
  assert.ok(h.cleared.includes('pending-speech'));
  assert.equal(stopped, 1);
  assert.equal(h.played.length, 1);
  assert.deepEqual(h.spoken, []);
});

const selectedCatalog = require('./catalog').load({ env: {}, includeParty: false });
const selectedManifest = {
  voice: selectedCatalog.voice,
  model: selectedCatalog.model,
  clips: Object.fromEntries(selectedCatalog.items.map(item => [item.t, item.file]))
};
function displayText(template) {
  const values = { n: "Áine O'Brien", v: 'C.J. (Junior)', s: '1,250', c: 'Science & Nature' };
  return template.replace(/\{([nvsc])\}/g, (_, key) => values[key]);
}

test('all 117 selected game templates resolve to their exact recording and preserve displayed names', () => {
  assert.equal(selectedCatalog.items.length, 117);
  assert.equal(selectedManifest.voice, require('./config.json').voice);
  assert.equal(selectedManifest.model, 'eleven_v4');
  const h = setup(selectedManifest);
  for (const item of selectedCatalog.items) {
    const displayed = displayText(item.t);
    assert.deepEqual(Array.from(h.ctx.clipsFor(displayed)), [item.file], item.t);
    h.ctx.say(displayed);
    h.drain();
    assert.equal(h.played.at(-1).file, item.file, item.t);
    assert.equal(h.ctx.S.msg, displayed);
  }
  assert.equal(h.played.length, 117);
  assert.deepEqual(h.spoken, []);
});

test('every opening and sign-off combination plays both actual catalog clips in order', () => {
  const combinations = [['open', 'lobby'], ['outro', 'again']];
  const h = setup(selectedManifest);
  let totalClips = 0;
  for (const [firstGroup, secondGroup] of combinations) {
    const first = selectedCatalog.items.filter(item => item.group === firstGroup);
    const second = selectedCatalog.items.filter(item => item.group === secondGroup);
    assert.ok(first.length && second.length);
    for (const a of first) for (const b of second) {
      const displayed = displayText(a.t) + ' ' + displayText(b.t);
      assert.deepEqual(Array.from(h.ctx.clipsFor(displayed)), [a.file, b.file]);
      h.ctx.say(displayed);
      h.drain();
      assert.deepEqual(h.played.slice(-2).map(buffer => buffer.file), [a.file, b.file]);
      totalClips += 2;
    }
  }
  assert.equal(h.played.length, totalClips);
  assert.deepEqual(h.spoken, []);
});

test('an unrecorded suffix uses device speech instead of losing the extra instructions', () => {
  const h = setup(selectedManifest);
  const joined = selectedCatalog.items.find(item => item.group === 'joined');
  const displayed = displayText(joined.t) + " You're the captain, so your phone has the Start button.";
  assert.equal(h.ctx.clipsFor(displayed), null);
  h.ctx.say(displayed);
  h.drain();
  assert.equal(h.played.length, 0);
  assert.deepEqual(h.spoken, [displayed]);
});

test('recorded sequence durations include the gap and preserve existing minimum waits', () => {
  const h = setup({
    clips: { 'First line.': 'first.mp3', 'Second line.': 'second.mp3' },
    durations: { 'first.mp3': 12.64, 'second.mp3': 3.25 }
  });
  h.ctx.S.msg = 'First line.';
  assert.equal(h.ctx.voiceDelay(9500), 13140);
  assert.equal(h.ctx.voiceDelay(15000), 15000);
  h.ctx.S.msg = 'First line. Second line.';
  assert.equal(h.ctx.voiceDelay(9500), 16570);
  h.ctx.OPT.voice = 0;
  assert.equal(h.ctx.voiceDelay(9500), 9500);
});

test('missing or invalid duration metadata leaves legacy transition timing intact', () => {
  for (const duration of [undefined, 0, -1, '12', NaN, Infinity]) {
    const h = setup({ clips: { 'Catch!': 'catch.mp3' }, durations: { 'catch.mp3': duration } });
    h.ctx.S.msg = 'Catch!';
    assert.equal(h.ctx.voiceDelay(3500), 3500);
  }
  const h = setup({ clips: { 'First line.': 'first.mp3', 'Second line.': 'second.mp3' }, durations: { 'first.mp3': 12 } });
  h.ctx.S.msg = 'First line. Second line.';
  assert.equal(h.ctx.voiceDelay(3500), 3500);
  h.ctx.S.msg = 'An unrecorded line.';
  assert.equal(h.ctx.voiceDelay(3500), 3500);
});

test('automatic round introductions wait for the full selected recording before the next spoken cue', () => {
  const roundNames = ['build', 'fastest', 'bomb', 'clock', 'steal', 'final'];
  const rounds = selectedCatalog.items.filter(item => item.group === 'round');
  const templates = Object.fromEntries(roundNames.map((name, i) => [name, rounds[i].t]));
  const durations = { [rounds[0].file]: 4.2, [rounds[2].file]: 10.6, [rounds[5].file]: 14.4 };
  const h = setup({ ...selectedManifest, durations });
  let round = 'final';
  const scheduled = [];
  Object.assign(h.ctx, {
    ROUNDS: roundNames, LEN: { std: { q: 5, b: 2 } }, LINES: { round: templates },
    rt: () => round, SFX: { sting() {} }, sync() {}, hostTrip() {},
    afterTitle() {}, later(fn, ms) { scheduled.push({ fn, ms }); }
  });
  vm.runInContext(source.slice(source.indexOf('  function nextRound()'), source.indexOf('  function afterTitle()')), h.ctx);
  for (const [name, expected] of [['final', 14900], ['bomb', 11100], ['build', 9500]]) {
    round = name;
    h.ctx.S.ri = roundNames.indexOf(name) - 1;
    h.ctx.S.len = 'std';
    h.ctx.nextRound();
    assert.equal(scheduled.at(-1).ms, expected, name);
    assert.equal(scheduled.at(-1).fn, h.ctx.afterTitle);
    h.drain();
  }
  h.ctx.OPT.voice = 0;
  round = 'final'; h.ctx.S.ri = 4;
  h.ctx.nextRound();
  assert.equal(scheduled.at(-1).ms, 11500);
});

test('the automatic sign-off waits for a long winner announcement to finish', () => {
  const winnerLine = selectedCatalog.items.find(item => item.group === 'win');
  const outro = selectedCatalog.items.find(item => item.group === 'outro');
  const again = selectedCatalog.items.find(item => item.group === 'again');
  const h = setup({ ...selectedManifest, durations: { [winnerLine.file]: 14.4 } });
  const winner = { id: 'winner', name: "Áine O'Brien" };
  Object.assign(h.ctx, {
    tickI: null, pl: () => winner, SFX: { fanfare() {} }, confetti() {}, react() {},
    line: () => displayText(winnerLine.t), hostHome() {}, sync() {}, rnd: a => a[0],
    LINES: { outro: [outro.t], again: [again.t] }
  });
  h.ctx.S.order = ['winner'];
  vm.runInContext(source.slice(source.indexOf('  function over()'), source.indexOf('  function playAgain()')), h.ctx);
  h.ctx.over();
  const signoff = h.timers.at(-1);
  assert.equal(signoff.ms, 14900);
  h.drain();
  signoff.fn();
  h.drain();
  assert.equal(h.ctx.S.msg, outro.t + ' ' + again.t);
  assert.deepEqual(h.played.slice(-2).map(buffer => buffer.file), [outro.file, again.file]);
  assert.deepEqual(h.spoken, []);
});


test('mouth motion follows the playing clip samples and stops cleanly between joined clips', () => {
  const samples = new Float32Array(4000); samples.fill(0.1, 0, 1200);
  const h = setup({ clips: { 'Well done!': 'first.mp3', 'Catch!': 'second.mp3' } }, { samples });
  h.ctx.say('Well done! Catch!');
  assert.equal(h.played.length, 1);
  assert.equal(h.talks.at(-1), true);
  const levelTick = [...h.intervals.values()].find(t => t.ms === 40);
  assert.ok(levelTick);
  levelTick.fn(); assert.ok(Math.abs(h.motionLevels.at(-1) - 0.5) < 0.00001);
  h.audio.currentTime = 2; levelTick.fn(); assert.equal(h.motionLevels.at(-1), 0);
  h.pending.shift()(); // First clip ended; the queued gap has not played the second yet.
  assert.equal(h.talks.at(-1), false);
  assert.equal([...h.intervals.values()].some(t => t.ms === 40), false);
  h.drain(); assert.equal(h.played.length, 2);
});

test('muting or cancelling speech does not leave a talking mouth or a sample timer behind', () => {
  const h = setup({ clips: { 'Catch!': 'catch.mp3' } }, { samples: new Float32Array(4000).fill(0.2) });
  h.ctx.say('Catch!');
  const oldTick = [...h.intervals.values()].find(t => t.ms === 40).fn;
  h.ctx.stopVoice();
  assert.equal(h.talks.at(-1), false);
  assert.equal(h.motionLevels.at(-1), null);
  assert.equal([...h.intervals.values()].some(t => t.ms === 40), false);
  oldTick(); assert.equal(h.talks.at(-1), false);
  h.ctx.OPT.voice = 0; const count = h.talks.filter(Boolean).length;
  h.ctx.say('Silent caption.');
  assert.equal(h.talks.filter(Boolean).length, count);
});
