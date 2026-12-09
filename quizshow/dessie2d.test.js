const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const engine = require('./dessie2d');
const src = fs.readFileSync(path.join(__dirname, 'dessie2d.js'), 'utf8');

test('the rig moves the head and free hand independently while idle feet stay anchored', () => {
  const p = engine.poseAt({}, 'intro', 1500, 2, false, null, false);
  assert.equal(p.name, 'wave');
  const hand = engine.warpPoint(350, 125, p), head = engine.warpPoint(200, 80, p), foot = engine.warpPoint(210, 569, p);
  assert.ok(Math.hypot(hand.x - 350, hand.y - 125) > 2);
  assert.ok(Math.hypot(head.x - 200, head.y - 80) > 1);
  assert.ok(Math.hypot(foot.x - 210, foot.y - 569) < .001);
  const staticArm = engine.warpPoint(350, 125, { ...p, free: 0 });
  assert.ok(Math.hypot(hand.x - staticArm.x, hand.y - staticArm.y) > 2);
});

test('recorded speech levels control mouth shapes and quiet speech closes the mouth', () => {
  assert.equal(engine.poseAt({}, '', 0, 2, false, 1, false).name, 'main');
  assert.equal(engine.poseAt({}, '', 0, 2, true, 0, false).name, 'main');
  assert.equal(engine.poseAt({}, '', 0, 2, true, .8, false).name, 'talk3');
  assert.equal(engine.poseAt({}, '', 0, 2, true, .2, false).name, 'talk1');
  assert.equal(engine.poseAt({}, 'quiet', 0, 2, true, 1, false).name, 'main');
});

test('entrance, result and winner sequences respond to cues and existing SVG classes', () => {
  const entry = engine.poseAt({}, 'intro', 100, .1, false, null, false);
  assert.match(entry.name, /^walk[1-4]$/); assert.ok(entry.entry > 0);
  assert.equal(engine.poseAt({}, 'intro', 1200, 1.2, false, null, false).name, 'wave');
  assert.equal(engine.poseAt({}, 'winner', 1200, 1.2, false, null, false).name, 'dance');
  assert.equal(engine.poseAt({}, 'timeup', 1200, 1.2, false, null, false).name, 'shrug');
  assert.equal(engine.poseAt({ walk: true }, 'winner', 1200, 1.2, false, null, false).name.startsWith('walk'), true);
  assert.equal(engine.poseAt({}, 'winner', 6000, 6, false, null, false).name, 'main');
});

test('reduced motion is a static illustration without gesture, travel or mouth animation', () => {
  const p = engine.poseAt({ walk: true }, 'winner', 100, 1.2, true, 1, true);
  assert.equal(p.name, 'main');
  for (const key of ['head','body','free','mic','hop','entry','rotation','breath']) assert.equal(p[key], 0);
  assert.deepEqual(engine.warpPoint(200, 100, p), { x: 200, y: 100 });
});

function fixture({ reduce = false, observe = false } = {}) {
  let time = 0, next = 0, imageList = [], connected = true;
  const frames = new Map(), events = {}, classes = new Set(), children = [];
  function eventNode() { const handlers = {}; return { addEventListener(type, cb) { (handlers[type] ||= []).push(cb); }, removeEventListener(type, cb) { handlers[type] = (handlers[type] || []).filter(fn => fn !== cb); }, fire(type) { for (const fn of handlers[type] || []) fn(); }, handlers }; }
  const win = Object.assign(eventNode(), { innerWidth: 1200, performance: { now: () => time }, requestAnimationFrame(fn) { frames.set(++next, fn); return next; }, cancelAnimationFrame(id) { frames.delete(id); }, matchMedia: () => ({ matches: reduce, addEventListener() {}, removeEventListener() {} }) });
  var intersection = null;
  if (observe) win.IntersectionObserver = function (callback) { intersection = callback; this.observe = () => {}; this.disconnect = () => { intersection = null; }; };
  function Image() { imageList.push(this); } win.Image = Image;
  const svgClasses = new Set();
  const svg = { parentNode: {}, classList: { contains: cls => svgClasses.has(cls) } };
  const original = { style: {}, parentNode: null };
  const context = new Proxy({}, { get: (o, p) => o[p] || (o[p] = () => {}), set: (o, p, v) => { o[p] = v; return true; } });
  const doc = Object.assign(eventNode(), { hidden: false, defaultView: win, getElementById() { return null; }, createElement(tag) { return { style: {}, parentNode: null, setAttribute() {}, getContext() { return context; } }; } });
  const attrs = {};
  const box = { ownerDocument: doc, classList: { add: c => classes.add(c), remove: c => classes.delete(c) },
    get isConnected() { return connected; }, querySelector(sel) { return sel === 'img.spr' ? original : sel === 'svg.host' ? svg : null; },
    getBoundingClientRect() { return { left: 0, width: 340, height: 460 }; }, getAttribute: name => attrs[name], setAttribute(name, val) { attrs[name] = val; },
    appendChild(el) { children.push(el); el.parentNode = this; }, removeChild(el) { children.splice(children.indexOf(el), 1); el.parentNode = null; } };
  original.parentNode = box;
  const sandbox = { window: win, document: doc, Date, Math, isFinite }; vm.createContext(sandbox); vm.runInContext(src, sandbox);
  return { box, doc, win, frames, children, original, classes, svgClasses, images: imageList,
    mount: () => win.Dessie2D.mount(box, 'host/'),
    load(name = 'main') { const image = imageList.find(im => im.src === 'host/' + name + '.webp'); image.onload(); },
    fail(name) { imageList.find(im => im.src === 'host/' + name + '.webp').onerror(); },
    frame(ms = 40) { time += ms; const work = [...frames.values()]; frames.clear(); work.forEach(fn => fn(time)); },
    remove() { connected = false; },
    intersect(value) { if (intersection) intersection([{ isIntersecting: value }]); },
    media() { return Object.assign(eventNode(), { paused: true, readyState: 0 }); }
  };
}

