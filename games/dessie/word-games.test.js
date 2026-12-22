const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const thirty = require('./thirty');
const forehead = require('./forehead');
const html = slug => fs.readFileSync(path.join(__dirname, '..', slug + '.html'), 'utf8');
function forbidden(object, keys) {
  for (const key of keys) Object.defineProperty(object, key, { get() { throw new Error('Private field read: ' + key); } });
  return object;
}
function thirtyState(stage) {
  return { phase: 'game', cfg: { time: 30, goal: 36 }, g: {
    dessieStarted: 123, turn: 1, teams: [{ name: 'Red', pos: 8, turns: 2 }, { name: 'Blue', pos: 6, turns: 1 }],
    cfg: { time: 30, goal: 36 }, live: stage ? forbidden({ stage, ends: 90000, time: 30 }, ['card', 'picks', 'desc', 'dname']) : null
  } };
}

test('Thirty TV projections never inspect private cards or word history in any phase', () => {
  for (const stage of [null, 'live', 'review']) {
    const state = thirtyState(stage);
    forbidden(state.g, ['used', 'log', 'hist']);
    const before = JSON.stringify({ teams: state.g.teams, turn: state.g.turn });
    const view = thirty(state);
    assert.deepEqual(view.players, [{ name: 'Red', score: 8 }, { name: 'Blue', score: 6 }]);
    assert.equal(view.timed, stage === 'live');
    assert.equal(view.cue, stage === 'review' ? 'timeup' : stage === 'live' ? 'turn' : 'ready');
    assert.equal('endsAt' in view, stage === 'live');
    assert.equal(JSON.stringify({ teams: state.g.teams, turn: state.g.turn }), before);
  }
  const state = thirtyState(null); state.g.over = true;
  assert.equal(thirty(state).cue, 'winner');
  assert.equal(thirty({ phase: 'lobby', cfg: { teams: [{ name: 'A' }, { name: 'B' }] } }).cue, 'lobby');
});

test('Forehead TV never inspects the word deck, current index or result word list', () => {
  for (const phase of ['lobby', 'ready', 'play', 'done']) {
    const state = forbidden({ phase, round: 3, guesser: 1, time: 60, ends: 120000, dessieStarted: 123,
      players: [{ name: 'Aaron', score: 7 }, { name: 'Ciara', score: 4 }], pack: 'animals' }, ['deck', 'i', 'log']);
    const view = forehead(state);
    assert.deepEqual(view.players, [{ name: 'Aaron', score: 7 }, { name: 'Ciara', score: 4 }]);
    assert.equal(view.timed, phase === 'play');
    assert.equal(view.cue, phase === 'play' ? 'turn' : phase === 'done' ? 'result' : phase);
    assert.equal('endsAt' in view, phase === 'play');
  }
});

test('cue keys remain stable through answer updates and change for a new turn or match', () => {
  const state = thirtyState('live'), key = thirty(state).key;
  state.g.seq = 20; state.g.teams[0].pos++;
  assert.equal(thirty(state).key, key);
  state.g.live.stage = 'review'; assert.notEqual(thirty(state).key, key);
  const old = thirty(state).key; state.g.dessieStarted++;
  assert.notEqual(thirty(state).key, old);
  const ff = { phase: 'play', round: 2, guesser: 0, ends: 2000, players: [] };
  const fk = forehead(ff).key;
  ff.i = 4; ff.log = [{ w: 'DO NOT SHOW', ok: true }];
  assert.equal(forehead(ff).key, fk);
  assert.equal(JSON.stringify(forehead(ff)).includes('DO NOT SHOW'), false);
  ff.round++; assert.notEqual(forehead(ff).key, fk);
});

test('both adapters support browser registration and safe empty state', () => {
  for (const slug of ['thirty', 'forehead']) {
    const ctx = { window: {} }; vm.createContext(ctx);
    vm.runInContext(fs.readFileSync(path.join(__dirname, slug + '.js'), 'utf8'), ctx);
    const view = ctx.window.DessieAdapters[slug](null);
    assert.equal(view.cue, 'lobby'); assert.equal(view.timed, false);
  }
});

test('host script loads before inline game logic and every inline script parses', () => {
  for (const slug of ['thirty', 'forehead']) {
    const source = html(slug);
    assert.ok(source.indexOf('src="dessie/host.js') > source.indexOf('<body>'));
    assert.ok(source.indexOf('src="dessie/host.js') < source.indexOf('/* ===== Games Press online layer'));
    assert.match(source, new RegExp('data-dessie-game="' + slug + '"'));
    const scripts = [...source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)];
    for (const script of scripts) if (script[1].trim()) new vm.Script(script[1]);
  }
});

