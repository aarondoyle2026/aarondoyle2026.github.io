const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const source = fs.readFileSync(path.join(__dirname, "host.js"), "utf8");
const allLines = JSON.parse(fs.readFileSync(path.join(__dirname, "lines.json"), "utf8"));

function node(tag = "DIV") {
  const handlers = {}, children = {}, attrs = {}, classes = new Set();
  return {
    tagName: tag, textContent: "", hidden: false, disabled: false, innerHTML: "", children, attrs,
    classList: { add: x => classes.add(x), remove: x => classes.delete(x), contains: x => classes.has(x) },
    appendChild() {}, insertBefore() {}, removeAttribute(key) { delete attrs[key]; },
    setAttribute(key, value) { attrs[key] = value; }, getAttribute(key) { return attrs[key] || null; },
    querySelector(key) { return children[key] || (children[key] = node(key)); },
    contains(child) { return child === this; },
    addEventListener(type, fn) { (handlers[type] ||= []).push(fn); },
    fire(type, event = {}) { for (const fn of handlers[type] || []) fn({ target: this, ...event }); }
  };
}
function harness({ search = "", clips = true, rejectAudio = false } = {}) {
  const doc = node(), win = node(), played = [], spoken = [], timers = new Map(), storage = {};
  let serial = 0, panel, cancelled = 0;
  const firstText = allLines.thirty.intro;
  doc.currentScript = { src: "https://example.test/games/dessie/host.js", getAttribute: name => name === "data-dessie-game" ? "thirty" : null };
  doc.readyState = "loading"; doc.head = node(); doc.body = node();
  doc.createElement = tag => { const el = node(tag); if (tag === "aside") panel = el; return el; };
  doc.querySelector = () => null;
  const manifest = { clips: {}, durations: {} };
  if (clips) for (const [i, text] of Object.values(allLines.thirty).entries()) {
    const file = (i + 1).toString(16).padStart(16, "0") + ".mp3";
    manifest.clips[text] = file; manifest.durations[file] = 12;
  }
  function Audio(src) {
    this.src = src; this.paused = false;
    this.play = () => { played.push(this); return rejectAudio ? Promise.reject(new Error("unavailable")) : Promise.resolve(); };
    this.pause = () => { this.paused = true; }; this.load = () => {}; this.removeAttribute = () => {};
  }
  const context = {
    document: doc, window: win, location: { href: "https://example.test/games/thirty.html" + search, search },
    localStorage: { getItem: key => storage[key], setItem: (key, value) => { storage[key] = value; } },
    URL, URLSearchParams, Audio, Date, Promise,
    setTimeout: (fn, delay) => { timers.set(++serial, { fn, delay }); return serial; }, clearTimeout: id => timers.delete(id),
    fetch: async url => ({ ok: true, json: async () => url.endsWith("lines.json") ? allLines : manifest }),
    SpeechSynthesisUtterance: function (text) { this.text = text; }
  };
  Object.assign(win, {
    Audio, SpeechSynthesisUtterance: context.SpeechSynthesisUtterance,
    speechSynthesis: { cancel() { cancelled++; }, speak: utterance => spoken.push(utterance) },
    Dessie2D: { mount() {} }
  });
  vm.createContext(context); vm.runInContext(source, context);
  return {
    api: win.DessieHost, doc, win, played, spoken, storage, timers, firstText,
    get panel() { return panel; }, get caption() { return panel.children[".dh-caption"]; },
    get voice() { return panel.children[".dh-voice"]; }, get cancelled() { return cancelled; },
    async ready() { for (let i = 0; i < 10; i++) await Promise.resolve(); doc.fire("DOMContentLoaded"); },
    unlock() { doc.fire("keydown", { target: doc.body }); }
  };
}

