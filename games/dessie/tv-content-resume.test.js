const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const quizProject = require('./quiz.js');
const thirtyProject = require('./thirty.js');
const foreheadProject = require('./forehead.js');
const revision = 'tv-comedy-3';
const shows = ['simpsons', 'friends', 'bbt'];

// Exercise the actual resume decisions without loading the DOM, audio or room transport.
function resumeCheck(game, available = ['gk', 'actions', 'mix', ...shows]) {
  const names = { quiz: 'tvQuizGameIsCurrent', thirty: 'tvThirtyGameIsCurrent', forehead: 'tvForeheadGameIsCurrent' };
  const source = fs.readFileSync(path.join(__dirname, '../' + game + '.html'), 'utf8');
  const start = source.indexOf('function ' + names[game] + '(');
  assert.ok(start >= 0, 'game exposes its saved-content check');
  let end = source.indexOf('{', start), depth = 1;
  for (end++; end < source.length && depth; end++) {
    if (source[end] === '{') depth++;
    if (source[end] === '}') depth--;
  }
  assert.equal(depth, 0);
  const registry = available.map(id => ({ id }));
  return vm.runInNewContext(
    source.slice(start, end) + ';' + names[game],
    { TV_COMEDY_IDS: shows, TV_QUIZ_REVISION: revision, TV_CONTENT_REVISION: revision, DECKS: registry, P: registry }
  );
}
function privateFields(object, fields) {
  for (const field of fields) Object.defineProperty(object, field, { get() { throw new Error('Public projection read private field ' + field); } });
  return object;
}
function refreshNotice(view) {
  assert.equal(view.phase, 'lobby');
  assert.equal(view.timed, false);
  assert.match(view.summary, /fresh (?:quiz|game)/);
  for (const field of ['question', 'answer', 'review', 'board', 'endsAt']) assert.equal(view[field], undefined, 'retired content is absent: ' + field);
}

for (const show of shows) {
  test(show + ' saved quizzes resume only with current and available content', () => {
    const valid = resumeCheck('quiz'), missing = resumeCheck('quiz', ['gk']);
    assert.equal(valid({ decks: [show], tvQuizRevision: revision }), true);
    assert.equal(valid({ decks: [show] }), false);
    assert.equal(valid({ decks: [show], tvQuizRevision: 'tv-comedy-2' }), false);
    assert.equal(missing({ decks: [show], tvQuizRevision: revision }), false);
    assert.equal(valid({ decks: ['gk'], cur: { deck: show } }), false, 'a retired current question cannot bypass changed selections');
    assert.equal(valid({ decks: ['gk'], qs: [{ deck: show }] }), false, 'queued pub questions are covered too');
  });
  test(show + ' saved Thirty Seconds turns resume only with current and available content', () => {
    const valid = resumeCheck('thirty'), missing = resumeCheck('thirty', ['actions']);
    assert.equal(valid({ cfg: { decks: [show] }, tvContentRevision: revision }), true);
    assert.equal(valid({ cfg: { decks: [show] } }), false);
    assert.equal(valid({ cfg: { decks: [show] }, tvContentRevision: 'tv-comedy-2' }), false);
    assert.equal(missing({ cfg: { decks: [show] }, tvContentRevision: revision }), false);
  });
  test(show + ' Forehead rounds cannot resume retired or unavailable cards', () => {
    const valid = resumeCheck('forehead'), missing = resumeCheck('forehead', ['actions', 'mix']);
    for (const phase of ['ready', 'play', 'done']) {
      assert.equal(valid({ pack: show, phase, tvContentRevision: revision }), true);
      assert.equal(valid({ pack: show, phase }), false);
      assert.equal(valid({ pack: show, phase, tvContentRevision: 'tv-comedy-2' }), false);
      assert.equal(missing({ pack: show, phase, tvContentRevision: revision }), false);
    }
    assert.equal(valid({ pack: show, phase: 'lobby' }), true, 'the lobby remains usable to start a fresh round');
  });
}