function helperContext(slug, online, host) {
  const events = [], source = html(slug), name = slug === 'thirty' ? 'dessieThirty' : 'dessieForehead';
  const start = source.indexOf('function ' + name + '(');
  const end = source.indexOf('\n}', start) + 2;
  const ctx = { window: { DessieHost: { event: event => events.push(event) } }, ON: online,
    room: online ? { code: 'ABCDE', isHost: () => host } : null, G: { dessieStarted: 100 }, location: { hash: '' } };
  vm.createContext(ctx); vm.runInContext(source.slice(start, end), ctx);
  return { ctx, events, emit: (...args) => ctx[name](...args) };
}
test('only the room host narrates online; local play still speaks', () => {
  for (const slug of ['thirty', 'forehead']) for (const [online, host, expected] of [[false, false, true], [true, false, false], [true, true, true]]) {
    const h = helperContext(slug, online, host);
    h.emit('ready', 'round:1');
    assert.equal(h.events[0].speaker, expected);
    h.emit('turn', 'round:1:live', {}, true);
    assert.equal(h.events[1].timed, true);
    assert.equal(h.events[1].game, slug);
  }
});

test('a joining phone waits for its room role before narration', () => {
  for (const slug of ['thirty', 'forehead']) {
    const h = helperContext(slug, false, false);
    h.ctx.location.hash = '#ABCDE';
    h.emit('intro', 'setup');
    assert.equal(h.events[0].speaker, false);
    h.emit('ready', 'chose-local-play');
    assert.equal(h.events[1].speaker, true);
    h.ctx.location.hash = '';
    h.emit('lobby', 'left-room');
    assert.equal(h.events[2].speaker, true);
  }
});

test('fresh menu launches do not rejoin a saved room, and explicit room links still work', async () => {
  for (const slug of ['thirty', 'forehead']) for (const [search, hash, expected] of [['?fresh=1', '', null], ['?fresh=1', '#ABCDE', 'ABCDE'], ['', '', 'SAVED']]) {
    const source = html(slug), begin = source.indexOf('function onlineBoot()');
    const end = source.indexOf(slug === 'thirty' ? '\ninitSetup();' : '\nrenderGrid();', begin);
    const joined = [], savedReads = [], writes = [];
    function Room() { this.join = code => { joined.push(code); return Promise.resolve(); }; this.me = () => false; }
    const ctx = { URLSearchParams, location: { search, hash }, Online: { ready: () => true,
      lsGet: () => { savedReads.push(true); return 'SAVED'; }, lsSet: (...args) => writes.push(args), Room }, oOnlineBox() {} };
    vm.createContext(ctx); vm.runInContext(source.slice(begin, end), ctx); ctx.onlineBoot();
    await Promise.resolve();
    assert.deepEqual(joined, expected ? [expected] : []);
    if (search && !hash) { assert.equal(savedReads.length, 0); assert.equal(writes.length, 0); }
  }
});

function element() { return { textContent: '', hidden: false, classList: { add() {}, remove() {} }, style: { transition: '', transform: '' } }; }
test('actual local timed starts emit cancellation without sending a secret word', () => {
  const h = helperContext('thirty', false, false), source = html('thirty');
  const nodes = {}, team = { name: 'Red', turns: 0 };
  Object.assign(h.ctx, { G: { dessieStarted: 1, turn: 0, teams: [team] }, dessieLocalTurn: 0,
    drawCard: () => [{ w: 'SECRET CARD' }], team: () => team, describer: () => 'Aaron',
    $: id => nodes[id] || (nodes[id] = element()), renderWords() {}, overlay() {}, navigator: {}, beep() {}, buzz() {},
    clearInterval() {}, setInterval: () => 1, turnTime: 30, timer: null });
  vm.runInContext(source.slice(source.indexOf('function dessieThirtyTurn('), source.indexOf('\n/* ---------- feedback')), h.ctx);
  vm.runInContext(source.slice(source.indexOf('function startCard(){'), source.indexOf('function renderWords(){')), h.ctx);
  h.ctx.startCard();
  assert.equal(h.events.at(-1).timed, true);
  assert.equal(JSON.stringify(h.events).includes('SECRET CARD'), false);
  const f = helperContext('forehead', false, false), ff = html('forehead');
  Object.assign(f.ctx, { dessieRound: 1, settings: { time: 60 }, $: () => element(), updateBar() {}, next() {}, beep() {}, setInterval: () => 1 });
  vm.runInContext(ff.slice(ff.indexOf('function beginRound(){'), ff.indexOf('function updateBar(){')), f.ctx);
  f.ctx.beginRound(); assert.equal(f.events.at(-1).timed, true);
});
