const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const slugs = ['quiz', 'harbour', 'shower', 'spoofer'];
const source = slug => fs.readFileSync(path.join(__dirname, '..', slug + '.html'), 'utf8');

function hooks(slug, overrides = {}) {
  const html = source(slug), events = [], roles = [];
  const start = html.indexOf('/* ---------- Dessie public hosting ---------- */');
  const end = html.indexOf('/* ---------- End Dessie public hosting ---------- */', start);
  const ctx = { location: { search: '', hash: '' }, window: {
    DessieHost: { event: event => events.push(event), setSpeaker: role => roles.push(role) },
    DessieAdapters: { [slug]: require('./' + slug) }
  }, G: null, ON: false, myId: 'host', room: null, render() {}, renderSetup() {}, renderQuestion() {}, renderOver() {}, renderLobby() {}, oRender() {}, showScores() {}, ...overrides };
  vm.createContext(ctx); vm.runInContext(html.slice(start, end), ctx);
  return { ctx, events, roles, run: code => vm.runInContext(code, ctx) };
}

test('all four games load the host early and inline game scripts parse', () => {
  for (const slug of slugs) {
    const html = source(slug);
    assert.ok(html.indexOf('src="dessie/host.js"') > html.indexOf('<body>'));
    assert.ok(html.indexOf('src="dessie/host.js"') < html.indexOf('/* ===== Games Press online layer'));
    assert.match(html, new RegExp('data-dessie-game="' + slug + '"'));
    for (const script of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)) if (script[1].trim()) new vm.Script(script[1]);
  }
});

test('setup narrates generic rules, and private room invite visitors stay silent', () => {
  for (const slug of slugs) for (const hash of ['', '#ABCDE']) {
    const h = hooks(slug, { location: { hash, search: '' } });
    h.ctx.renderSetup();
    assert.deepEqual(h.events.map(event => event.type), ['intro', 'rules']);
    assert.equal(h.events.every(event => event.speaker === !hash), true);
    assert.equal(h.events.every(event => !event.detail.includes('PRIVATE_')), true);
  }
});

test('local and online hooks emit only public summaries, with a single online speaker', () => {
  for (const slug of slugs) for (const host of [false, true]) {
    const game = { dessieStarted: 5, phase: slug === 'quiz' ? 'question' : slug === 'harbour' ? 'roll' : slug === 'shower' ? 'choose' : 'talk',
      timer: 30, round: 1, turn: 0, players: [{ name: 'Public name', score: 2, cash: 1000, hand: ['PRIVATE_HAND'], role: 'PRIVATE_ROLE' }],
      teams: [{ name: 'Public team', wedges: [], asked: 1 }], cur: { ends: 90000, q: 'PRIVATE_QUESTION', a: 'PRIVATE_ANSWER' },
      word: 'PRIVATE_WORD', spoof: ['PRIVATE_ROLE_ID'], black: 'PRIVATE_PROMPT', online: true, host: 'host', code: 'ABCDE' };
    const roomState = slug === 'quiz' ? { phase: 'game', g: game } : game;
    const h = hooks(slug, { G: game, ON: true, myId: host ? 'host' : 'other', room: { code: 'ABCDE', state: roomState, isHost: () => host } });
    if (slug === 'harbour' || slug === 'quiz') h.ctx.render(); else h.ctx.oRender();
    assert.ok(h.events.length);
    assert.equal(h.events.at(-1).speaker, host);
    assert.equal(JSON.stringify(h.events).includes('PRIVATE_'), false);
    assert.equal(h.events.at(-1).timed, slug === 'quiz' || slug === 'spoofer');
    const count = h.events.length;
    if (slug === 'harbour' || slug === 'quiz') h.ctx.render(); else h.ctx.oRender();
    assert.equal(h.events.length, count, slug + ' deduplicates a phase redraw');
  }
});

test('Spoofer cancels narration when discussion begins and narrates voting without any secret', () => {
  const h = hooks('spoofer', { G: { phase: 'talk', round: 1, timer: 120, ends: 150000, word: 'PRIVATE_WORD', names: ['A', 'B', 'C'], scores: [0, 0, 0] } });
  h.ctx.render();
  assert.equal(h.events.at(-1).timed, true);
  h.ctx.G.phase = 'vote'; h.ctx.render();
  assert.equal(h.events.at(-1).timed, false);
  assert.equal(h.events.at(-1).type, 'timeup');
  assert.equal(JSON.stringify(h.events).includes('PRIVATE_WORD'), false);
});

test('choosing local play after an invite link enables the local narrator', () => {
  for (const slug of slugs) {
    const h = hooks(slug, { location: { search: '', hash: '#ABCDE' },
      G: { phase: slug === 'quiz' ? 'spin' : slug === 'harbour' ? 'roll' : slug === 'shower' ? 'intro' : 'pass', players: [], teams: [], round: 1 } });
    h.ctx.renderSetup();
    assert.equal(h.events.at(-1).speaker, false);
    h.ctx.render();
    assert.equal(h.events.at(-1).speaker, true, slug);
  }
});

test('fresh launches skip saved room lookup while explicit invite hashes still rejoin', async () => {
  for (const slug of ['quiz', 'shower', 'spoofer']) for (const [search, hash, expected] of [['?fresh=1', '', []], ['?fresh=1', '#ABCDE', ['ABCDE']], ['', '', ['SAVED']]]) {
    const h = hooks(slug, { location: { search, hash } }), html = source(slug), joined = [], savedReads = [];
    const begin = html.indexOf('function onlineBoot()');
    const end = html.indexOf('/* ---------- Dessie public hosting ---------- */', begin);
    function Room() { this.join = code => { joined.push(code); return Promise.resolve(); }; this.me = () => true; this.on = () => {}; this.leave = () => {}; this.code = 'ABCDE'; this.state = {}; }
    h.ctx.Online = { ready: () => true, Room, lsGet: () => { savedReads.push(true); return 'SAVED'; }, lsSet() {}, setHash() {} };
    h.ctx.oOn = () => {};
    vm.runInContext(html.slice(begin, end), h.ctx); h.ctx.onlineBoot();
    await Promise.resolve(); await Promise.resolve();
    assert.deepEqual(joined, expected, slug + ' ' + search + hash);
    if (search && !hash) assert.equal(savedReads.length, 0);
  }
});

test('Harbour fresh entry does not automatically rejoin a stored room', () => {
  for (const [search, expected] of [['?fresh=1', 0], ['', 1]]) {
    const joined = [], h = hooks('harbour', { location: { search, hash: '' }, G: { online: true, code: 'SAVED' } });
    const html = source('harbour'), begin = html.indexOf('(function boot(){');
    h.ctx.onlineReady = () => true;
    h.ctx.joinRoom = code => { joined.push(code); return Promise.resolve(); };
    vm.runInContext(html.slice(begin, html.indexOf('</script>', begin)), h.ctx);
    assert.equal(joined.length, expected);
  }
});