test('unrelated saved games keep working without a TV revision, while old Mixed Bag rounds restart', () => {
  assert.equal(resumeCheck('quiz')({ decks: ['gk'] }), true);
  assert.equal(resumeCheck('thirty')({ cfg: { decks: ['actions'] } }), true);
  assert.equal(resumeCheck('forehead')({ phase: 'play', pack: 'actions' }), true);
  assert.equal(resumeCheck('forehead')({ phase: 'play', pack: 'mix' }), false, 'old Mixed Bag decks can contain retired TV cards');
  assert.equal(resumeCheck('forehead')({ phase: 'play', pack: 'mix', tvContentRevision: revision }), true);
  assert.equal(resumeCheck('quiz')(null), false);
  assert.equal(resumeCheck('thirty')(null), false);
});

test('stale quiz projection stops before reading old current questions or private answer sheets', () => {
  for (const show of shows) for (const phase of ['question', 'result', 'pubq', 'mark', 'over']) {
    const game = privateFields({ decks: [show], phase, game: phase === 'pubq' || phase === 'mark' ? 'pub' : 'wheel' }, ['cur', 'qs', 'marks', 'sheet']);
    refreshNotice(quizProject({ phase: 'game', g: game }));
  }
});

test('stale pub review cannot expose a queued TV question hidden behind a generic current question', () => {
  const game = {
    decks: ['gk'], game: 'pub', phase: 'mark', qi: 0, roundNo: 1,
    qs: [
      { deck: 'gk', r: 1, q: 'A current generic question', a: 'Generic answer' },
      privateFields({ deck: 'friends', r: 1 }, ['q', 'a'])
    ]
  };
  refreshNotice(quizProject({ phase: 'game', g: game }));
});

test('current quiz projections show the public question and reveal its answer only after answering', () => {
  const game = {
    decks: ['bbt'], tvQuizRevision: revision, game: 'wheel', phase: 'question', mode: 'mc', turn: 0,
    teams: [{ name: 'Red', wedges: [], asked: 1 }],
    cur: { deck: 'bbt', q: 'A new public question?', a: 'Correct', opts: ['Correct', 'Wrong one', 'Wrong two', 'Wrong three'] }
  };
  const question = quizProject({ phase: 'game', g: game });
  assert.equal(question.phase, 'question');
  assert.equal(question.question.text, game.cur.q);
  assert.deepEqual(question.question.options, game.cur.opts);
  assert.equal(question.answer, undefined);
  game.phase = 'result'; game.cur.pick = 'Correct'; game.cur.ok = true;
  const result = quizProject({ phase: 'game', g: game });
  assert.equal(result.answer.text, 'Correct');
  assert.equal(result.answer.outcome, 'Correct');
  delete game.tvQuizRevision; game.decks = ['gk']; game.cur.deck = 'gk'; game.phase = 'question';
  assert.equal(quizProject({ phase: 'game', g: game }).question.text, game.cur.q, 'unrelated games still project without a TV revision');
});

test('Thirty Seconds projections keep private cards unread for current and retired TV turns', () => {
  for (const stamp of [undefined, 'tv-comedy-2', revision]) {
    const live = privateFields({ stage: 'live', time: 30, ends: 10000 }, ['card', 'picks']);
    const game = privateFields({ cfg: { decks: ['simpsons'], goal: 36, time: 30 }, teams: [{ name: 'Red', pos: 2 }], turn: 0, live, tvContentRevision: stamp }, ['used', 'log', 'hist']);
    const view = thirtyProject({ phase: 'game', g: game });
    if (stamp !== revision) refreshNotice(view);
    else {
      assert.equal(view.phase, 'turn');
      assert.equal(view.board.teams[0].position, 2);
      assert.equal(view.endsAt, 10000);
      assert.equal(view.question, undefined);
      assert.equal(view.card, undefined);
    }
  }
});

test('Forehead projections keep the hidden card and log unread for current and retired TV rounds', () => {
  for (const stamp of [undefined, 'tv-comedy-2', revision]) {
    const state = privateFields({ pack: 'friends', phase: 'play', players: [{ name: 'Aaron', score: 2 }], guesser: 0, time: 60, ends: 10000, tvContentRevision: stamp }, ['deck', 'word', 'card', 'i', 'log']);
    const view = foreheadProject(state);
    if (stamp !== revision) refreshNotice(view);
    else {
      assert.equal(view.phase, 'turn');
      assert.equal(view.prompt, 'Aaron is guessing');
      assert.equal(view.endsAt, 10000);
      assert.equal(view.word, undefined);
      assert.equal(view.card, undefined);
    }
  }
});

