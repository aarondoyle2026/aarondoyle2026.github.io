const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, '../harbour.html'), 'utf8');
const transport = html.slice(html.indexOf('const ONLINE=window.HB_ONLINE'), html.indexOf('function applyRemote(st)'));
const leave = html.slice(html.indexOf('function leaveRoom(){'), html.indexOf('function offerHTML('));
const copy = value => JSON.parse(JSON.stringify(value));
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };
const flush = () => new Promise(resolve => setImmediate(resolve));
function room(code = 'ABCDE', players = [{ id: 'host', name: 'Ad', char: 'princess', color: '#111111' }]) {
  return { code, ver: 1, state: { online: true, code, phase: 'lobby', host: 'host', players, cash: 1500, fp: false } };
}
function engine({ rows = [room()], id = 'guest', onSelect, onUpdate } = {}) {
  const db = new Map(rows.map(row => [row.code, copy(row)])), channels = [], intervals = new Map(), timeouts = new Map(), events = new Map(), elements = new Map();
  const calls = { selects: 0, updates: 0, renders: 0, toasts: [], stores: new Map(), removed: [] }; let nextTimer = 1;
  const client = {
    from() {
      const query = { op: 'select', filters: [], data: null };
      const api = {
        select() { return api; }, maybeSingle() { return api; },
        eq(key, value) { query.filters.push([key, value]); return api; },
        insert(value) { query.op = 'insert'; query.data = value; return api; },
        update(value) { query.op = 'update'; query.data = value; return api; },
        then(resolve, reject) { return Promise.resolve().then(async () => {
          const code = query.filters.find(([key]) => key === 'code')?.[1], row = db.get(code);
          if (query.op === 'select') {
            calls.selects++; const result = { data: row ? copy({ state: row.state, ver: row.ver }) : null };
            return onSelect ? await onSelect({ code, result, calls, db }) || result : result;
          }
          if (query.op === 'insert') { const value = copy(query.data); if (db.has(value.code)) return { error: { code: '23505' } }; db.set(value.code, value); return { data: [] }; }
          calls.updates++;
          if (onUpdate) { const result = await onUpdate({ code, query, row, calls, db }); if (result) return result; }
          if (!row || query.filters.some(([key, value]) => String(row[key]) !== String(value))) return { data: [] };
          Object.assign(row, copy(query.data)); return { data: [{ ver: row.ver }] };
        }).then(resolve, reject); }
      }; return api;
    },
    channel(name) { const channel = { name, event: null, status: null, on(type, filter, fn) { this.event = fn; return this; }, subscribe(fn) { this.status = fn; return this; } }; channels.push(channel); return channel; },
    removeChannel(channel) { calls.removed.push(channel); }
  };
  const store = { get(key, fallback) { if (key === 'me') return id; if (key === 'ocfg') return { name: 'Sam', char: 'pirate' }; return fallback; }, set(key, value) { calls.stores.set(key, copy(value)); } };
  const ctx = {
    window: { HB_ONLINE: { url: 'https://example.invalid', key: 'test' }, supabase: { createClient: () => client } },
    G: null, cfg: { cash: 1500, freeParking: false }, disp: null, store, CHARS: { princess: {}, pirate: {}, wizard: {}, robot: {}, knight: {}, dragon: {} }, COLORS: ['#111111', '#222222', '#333333', '#444444', '#555555', '#666666'],
    render() { calls.renders++; }, renderSetup() { calls.renders++; }, toast(text) { calls.toasts.push(text); }, beep() {},
    applyRemote(state) { ctx.G = state; store.set('game', state); calls.renders++; },
    addEventListener(name, fn) { events.set(name, fn); }, document: { hidden: false, addEventListener(name, fn) { events.set(name, fn); } },
    setInterval(fn, ms) { const key = nextTimer++; intervals.set(key, { fn, ms }); return key; }, clearInterval(key) { intervals.delete(key); },
    setTimeout(fn, ms) { const key = nextTimer++; timeouts.set(key, { fn, ms }); return key; }, clearTimeout(key) { timeouts.delete(key); },
    history: { replaceState() {} }, location: { origin: 'https://example.invalid', pathname: '/games/harbour.html' }, console,
    $: key => { if (!elements.has(key)) elements.set(key, {}); return elements.get(key); }
  };
  vm.createContext(ctx);
  vm.runInContext(transport + '\n' + leave + '\nthis.api={joinRoom,createRoom,subscribe,stopHarbourSync,resync,commitOnline,leaveRoom,loadSB,harbourState,idle:()=>pushing};', ctx);
  return { ctx, api: ctx.api, db, channels, intervals, timeouts, events, calls, elements };
}