test("the immediate API queues introductions safely until assets, DOM and a gesture are ready", async () => {
  const h = harness();
  const privateData = Object.defineProperty({}, "word", { get() { throw new Error("Private clue was read"); } });
  h.api.event({ game: "thirty", type: "intro", key: "start", detail: privateData });
  h.api.event({ game: "thirty", type: "rules", key: "rules", detail: privateData });
  assert.equal(h.played.length, 0);
  await h.ready(); assert.equal(h.played.length, 0);
  h.unlock(); assert.equal(h.played.length, 1); assert.equal(h.caption.textContent, allLines.thirty.intro);
  h.played[0].onended(); assert.equal(h.played.length, 2); assert.equal(h.caption.textContent, allLines.thirty.rules);
  assert.ok([...h.timers.values()].some(t => t.delay === 18000), "manifest seconds are converted to milliseconds");
});

test("a timed phase immediately cancels audio and hides the host, including on duplicate events", async () => {
  const h = harness(); await h.ready(); h.unlock();
  h.api.event({ type: "ready", key: "same" }); assert.equal(h.played.length, 1);
  h.api.event({ type: "ready", key: "same", timed: true });
  assert.equal(h.played[0].paused, true); assert.equal(h.panel.hidden, true);
  assert.equal(h.timers.size, 0);
  h.api.event({ type: "timeup", key: "end" });
  assert.equal(h.panel.hidden, false); assert.equal(h.played.length, 2);
});

test("non-host events cancel pending narration and never speak their details", async () => {
  const h = harness(); h.api.event({ type: "intro", key: "waiting" });
  h.api.event({ type: "lobby", key: "guest", speaker: false, detail: "SECRET ROLE" });
  await h.ready(); h.unlock(); assert.equal(h.played.length, 0); assert.equal(h.api.quiet(), true);
  h.api.event({ type: "ready", key: "guest2", speaker: false }); assert.equal(h.played.length, 0);
  h.api.event({ type: "ready", key: "host", speaker: true }); assert.equal(h.played.length, 1);
  assert.equal(h.caption.textContent.includes("SECRET"), false);
});

test("quiet phones keep captions, and the voice button enables speech with one click", async () => {
  const h = harness({ search: "?quiet=1" }); await h.ready(); h.unlock();
  h.api.event({ type: "intro", key: "quiet" });
  assert.equal(h.played.length, 0); assert.equal(h.api.quiet(), true); assert.equal(h.caption.textContent, h.firstText);
  h.doc.fire("pointerdown", { target: h.voice }); h.voice.fire("click");
  assert.equal(h.api.quiet(), false); assert.equal(h.played.length, 1); assert.equal(h.storage.dessie_voice, "on");
  h.voice.fire("click"); assert.equal(h.played[0].paused, true); assert.equal(h.api.quiet(), true);
});

test("the first Enable voice click does not immediately mute an unlocked gesture", async () => {
  const h = harness(); await h.ready(); h.api.event({ type: "intro", key: "start" });
  assert.equal(h.voice.textContent, "Enable voice");
  h.doc.fire("pointerdown", { target: h.voice }); h.voice.fire("click");
  assert.equal(h.api.quiet(), false); assert.equal(h.voice.textContent, "Voice on"); assert.equal(h.played.length, 1);
});

test("missing and rejected recordings fall back to device speech once, while duplicate phase updates stay silent", async () => {
  for (const options of [{ clips: false }, { rejectAudio: true }]) {
    const h = harness(options); await h.ready(); h.unlock();
    h.api.event({ type: "ready", key: "turn1" });
    for (let i = 0; i < 5; i++) await Promise.resolve();
    assert.equal(h.spoken.length, 1); assert.equal(h.spoken[0].text, allLines.thirty.ready);
    h.api.event({ type: "ready", key: "turn1", detail: "SECRET" }); assert.equal(h.spoken.length, 1);
    h.api.event({ type: "turn", key: "active", timed: true }); assert.equal(h.timers.size, 0);
  }
});

test("starting a timed phase before assets load prevents stale introduction playback", async () => {
  const h = harness(); h.api.event({ type: "intro", key: "start" }); h.api.event({ type: "turn", key: "live", timed: true });
  await h.ready(); h.unlock(); assert.equal(h.played.length, 0); assert.equal(h.panel.hidden, true);
});