function runBuzzerResume(state) {
  const source = fs.readFileSync(path.join(__dirname, '../../quizshow/tv.js'), 'utf8');
  const start = source.indexOf('function resume()');
  const end = source.indexOf('\n  /* ---------- messages from phones', start);
  assert.ok(start >= 0 && end > start);
  const snapshots = [], scheduled = [], messages = [];
  const clone = value => JSON.parse(JSON.stringify(value));
  const nextRound = () => {};
  const context = {
    S: clone(state),
    openRoom(code) { snapshots.push({ via: 'openRoom', code, state: clone(context.S) }); },
    sync() { snapshots.push({ via: 'sync', state: clone(context.S) }); },
    say(message) { messages.push(message); },
    later(callback, delay) { scheduled.push({ callback, delay }); },
    voiceDelay(delay) { return delay; },
    nextRound
  };
  vm.runInNewContext(source.slice(start, end) + ';resume();', context);
  return { state: clone(context.S), snapshots, scheduled, messages, nextRound };
}

test('Buzzer resume removes retired themed snapshots before the room opens or first state broadcast', () => {
  for (const show of shows) for (const oldRevision of [undefined, 'tv-comedy-2']) for (const phase of ['q', 'rev']) {
    const before = {
      code: 'TEST', ph: phase, ri: 2, tvContentRevision: oldRevision,
      players: [{ id: 'one', name: 'Aaron', score: 350, out: true }, { id: 'two', name: 'Alex', score: 100, out: false }],
      q: { deck: show, q: 'A retired question', a: 'Retired answer' },
      ans: { one: 'Retired answer' }, res: { correct: 'Retired answer' }, final: { clock: {} }, bomb: { holder: 'one' }
    };
    const resumed = runBuzzerResume(before);
    assert.equal(resumed.snapshots[0].via, 'openRoom');
    assert.equal(resumed.snapshots[0].code, before.code);
    for (const snapshot of resumed.snapshots) {
      assert.equal(snapshot.state.q, null, 'old question is gone before anyone can reconnect');
      assert.equal(snapshot.state.res, null);
      assert.deepEqual(snapshot.state.ans, {});
      assert.equal(snapshot.state.ph, 'intro');
      assert.equal(snapshot.state.tvContentRevision, revision);
      assert.deepEqual(snapshot.state.players.map(p => [p.id, p.name, p.score]), before.players.map(p => [p.id, p.name, p.score]), 'players and points survive');
    }
    assert.equal(resumed.scheduled.length, 1);
    assert.equal(resumed.scheduled[0].callback, resumed.nextRound, 'resume continues with the normal fresh-question round flow');
    assert.equal(resumed.state.ri, 1);
    assert.equal(resumed.state.final, null);
    assert.equal(resumed.state.bomb, null);
  }
});

test('Buzzer resume preserves generic snapshots and already-current themed snapshots', () => {
  for (const [deck, stamp] of [['gk', undefined], ['friends', revision]]) {
    const question = { deck, q: 'A valid current question', a: 'Current answer' };
    const before = { code: 'TEST', ph: 'q', ri: 2, players: [{ id: 'one', score: 123, out: false }], q: question, ans: { one: 'Current answer' }, res: { correct: 'Current answer' }, tvContentRevision: stamp };
    const resumed = runBuzzerResume(before);
    assert.deepEqual(resumed.snapshots[0].state.q, question);
    assert.deepEqual(resumed.snapshots[0].state.ans, before.ans);
    assert.deepEqual(resumed.snapshots[0].state.res, before.res);
    assert.equal(resumed.state.players[0].score, 123);
    assert.equal(resumed.state.tvContentRevision, revision);
    assert.equal(resumed.scheduled.length, 1);
  }
});

test('Buzzer lobby and completed-game resumes do not schedule an extra round', () => {
  for (const ph of ['lobby', 'over']) {
    const resumed = runBuzzerResume({ code: 'TEST', ph, ri: 5, players: [{ id: 'one', score: 700 }], q: null });
    assert.equal(resumed.scheduled.length, 0);
    assert.equal(resumed.state.ph, ph);
    assert.equal(resumed.state.players[0].score, 700);
    assert.equal(resumed.state.tvContentRevision, revision);
  }
});