test('Harbour retries a contested join from the latest roster with unique names, characters and colours', async () => {
  const e = engine({ onUpdate({ calls, row }) { if (calls.updates === 1) { row.ver++; row.state.players.push({ id: 'other', name: 'Sam', char: 'pirate', color: '#222222' }); return { data: [] }; } } });
  await e.api.joinRoom('abcde', true);
  const roster = e.db.get('ABCDE').state.players;
  assert.equal(roster.length, 3); assert.equal(roster[2].id, 'guest'); assert.equal(roster[2].name, 'Sam 2');
  assert.equal(new Set(roster.map(p => p.char)).size, 3); assert.equal(new Set(roster.map(p => p.color)).size, 3);
  assert.equal(e.calls.updates, 2); assert.equal(e.ctx.G.players.length, 3);
});

test('a lost join response is idempotent and cannot add the same player twice', async () => {
  const e = engine({ onUpdate({ calls, row, query }) { if (calls.updates === 1) { Object.assign(row, copy(query.data)); return { error: { message: 'lost response' } }; } } });
  await e.api.joinRoom('ABCDE', true);
  assert.equal(e.ctx.G.players.filter(p => p.id === 'guest').length, 1);
  assert.equal(e.db.get('ABCDE').state.players.length, 2); assert.equal(e.calls.updates, 1);
});

test('failed joins remain retryable rather than silently putting the guest in the spectator lobby', async () => {
  const e = engine({ onUpdate: () => ({ data: [] }) });
  await assert.rejects(e.api.joinRoom('ABCDE', true), /Please try Join room again/);
  assert.equal(e.calls.updates, 5); assert.equal(e.ctx.G, null); assert.equal(e.channels.length, 0);
});

test('join retries recheck started and full rooms before changing their players', async () => {
  for (const reason of ['started', 'full']) {
    const e = engine({ onUpdate({ calls, row }) { if (calls.updates === 1) { row.ver++; if (reason === 'started') row.state.phase = 'roll'; else row.state.players = Array.from({ length: 6 }, (_, i) => ({ id: 'p' + i, name: 'P' + i, char: 'char' + i })); return { data: [] }; } } });
    await e.api.joinRoom('ABCDE', true);
    assert.ok(!e.ctx.G.players.some(p => p.id === 'guest')); assert.equal(e.calls.updates, 1);
    assert.ok(e.calls.toasts.some(message => message.includes(reason === 'started' ? 'started' : 'full')));
  }
});

test('Harbour rejects another game code before subscribing or changing that room', async () => {
  const wrong = room(); wrong.state.game = 'quiz'; wrong.state.online = false;
  const e = engine({ rows: [wrong] });
  await assert.rejects(e.api.joinRoom('ABCDE', true), /different game/);
  assert.equal(e.calls.updates, 0); assert.equal(e.channels.length, 0); assert.equal(e.ctx.G, null);
});

test('realtime subscription, five-second polling and foreground events recover missed updates', async () => {
  const e = engine(); await e.api.joinRoom('ABCDE');
  assert.equal(e.intervals.size, 1); assert.equal([...e.intervals.values()][0].ms, 5000);
  const row = e.db.get('ABCDE');
  const triggers = [() => e.channels.at(-1).status('SUBSCRIBED'), () => [...e.intervals.values()][0].fn(), () => e.events.get('focus')(), () => e.events.get('online')(), () => e.events.get('visibilitychange')()];
  for (const trigger of triggers) { row.ver++; row.state.cash += 100; trigger(); await flush(); assert.equal(e.ctx.G.cash, row.state.cash); }
});

