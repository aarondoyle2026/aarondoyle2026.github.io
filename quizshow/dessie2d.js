/* Dessie's illustrated 2D rig. A small continuous mesh articulates his head, microphone
   and free arm independently; the existing poses supply expressions and walking keys.
   No game state, audio routing or playback is owned by this renderer. ES5. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) { module.exports = api; }
  if (root) { root.Dessie2D = api; }
}(typeof window !== "undefined" ? window : null, function () {
  "use strict";
  var W = 420, H = 569, NAMES = ["main", "talk1", "talk2", "talk3", "laugh", "wave", "point", "shock", "dance", "shrug", "walk1", "walk2", "walk3", "walk4"];
  var ALIGN = { wave: -18, point: -17, shock: -8, shrug: -5, laugh: -3, dance: -4 };
  var CUE = { intro: "intro", rules: "point", ready: "wave", turn: "point", timeup: "shrug", result: "laugh", winner: "dance", lobby: "wave", wrong: "shrug", right: "laugh", quiet: "quiet" };
  var GESTURES = ["walk", "dance", "wave", "point", "pointup", "jump", "duck", "shock", "shrug", "bow", "laugh", "happy", "quiff", "watch"];
  function clamp(n, low, high) { return Math.max(low, Math.min(high, n)); }
  function smooth(a, b, value) { var t = clamp((value - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function spin(x, y, px, py, angle) { var c = Math.cos(angle), s = Math.sin(angle), dx = x - px, dy = y - py; return { x: px + dx * c - dy * s, y: py + dx * s + dy * c }; }
  function poseAt(flags, cue, age, time, talking, level, reduced) {
    var p = { name: "main", breath: 0, body: 0, head: 0, free: 0, mic: 0, hop: 0, entry: 0, rotation: 0, scaleY: 1, blink: false, talking: !!talking };
    if (reduced) { return p; }
    var gesture = "", i, cuePose = CUE[cue] || "", beat = time * 2.8;
    for (i = 0; i < GESTURES.length; i++) { if (flags[GESTURES[i]]) { gesture = GESTURES[i]; break; } }
    var cueDuration = cuePose === "dance" ? 5400 : cuePose === "intro" ? 2800 : 2400;
    if (talking) { cueDuration = cuePose === "intro" ? 1900 : cuePose === "dance" ? 1400 : 850; }
    if (!gesture && cuePose && age < cueDuration) { gesture = cuePose; }
    if (cuePose === "quiet") { return p; }
    if (gesture === "intro") {
      if (age < 850) { gesture = "walk"; p.entry = 48 * Math.pow(1 - age / 850, 2); }
      else { gesture = "wave"; }
    }
    if (gesture === "walk") { p.name = "walk" + (1 + Math.floor(time * 8) % 4); p.hop = -Math.abs(Math.sin(time * 8 * Math.PI)) * 3; p.head = Math.sin(time * 7) * 0.02; }
    else if (gesture === "dance") { p.name = "dance"; p.hop = -Math.abs(Math.sin(time * 7.5)) * 13; p.rotation = Math.sin(time * 5.2) * 0.045; p.free = Math.sin(time * 9) * 0.1; p.mic = -Math.sin(time * 7) * 0.07; }
    else if (gesture === "wave") { p.name = "wave"; p.free = Math.sin(time * 8.5) * 0.145; p.head = Math.sin(time * 2.2) * 0.025; }
    else if (gesture === "point" || gesture === "pointup") { p.name = "point"; p.free = -0.035 + Math.sin(time * 3.8) * 0.035; }
    else if (gesture === "jump") { p.name = "shock"; p.hop = -Math.abs(Math.sin(time * 6)) * 26; p.scaleY = 1 + Math.sin(time * 6) * 0.015; }
    else if (gesture === "duck") { p.name = "shock"; p.scaleY = 0.94; p.hop = 8; }
    else if (gesture === "shock") { p.name = "shock"; p.head = -0.035; }
    else if (gesture === "shrug") { p.name = "shrug"; p.free = Math.sin(time * 4) * 0.04; p.head = Math.sin(time * 2.2) * 0.035; }
    else if (gesture === "bow") { p.rotation = -0.045; p.head = 0.07; }
    else if (gesture === "laugh" || gesture === "happy") { p.name = "laugh"; p.breath = -Math.abs(Math.sin(time * 12)) * 4; p.head = Math.sin(time * 9) * 0.03; }
    else if (gesture === "watch" || gesture === "quiff") { p.head = Math.sin(time * 1.8) * 0.04; }
    else if (talking) {
      var opening = level === null ? (Math.sin(time * 19) * 0.25 + Math.sin(time * 31 + 1.7) * 0.16 + 0.47) : clamp(level, 0, 1);
      p.name = opening < 0.16 ? "main" : opening < 0.39 ? "talk1" : opening < 0.69 ? "talk2" : "talk3";
      p.head = Math.sin(time * 2.9) * 0.027 + Math.sin(time * 5.1) * 0.01;
      p.mic = Math.sin(time * 3.6) * 0.03; p.free = Math.sin(time * 2.2) * 0.045;
    }
    p.breath += Math.sin(time * 2.05) * 1.5;
    p.body = Math.sin(time * 1.4) * 0.005;
    return p;
  }
  function warpPoint(x, y, p) {
    var originalX = x, originalY = y, r, weight;
    // These smooth weights keep neighbouring triangles attached at each joint.
    weight = (1 - smooth(173, 235, originalY)) * smooth(55, 110, originalX) * (1 - smooth(287, 319, originalX));
    r = spin(x, y, 214, 216, p.head); x += (r.x - x) * weight; y += (r.y - y) * weight;
    weight = smooth(286, 324, originalX) * (1 - smooth(325, 396, originalY));
    r = spin(x, y, 300, 246, p.free); x += (r.x - x) * weight; y += (r.y - y) * weight;
    weight = (1 - smooth(132, 205, originalX)) * smooth(181, 229, originalY) * (1 - smooth(336, 390, originalY));
    r = spin(x, y, 112, 235, p.mic); x += (r.x - x) * weight; y += (r.y - y) * weight;
    weight = 1 - smooth(385, 550, originalY);
    r = spin(x, y, 211, 410, p.body); x += (r.x - x) * weight; y += (r.y - y) * weight;
    y += p.breath * (1 - smooth(345, 565, originalY));
    return { x: x, y: y };
  }
  function mount(box, base) {
    if (!box || typeof document === "undefined") { return false; }
    if (box.dessieActor && !box.dessieActor.destroyed) { return true; }
    base = base || "host/";
    var doc = box.ownerDocument || document, win = doc.defaultView || window;
    var canvas = doc.createElement("canvas"), ctx;
    try { ctx = canvas.getContext("2d", { alpha: true }); } catch (e) { ctx = null; }
    var img = box.querySelector("img.spr"), ownImage = !img, oldVisibility = img && img.style.visibility || "";
    if (!img) { img = doc.createElement("img"); img.className = "spr"; img.alt = ""; img.src = base + "main.webp"; img.draggable = false; box.appendChild(img); }
    box.classList.add("hspr");
    if (!ctx) { return false; }
    canvas.width = W; canvas.height = H; canvas.className = "dessie-actor";
    canvas.setAttribute("aria-hidden", "true"); canvas.style.display = "none"; canvas.style.pointerEvents = "none";
    box.appendChild(canvas);
    var cache = {}, loaded = 0, raf = null, destroyed = false, manualPause = false, pagePause = false, visible = true;
    var cue = "", cueStarted = 0, talkOverride = null, suppliedLevel = null, media = null, mediaListeners = [];
    var lastFrame = -Infinity, frameCount = 0, lastPose = "main", small = false, checkAt = 0, observer = null;
    var posterShown = true, svg = null, stage = doc.getElementById("stage"), mql = win.matchMedia ? win.matchMedia("(prefers-reduced-motion: reduce)") : null;
    var reduced = !!(mql && mql.matches), source = doc.createElement("canvas"), sourceContext;
    source.width = W; source.height = H; sourceContext = source.getContext("2d");
    var previous = doc.createElement("canvas"), previousContext, sourcePose = "", transitionStarted = -Infinity;
    previous.width = W; previous.height = H; previousContext = previous.getContext("2d");
    function now() { return win.performance && win.performance.now ? win.performance.now() : Date.now(); }
    function active() { return !destroyed && !manualPause && !pagePause && !doc.hidden && visible; }
    function stopFrames() { if (raf !== null) { win.cancelAnimationFrame(raf); raf = null; } }
    function request() { if (active() && !reduced && loaded && raf === null) { raf = win.requestAnimationFrame(frame); } }
    function flags() {
      if (!svg || !svg.parentNode) { svg = box.querySelector("svg.host"); }
      var out = {}, i; if (svg) { for (i = 0; i < GESTURES.length; i++) { out[GESTURES[i]] = svg.classList.contains(GESTURES[i]); } out.talk = svg.classList.contains("talk"); }
      return out;
    }
    function currentImage(name) { if (cache[name] && cache[name].ready) { return cache[name].image; } if (cache.main && cache.main.ready) { return cache.main.image; } for (var k in cache) { if (cache[k].ready) { return cache[k].image; } } return null; }
    function faceLeft(f) {
      if (box.getAttribute("data-face")) { return box.getAttribute("data-face") === "left"; }
      var fl = box.querySelector(".hflip"); if (f.walk) { return !!(fl && fl.classList.contains("left")); }
      var br = box.getBoundingClientRect(), sr = stage ? stage.getBoundingClientRect() : { left: 0, width: win.innerWidth };
      return br.left + br.width / 2 > sr.left + sr.width / 2;
    }
    function triangle(a, b, c, da, db, dc) {
      var den = a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y);
      if (!den) { return; }
      var aa = (da.x * (b.y - c.y) + db.x * (c.y - a.y) + dc.x * (a.y - b.y)) / den;
      var bb = (da.y * (b.y - c.y) + db.y * (c.y - a.y) + dc.y * (a.y - b.y)) / den;
      var cc = (da.x * (c.x - b.x) + db.x * (a.x - c.x) + dc.x * (b.x - a.x)) / den;
      var dd = (da.y * (c.x - b.x) + db.y * (a.x - c.x) + dc.y * (b.x - a.x)) / den;
      var ee = (da.x * (b.x * c.y - c.x * b.y) + db.x * (c.x * a.y - a.x * c.y) + dc.x * (a.x * b.y - b.x * a.y)) / den;
      var ff = (da.y * (b.x * c.y - c.x * b.y) + db.y * (c.x * a.y - a.x * c.y) + dc.y * (a.x * b.y - b.x * a.y)) / den;
      var mx = (da.x + db.x + dc.x) / 3, my = (da.y + db.y + dc.y) / 3;
      function edge(p) { var dx = p.x - mx, dy = p.y - my, length = Math.sqrt(dx * dx + dy * dy) || 1; return { x: p.x + dx / length * 0.5, y: p.y + dy / length * 0.5 }; }
      var qa = edge(da), qb = edge(db), qc = edge(dc);
      ctx.save(); ctx.beginPath(); ctx.moveTo(qa.x, qa.y); ctx.lineTo(qb.x, qb.y); ctx.lineTo(qc.x, qc.y); ctx.closePath(); ctx.clip();
      ctx.transform(aa, bb, cc, dd, ee, ff); ctx.drawImage(source, 0, 0); ctx.restore();
    }
    function draw(time, force) {
      if (destroyed || !loaded) { return; }
      if (typeof box.isConnected === "boolean" && !box.isConnected) { destroy(); return; }
      var f = flags(), talking = talkOverride === null ? !!f.talk : talkOverride;
      var p = poseAt(f, cue, Math.max(0, time - cueStarted), time / 1000, talking, suppliedLevel, reduced);
      var image = currentImage(p.name); if (!image) { return; }
      if (time > checkAt) { var rect = box.getBoundingClientRect(); small = rect.width < 120; checkAt = time + 500; }
      var sameFamily = function (a, b) { return ((a === "main" || a.indexOf("talk") === 0) && (b === "main" || b.indexOf("talk") === 0)) || (a.indexOf("walk") === 0 && b.indexOf("walk") === 0); };
      if (sourcePose && sourcePose !== p.name && !sameFamily(sourcePose, p.name) && !reduced) {
        previousContext.clearRect(0, 0, W, H); previousContext.drawImage(source, 0, 0); transitionStarted = time;
      }
      sourcePose = p.name;
      sourceContext.clearRect(0, 0, W, H);
      var blend = reduced ? 1 : clamp((time - transitionStarted) / 150, 0, 1);
      if (blend < 1) { sourceContext.globalAlpha = 1 - blend; sourceContext.drawImage(previous, 0, 0); sourceContext.globalCompositeOperation = "lighter"; }
      sourceContext.globalAlpha = blend; sourceContext.drawImage(image, ALIGN[p.name] || 0, 0, W, H);
      sourceContext.globalAlpha = 1; sourceContext.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, W, H); ctx.save();
      ctx.translate(W / 2 + p.entry, H - 3 + p.hop); ctx.rotate(p.rotation); ctx.scale(faceLeft(f) ? -1 : 1, p.scaleY); ctx.translate(-W / 2, -(H - 3));
      if (reduced) { ctx.drawImage(source, 0, 0); }
      else {
        var xs = small ? [0, 105, 210, 315, W] : [0, 70, 130, 180, 230, 285, 330, 375, W];
        var ys = small ? [0, 100, 200, 300, 400, 500, H] : [0, 60, 115, 170, 215, 260, 320, 390, 455, 510, H];
        var row = [], points = [], i, j;
        for (j = 0; j < ys.length; j++) { row[j] = []; points[j] = []; for (i = 0; i < xs.length; i++) { row[j][i] = { x: xs[i], y: ys[j] }; points[j][i] = warpPoint(xs[i], ys[j], p); } }
        for (j = 0; j < ys.length - 1; j++) { for (i = 0; i < xs.length - 1; i++) {
          triangle(row[j][i], row[j][i + 1], row[j + 1][i], points[j][i], points[j][i + 1], points[j + 1][i]);
          triangle(row[j + 1][i], row[j][i + 1], row[j + 1][i + 1], points[j + 1][i], points[j][i + 1], points[j + 1][i + 1]);
        } }
      }
      ctx.restore(); lastPose = p.name; frameCount++;
      if (posterShown) { posterShown = false; canvas.style.display = ""; img.style.visibility = "hidden"; box.classList.add("dessie-animated"); }
      box.setAttribute("data-dessie-pose", p.name); box.setAttribute("data-dessie-talking", String(!!talking));
    }
    function frame(time) {
      raf = null; if (!active()) { return; }
      if (time - lastFrame >= (small ? 45 : 32)) { draw(time); lastFrame = time; }
      request();
    }
    function refresh() { draw(now(), true); request(); }
    function visibility() { if (!active()) { stopFrames(); } else { refresh(); } }
    function motionChange() { reduced = !!mql.matches; stopFrames(); refresh(); }
    function hidePage() { pagePause = true; stopFrames(); }
    function showPage() { pagePause = false; visibility(); }
    function clearMedia() { if (media) { mediaListeners.forEach(function (item) { media.removeEventListener(item[0], item[1]); }); } mediaListeners = []; media = null; }
    function destroy() {
      if (destroyed) { return; } destroyed = true; api.destroyed = true; stopFrames(); clearMedia();
      if (observer) { observer.disconnect(); }
      doc.removeEventListener("visibilitychange", visibility); win.removeEventListener("pagehide", hidePage); win.removeEventListener("pageshow", showPage);
      if (mql) { if (mql.removeEventListener) { mql.removeEventListener("change", motionChange); } else if (mql.removeListener) { mql.removeListener(motionChange); } }
      if (canvas.parentNode) { canvas.parentNode.removeChild(canvas); }
      img.style.visibility = oldVisibility; box.classList.remove("dessie-animated");
      if (ownImage && img.parentNode) { img.parentNode.removeChild(img); box.classList.remove("hspr"); }
      if (box.dessieActor === api) { box.dessieActor = null; }
    }
    var api = {
      destroyed: false,
      setCue: function (type) { cue = typeof type === "string" && CUE[type] ? type : ""; cueStarted = now(); if (cue === "quiet") { talkOverride = false; suppliedLevel = null; } refresh(); },
      setTalking: function (on) { talkOverride = on === null ? null : !!on; if (!on) { suppliedLevel = null; } refresh(); },
      setLevel: function (level) { suppliedLevel = typeof level === "number" && isFinite(level) ? clamp(level, 0, 1) : null; },
      setAudio: function (element) {
        clearMedia(); talkOverride = false; suppliedLevel = null; media = element || null;
        if (media && media.addEventListener) {
          var play = function () { talkOverride = true; refresh(); }, stop = function () { talkOverride = false; suppliedLevel = null; refresh(); };
          [["playing", play], ["pause", stop], ["waiting", stop], ["stalled", stop], ["ended", stop], ["error", stop]].forEach(function (item) { media.addEventListener(item[0], item[1]); mediaListeners.push(item); });
          if (!media.paused && media.readyState >= 2) { talkOverride = true; }
        }
        refresh();
      },
      pause: function () { manualPause = true; stopFrames(); },
      resume: function () { manualPause = false; visibility(); },
      destroy: destroy,
      getState: function () { return { pose: lastPose, paused: !active(), reduced: reduced, frames: frameCount, talking: talkOverride }; }
    };
    box.dessieActor = api;
    doc.addEventListener("visibilitychange", visibility); win.addEventListener("pagehide", hidePage); win.addEventListener("pageshow", showPage);
    if (mql) { if (mql.addEventListener) { mql.addEventListener("change", motionChange); } else if (mql.addListener) { mql.addListener(motionChange); } }
    if (win.IntersectionObserver) { observer = new win.IntersectionObserver(function (entries) { visible = entries[0] ? entries[0].isIntersecting : true; visibility(); }, { rootMargin: "80px" }); observer.observe(box); }
    NAMES.forEach(function (name) {
      var image = new win.Image(); cache[name] = { image: image, ready: false };
      image.onload = function () { if (destroyed) { return; } cache[name].ready = true; loaded++; if (name === "main" && !cueStarted) { cueStarted = now(); } refresh(); };
      image.onerror = function () { if (destroyed) { return; } cache[name].ready = false; if (name === "main" && !loaded) { img.style.visibility = oldVisibility; } };
      image.src = base + name + ".webp";
    });
    return true;
  }
  return { mount: mount, poseAt: poseAt, warpPoint: warpPoint };
}));
