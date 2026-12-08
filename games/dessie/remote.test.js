/* Run with: node --test games/dessie/remote.test.js */
const test = require("node:test");
const assert = require("node:assert/strict");
const remote = require("./remote.js");

function box(left, top, width = 100, height = 50) {
  return { left, top, width, height, right: left + width, bottom: top + height };
}
function candidate(rect) { return { getBoundingClientRect: () => rect }; }

test("D-pad follows rows and columns instead of jumping to diagonal cards", () => {
  const first = candidate(box(0, 0));
  const right = candidate(box(150, 0));
  const down = candidate(box(0, 100));
  const diagonal = candidate(box(105, 70));
  const all = [first, right, down, diagonal];
  assert.equal(remote.chooseNext(first, all, "ArrowRight"), right);
  assert.equal(remote.chooseNext(first, all, "ArrowDown"), down);
  assert.equal(remote.chooseNext(right, all, "ArrowLeft"), first);
  assert.equal(remote.chooseNext(first, all, "ArrowLeft"), first);
  assert.equal(remote.chooseNext(null, all, "ArrowDown"), first);
  assert.equal(remote.chooseNext(null, [], "ArrowDown"), null);
});

function fixture(view, app = true) {
  const attrs = { "data-dessie-view": view };
  const handlers = {};
  const elements = [];
  const doc = {
    readyState: "complete",
    currentScript: { src: "https://example.test/games/dessie/remote.js" },
    body: { getAttribute: name => attrs[name] || null },
    head: { appendChild() {} },
    createElement() { return {}; },
    addEventListener(name, fn) { handlers[name] = fn; },
    getElementById() { return null; },
    querySelectorAll(selector) {
      if (selector === ".dessie-remote-focus") {
        return elements.filter(el => el.classes.has("dessie-remote-focus"));
      }
      return elements;
    }
  };
  doc.activeElement = doc.body;
  const location = new URL("https://example.test/" + (view === "buzzer" ? "quizshow/" : "games/") + (app ? "?app=1" : ""));
  const win = { document: doc, location, URL, getComputedStyle() { return { display: "block", visibility: "visible" }; }, setTimeout };
  let stopped = 0;
  win.speechSynthesis = { cancel() { stopped++; } };
  function button(id, rect, overrides = {}) {
    const classes = new Set();
    const el = {
      id, tagName: "BUTTON", tabIndex: 0, parentElement: doc.body,
      classes, disabled: false, clicked: 0,
      classList: { add(value) { classes.add(value); }, remove(value) { classes.delete(value); } },
      getAttribute() { return null; }, hasAttribute() { return false; },
      getBoundingClientRect() { return rect; },
      focus() { doc.activeElement = el; },
      click() { el.clicked++; }, scrollIntoView() {}, ...overrides
    };
    elements.push(el); return el;
  }
  function key(key) {
    const e = { key, prevented: false, stopped: false, preventDefault() { this.prevented = true; }, stopImmediatePropagation() { this.stopped = true; } };
    handlers.keydown(e); return e;
  }
  return { doc, win, button, key, get stopped() { return stopped; }, install() { return remote.install(win); } };
}

test("TV menu starts focused, skips unavailable controls, and activates only once", () => {
  const f = fixture("menu");
  const first = f.button("first", box(0, 0));
  f.button("disabled", box(110, 0), { disabled: true });
  f.button("hidden", box(120, 0), { hidden: true });
  const last = f.button("last", box(150, 0));
  f.install();
  assert.equal(f.doc.activeElement, first);
  assert.equal(f.key("ArrowRight").stopped, true);
  assert.equal(f.doc.activeElement, last);
  const e = f.key("Enter");
  assert.equal(last.clicked, 1);
  assert.equal(first.clicked, 0);
  assert.equal(e.prevented, true);
  assert.equal(e.stopped, true);
});

test("quiz OK keeps its existing primary action until toolbar navigation", () => {
  const f = fixture("buzzer");
  const voice = f.button("voice", box(0, 100));
  const menu = f.button("menu", box(150, 100));
  f.win.QSTV = {};
  f.install();
  assert.equal(f.doc.activeElement, f.doc.body);
  assert.equal(f.key("Enter").stopped, false);
  assert.equal(f.key("ArrowRight").stopped, false);
  assert.equal(f.key("ArrowDown").stopped, true);
  assert.equal(f.doc.activeElement, voice);
  f.key("ArrowRight");
  assert.equal(f.doc.activeElement, menu);
  assert.equal(f.key("Enter").stopped, true);
  assert.equal(menu.clicked, 1);
  assert.equal(voice.clicked, 0);
});

test("Back returns to the shared menu and leaves native double-Back exit to the menu", () => {
  const menu = fixture("menu");
  assert.equal(menu.install().back(), false);
  assert.equal(menu.win.location.href, "https://example.test/games/?app=1");
  const tv = fixture("tv");
  let hostStopped = 0;
  tv.win.DessieHost = { stop() { hostStopped++; } };
  assert.equal(tv.install().back(), true);
  assert.equal(tv.win.location.href, "https://example.test/games/?app=1");
  assert.equal(tv.stopped, 1);
  assert.equal(hostStopped, 1);
  const browser = fixture("tv", false);
  browser.install().back();
  assert.equal(browser.win.location.href, "https://example.test/games/");
});

test("text entry keeps normal keyboard behavior", () => {
  const f = fixture("tv");
  f.install();
  f.doc.activeElement = { tagName: "INPUT", type: "text" };
  assert.equal(f.key("ArrowLeft").stopped, false);
  assert.equal(f.key("Enter").stopped, false);
  assert.equal(remote.isEditable({ tagName: "INPUT", type: "button" }), false);
  assert.equal(remote.isEditable({ isContentEditable: true }), true);
});