test('mount is idempotent and optional missing poses keep the main rig working', () => {
  const h = fixture(); assert.equal(h.mount(), true); const count = h.children.length;
  assert.equal(h.mount(), true); assert.equal(h.children.length, count);
  h.load(); h.fail('wave'); h.box.dessieActor.setCue('intro'); h.frame(1200);
  assert.equal(h.original.style.visibility, 'hidden'); assert.ok(h.frames.size);
  assert.equal(h.classes.has('dessie-animated'), true);
});

test('media events only animate while playback is running and remove old bindings', () => {
  const h = fixture(); h.mount(); h.load(); const api = h.box.dessieActor, audio = h.media();
  api.setAudio(audio); assert.equal(api.getState().talking, false);
  audio.fire('playing'); assert.equal(api.getState().talking, true);
  audio.fire('waiting'); assert.equal(api.getState().talking, false);
  audio.fire('playing'); api.setAudio(null); audio.fire('playing'); assert.equal(api.getState().talking, false);
  assert.equal(audio.handlers.playing.length, 0);
});

test('manual pause, hidden pages, removal and destroy all stop scheduled frames', () => {
  const h = fixture(); h.mount(); h.load(); const api = h.box.dessieActor;
  assert.equal(h.frames.size, 1); api.pause(); assert.equal(h.frames.size, 0);
  api.resume(); assert.equal(h.frames.size, 1);
  h.doc.hidden = true; h.doc.fire('visibilitychange'); assert.equal(h.frames.size, 0);
  h.doc.hidden = false; h.doc.fire('visibilitychange'); assert.equal(h.frames.size, 1);
  h.remove(); h.frame(); assert.equal(h.frames.size, 0); assert.equal(api.destroyed, true);
  assert.equal(h.box.dessieActor, null); assert.equal(h.original.style.visibility, '');
  assert.equal(h.children.length, 0); api.destroy();
});

test('reduced-motion mount renders once without a perpetual animation loop', () => {
  const h = fixture({ reduce: true }); h.mount(); h.load();
  assert.equal(h.frames.size, 0); h.box.dessieActor.setCue('winner'); h.box.dessieActor.setTalking(true);
  assert.equal(h.frames.size, 0); assert.equal(h.box.dessieActor.getState().pose, 'main');
});


test('offscreen actors stay stopped through cue changes and resume without duplicate loops', () => {
  const h = fixture({ observe: true }); h.mount(); h.load(); const api = h.box.dessieActor;
  h.intersect(false); assert.equal(h.frames.size, 0);
  api.setCue('intro'); api.resume(); assert.equal(h.frames.size, 0);
  h.intersect(true); assert.equal(h.frames.size, 1);
  api.resume(); h.intersect(true); assert.equal(h.frames.size, 1);
  api.destroy(); assert.equal(h.frames.size, 0);
});

test('fast display callbacks do not render more than thirty frames per second', () => {
  const h = fixture(); h.mount(); h.load(); const api = h.box.dessieActor, start = api.getState().frames;
  for (let i = 0; i < 30; i++) h.frame(10);
  const rendered = api.getState().frames - start;
  assert.ok(rendered > 0 && rendered <= 10, 'rendered ' + rendered + ' in300ms');
  api.destroy();
});
