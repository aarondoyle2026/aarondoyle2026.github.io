const test = require("node:test");
const assert = require("node:assert/strict");
const { cleanCode, stateMatches, createViewer } = require("./tv.js");

function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
function row(ver, phase = "lobby", game = "thirty") {
  return { state: { game, phase, secretWord: "NEVER PROJECT THIS" }, ver };
}
function fixture() {
  const reads = [], channels = [], removed = [], views = [], connections = [], timers = new Map();
  let intervalId = 0;
  const client = {
    from(table) {
      assert.equal(table, "hb_rooms");
      return {
        select(columns) {
          assert.equal(columns, "state,ver");
          return { eq(field, code) {
            assert.equal(field, "code");
            return { maybeSingle() {
              const next = deferred(); reads.push({ code, ...next }); return next.promise;
            } };
          } };
        }
      };
    },
    channel(name) {
      const channel = {
        name, on(type, filter, callback) {
          assert.equal(type, "postgres_changes");
          assert.equal(filter.event, "UPDATE");
          assert.equal(filter.table, "hb_rooms");
          this.filter = filter; this.update = callback; return this;
        },
        subscribe(callback) { this.status = callback; return this; }
      };
      channels.push(channel); return channel;
    },
    removeChannel(channel) { removed.push(channel); }
  };
  const viewer = createViewer(client, {
    game: "thirty",
    project(state) { return { phase: state.phase, summary: "Public only" }; },
    onView(view, code) { views.push({ view, code }); },
    onConnection(ok, message) { connections.push({ ok, message }); },
    setInterval(callback, ms) { assert.equal(ms, 5000); timers.set(++intervalId, callback); return intervalId; },
    clearInterval(id) { timers.delete(id); }
  });
  return { viewer, client, reads, channels, removed, views, connections, timers };
}
async function connected(f, code = "ABCDE", state = row(1)) {
  const pending = f.viewer.connect(code); f.reads.at(-1).resolve({ data: state });
  assert.equal(await pending, true);
}
async function flush() { await new Promise(resolve => setImmediate(resolve)); }

test("TV room input and game matching reject unrelated room formats", () => {
  assert.equal(cleanCode(" a-b3cDe!f "), "ABCDE");
  assert.equal(stateMatches(row(1).state, "thirty"), true);
  assert.equal(stateMatches(row(1).state, "forehead"), false);
  assert.equal(stateMatches(null, "harbour"), false);
  assert.equal(stateMatches([], "harbour"), false);
  assert.equal(stateMatches({ online: true, players: [], phase: "lobby" }, "harbour"), true);
  assert.equal(stateMatches({ online: true, players: [], phase: "lobby" }, "quiz"), false);
  assert.equal(stateMatches({ game: "quiz", online: true, players: [], phase: "lobby" }, "harbour"), false);
});

test("viewer only selects room data and receives updates without joining as a player", async () => {
  const f = fixture();
  await connected(f);
  assert.deepEqual(f.reads.map(read => read.code), ["ABCDE"]);
  assert.equal(f.channels[0].filter.filter, "code=eq.ABCDE");
  assert.deepEqual(f.views, [{ view: { phase: "lobby", summary: "Public only" }, code: "ABCDE" }]);
  assert.equal(JSON.stringify(f.views).includes("NEVER PROJECT THIS"), false);
  assert.equal(f.timers.size, 1);
  f.viewer.stop();
  assert.equal(f.timers.size, 0);
  assert.deepEqual(f.removed, [f.channels[0]]);
});

test("connect validation and mismatched games never create a subscription or view", async () => {
  const f = fixture();
  await assert.rejects(f.viewer.connect("ABC"), /five-letter/);
  assert.equal(f.reads.length, 0);
  const attempt = f.viewer.connect("ABCDE");
  f.reads[0].resolve({ data: row(1, "lobby", "spoofer") });
  await assert.rejects(attempt, /different game/);
  assert.equal(f.channels.length, 0);
  assert.equal(f.views.length, 0);
  assert.equal(f.timers.size, 0);
});

test("stopping or switching rooms fences pending requests and old subscriptions", async () => {
  const f = fixture();
  const oldAttempt = f.viewer.connect("ABCDE");
  const newAttempt = f.viewer.connect("FGHJK");
  f.reads[1].resolve({ data: row(2, "ready") });
  assert.equal(await newAttempt, true);
  f.reads[0].resolve({ data: row(99, "winner") });
  assert.equal(await oldAttempt, false);
  assert.deepEqual(f.views.map(item => [item.code, item.view.phase]), [["FGHJK", "ready"]]);
  const oldChannel = f.channels[0];
  f.viewer.stop();
  oldChannel.update({ new: row(100, "winner") });
  oldChannel.status("SUBSCRIBED");
  assert.equal(f.views.length, 1);
  const count = f.connections.length;
  const cancelled = f.viewer.connect("LMNPQ");
  f.viewer.stop();
  f.reads[2].resolve({ data: row(4, "turn") });
  assert.equal(await cancelled, false);
  assert.equal(f.connections.length, count);
  assert.equal(f.timers.size, 0);
});

test("duplicate and older versions cannot roll the scoreboard backwards", async () => {
  const f = fixture();
  await connected(f, "ABCDE", row(5, "ready"));
  const channel = f.channels[0];
  channel.update({ new: row(7, "turn") });
  channel.update({ new: row(6, "lobby") });
  channel.update({ new: row(7, "winner") });
  channel.update({ new: row(8, "winner", "forehead") });
  assert.deepEqual(f.views.map(item => item.view.phase), ["ready", "turn"]);
  channel.update({ new: row(8, "result") });
  assert.deepEqual(f.views.map(item => item.view.phase), ["ready", "turn", "result"]);
  f.viewer.stop();
});

test("polling recovers missed realtime updates and stays fenced after disconnect", async () => {
  const f = fixture();
  await connected(f);
  const channel = f.channels[0];
  channel.status("CHANNEL_ERROR");
  assert.equal(f.connections.at(-1).ok, false);
  const poll = [...f.timers.values()][0];
  poll();
  f.reads[1].reject(new Error("Offline"));
  await flush();
  assert.equal(f.connections.at(-1).ok, false);
  poll();
  f.reads[2].resolve({ data: row(3, "turn") });
  await flush();
  assert.equal(f.connections.at(-1).ok, true);
  assert.equal(f.views.at(-1).view.phase, "turn");
  poll();
  f.viewer.stop();
  const count = f.connections.length;
  f.reads[3].resolve({ data: row(4, "winner") });
  await flush();
  assert.equal(f.views.at(-1).view.phase, "turn");
  assert.equal(f.connections.length, count);
});

test("slow polling responses cannot undo newer realtime events", async () => {
  const f = fixture();
  await connected(f);
  [...f.timers.values()][0]();
  f.channels[0].update({ new: row(6, "winner") });
  f.reads[1].resolve({ data: row(4, "turn") });
  await flush();
  assert.deepEqual(f.views.map(item => item.view.phase), ["lobby", "winner"]);
  f.viewer.stop();
});