test('a reconnect replaces its channel and timer without dropping queued same-room writes', async () => {
  const held = deferred(); let waiting = true;
  const e = engine({ onUpdate: async () => { if (waiting) { waiting = false; await held.promise; } } });
  await e.api.joinRoom('ABCDE'); const first = e.channels[0];
  e.ctx.G.cash = 1000; e.api.commitOnline(); await flush();
  e.ctx.G.cash = 2000; e.api.commitOnline(); e.api.subscribe();
  assert.equal(e.intervals.size, 1); assert.ok(e.calls.removed.includes(first));
  held.resolve(); await e.api.idle();
  assert.equal(e.db.get('ABCDE').state.cash, 2000); assert.equal(e.db.get('ABCDE').ver, 3);
});

test('old channel events and delayed reads cannot overwrite another room or revive a left room', async () => {
  const held = deferred(); let hold = false;
  const e = engine({ rows: [room(), room('VWXYZ')], onSelect: async ({ code, result }) => hold && code === 'ABCDE' ? held.promise.then(() => result) : result });
  await e.api.joinRoom('ABCDE'); const old = e.channels[0];
  hold = true; const pending = e.api.resync(); await flush(); await e.api.joinRoom('VWXYZ');
  old.event({ new: { state: room().state, ver: 99 } }); held.resolve(); await pending;
  assert.equal(e.ctx.G.code, 'VWXYZ'); assert.equal(e.intervals.size, 1);
  e.api.leaveRoom(); old.event({ new: { state: room().state, ver: 100 } }); await flush();
  assert.equal(e.ctx.G, null); assert.equal(e.intervals.size, 0); assert.equal(e.timeouts.size, 0);
});

test('leaving a lobby removes only the guest after UI teardown and never restores the old game', async () => {
  const held = deferred(); let hold = false;
  const e = engine({ onUpdate: async () => { if (hold) await held.promise; } });
  await e.api.joinRoom('ABCDE', true); hold = true;
  e.api.leaveRoom(); assert.equal(e.ctx.G, null); assert.equal(e.intervals.size, 0);
  await flush(); held.resolve(); await e.api.idle();
  assert.deepEqual(e.db.get('ABCDE').state.players.map(p => p.id), ['host']); assert.equal(e.ctx.G, null);
});

test('page suspension stops updates and BFCache restoration refreshes an optimistic snapshot', async () => {
  const e = engine(); await e.api.joinRoom('ABCDE'); e.ctx.G.ver = 99; e.ctx.G.cash = 9999;
  e.events.get('pagehide')(); assert.equal(e.intervals.size, 0);
  e.events.get('pageshow')({ persisted: true }); e.channels.at(-1).status('SUBSCRIBED'); await flush();
  assert.equal(e.ctx.G.ver, 1); assert.equal(e.ctx.G.cash, 1500); assert.equal(e.intervals.size, 1);
});

test('a contested lobby departure retries without losing another player or new host settings', async () => {
  let conflict = false;
  const e = engine({ onUpdate({ row, query }) {
    if (conflict && !query.data.state.players.some(p => p.id === 'guest')) {
      conflict = false; row.ver++; row.state.cash = 2000;
      row.state.players.push({ id: 'other', name: 'Other', char: 'robot', color: '#333333' });
      return { data: [] };
    }
  } });
  await e.api.joinRoom('ABCDE', true); conflict = true;
  e.api.leaveRoom(); await e.api.idle();
  assert.deepEqual(e.db.get('ABCDE').state.players.map(p => p.id), ['host', 'other']);
  assert.equal(e.db.get('ABCDE').state.cash, 2000); assert.equal(e.ctx.G, null);
});
