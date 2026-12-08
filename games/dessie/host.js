/* Shared, public-only Dessie narration. Game clocks and private game data stay in their games. */
(function () {
  "use strict";
  var script = document.currentScript;
  var base = new URL("../../", script && script.src || location.href);
  var game = script && script.getAttribute("data-dessie-game") || "hub";
  var params = new URLSearchParams(location.search);
  var app = params.get("app") === "1" || !!window.AndroidTTS;
  var enabled = params.get("quiet") !== "1", speaker = true, timed = false, unlocked = false;
  try { if (params.get("quiet") !== "1" && localStorage.getItem("dessie_voice") === "off") { enabled = false; } } catch (e) {}
  var panel, caption, voiceButton, figure, pose, lines = {}, manifest = {}, ready = false;
  var queue = [], seen = {}, seenOrder = [], current = null, last = null, serial = 0, audio = null, timer = null, androidDone = null;
  var awaiting = [];

  function url(path) { return new URL(path, base).href; }
  function quiet() { return !enabled || !speaker; }
  function stop() {
    serial++; clearTimeout(timer); timer = null; androidDone = null;
    if (audio) { audio.onended = audio.onerror = null; audio.pause(); audio.removeAttribute("src"); audio.load(); audio = null; }
    if (window.speechSynthesis) { window.speechSynthesis.cancel(); }
    if (window.AndroidTTS) { try { window.AndroidTTS.stop(); } catch (e) {} }
    if (pose) { pose.classList.remove("talk"); }
    current = null;
  }
  function paint() {
    if (!panel) { return; }
    panel.hidden = timed;
    voiceButton.textContent = !enabled ? "Voice off" : !unlocked ? "Enable voice" : "Voice on";
    voiceButton.setAttribute("aria-pressed", enabled && unlocked ? "true" : "false");
    voiceButton.disabled = !speaker;
    voiceButton.title = !speaker ? "Dessie speaks on the room host's screen" : "Turn Dessie's voice on or off";
    if (!speaker) { caption.textContent = "Dessie speaks on the room host's screen."; }
    else if (last && !current) { caption.textContent = last.text; }
    else if (!last) { caption.textContent = params.get("quiet") === "1" ? "Dessie is on the TV. Voice is off on this phone." : "Your host, Dessie. Ready when you are."; }
  }
  function complete(id) {
    if (id !== serial) { return; }
    clearTimeout(timer); timer = null; androidDone = null;
    if (pose) { pose.classList.remove("talk"); }
    if (audio) { audio.onended = audio.onerror = null; audio = null; }
    current = null;
    drain();
  }
  function fallback(text, id) {
    if (id !== serial || quiet() || timed) { return; }
    var duration = Math.max(1800, Math.min(28000, text.length * 72 + 1200));
    if (window.AndroidTTS) {
      try {
        if (window.AndroidTTS.ready()) {
          var started = Date.now();
          androidDone = function () { if (Date.now() - started > 250) { complete(id); } };
          window.AndroidTTS.speak(text, 1.03, 1, 1);
          timer = setTimeout(function () { complete(id); }, duration + 3000);
          return;
        }
      } catch (e) {}
    }
    if (window.speechSynthesis && window.SpeechSynthesisUtterance) {
      var utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "en-GB"; utterance.rate = 1.03;
      utterance.onend = utterance.onerror = function () { complete(id); };
      timer = setTimeout(function () { complete(id); }, duration + 3000);
      try { window.speechSynthesis.speak(utterance); return; } catch (e) {}
    }
    // Captions remain useful on devices without speech support.
    timer = setTimeout(function () { complete(id); }, Math.min(duration, 6000));
  }
  function play(entry) {
    var id = ++serial;
    current = entry; caption.textContent = entry.text;
    if (pose) { pose.classList.add("talk"); }
    var file = manifest.clips && manifest.clips[entry.text];
    if (!file || !/^[a-f0-9]{16}\.mp3$/.test(file) || !window.Audio) { fallback(entry.text, id); return; }
    var clip = new Audio(url("quizshow/voice/" + file)), failed = false;
    audio = clip; clip.preload = "auto";
    function fail() {
      if (failed || id !== serial) { return; } failed = true;
      clearTimeout(timer); clip.onended = clip.onerror = null; clip.pause();
      if (audio === clip) { audio = null; }
      fallback(entry.text, id);
    }
    clip.onended = function () { complete(id); };
    clip.onerror = fail;
    var ms = manifest.durations && manifest.durations[file];
    // A missing/stalled clip must not leave the host speaking forever.
    timer = setTimeout(fail, Math.max(8000, Math.min(45000, (typeof ms === "number" ? ms * 1000 : entry.text.length * 72) + 6000)));
    try { var promise = clip.play(); if (promise && promise.catch) { promise.catch(fail); } } catch (e) { fail(); }
  }
  function drain() {
    if (!ready || !panel || !unlocked || quiet() || timed || current || !queue.length) { return; }
    play(queue.shift());
  }
  function remember(key) {
    if (!key) { return true; }
    if (seen[key]) { return false; }
    seen[key] = true; seenOrder.push(key);
    if (seenOrder.length > 200) { delete seen[seenOrder.shift()]; }
    return true;
  }
  function request(text, options) {
    options = options || {};
    if (typeof text !== "string" || !text || timed || !speaker || !remember(options.key)) { return; }
    last = { text: text, key: options.key }; paint();
    if (!enabled) { return; }
    queue.push(last); if (queue.length > 3) { queue.shift(); }
    drain();
  }
  function event(value) {
    value = value || {};
    if (value.game && lines[value.game]) { game = value.game; }
    if (typeof value.speaker === "boolean") { setSpeaker(value.speaker); }
    timed = !!value.timed;
    if (timed) { queue = []; awaiting = []; stop(); paint(); return; }
    paint();
    if (!speaker) { return; }
    if (!ready) {
      awaiting.push({ game: value.game || game, type: value.type, key: value.key, speaker: value.speaker });
      if (awaiting.length > 3) { awaiting.shift(); }
      return;
    }
    var group = lines[value.game || game], text = group && group[value.type];
    if (!text) { return; }
    var key = (value.game || game) + ":" + (value.key || value.type);
    if (seen[key]) { return; }
    // Phase changes cancel old commentary; rules and introductions may be heard in sequence.
    if (value.type !== "intro" && value.type !== "rules") { queue = []; stop(); }
    request(text, { key: key });
  }
  function setSpeaker(value) {
    var next = !!value;
    if (speaker === next) { return; }
    speaker = next;
    if (!speaker) { queue = []; awaiting = []; stop(); }
    paint();
  }
  function unlock() {
    if (unlocked) { return; }
    unlocked = true; paint(); drain();
  }
  function setVoice(value) {
    enabled = value;
    try { localStorage.setItem("dessie_voice", enabled ? "on" : "off"); } catch (e) {}
    if (!enabled) { queue = []; stop(); }
    else if (last && !timed && speaker && !current && !queue.length) { queue.push(last); }
    paint(); drain();
  }
  window.DessieHost = {
    event: event,
    say: function (text, options) { request(text, options); },
    quiet: quiet,
    setGame: function (slug) { if (typeof slug === "string") { game = slug; } },
    setSpeaker: setSpeaker,
    stop: function () { queue = []; awaiting = []; stop(); },
    // TV viewers use this before joining or leaving a room.
    cancel: function () { queue = []; awaiting = []; stop(); }
  };
  var previousDone = window.__ttsDone;
  window.__ttsDone = function () { if (androidDone) { androidDone(); } if (typeof previousDone === "function") { previousDone(); } };
  function gesture(e) { if (voiceButton && (e.target === voiceButton || voiceButton.contains(e.target))) { return; } unlock(); }
  document.addEventListener("pointerdown", gesture, { passive: true, capture: true });
  document.addEventListener("keydown", gesture, true);
  window.addEventListener("pagehide", function () { queue = []; stop(); });

  function mount() {
    var css = document.createElement("link"); css.rel = "stylesheet"; css.href = url("games/dessie/host.css"); document.head.appendChild(css);
    panel = document.createElement("aside"); panel.className = "dessie-host"; panel.setAttribute("aria-label", "Dessie, your host");
    panel.innerHTML = '<div class="dh-figure" aria-hidden="true"><svg class="host" xmlns="http://www.w3.org/2000/svg"></svg></div><div class="dh-words"><b>Dessie</b><p class="dh-caption" aria-live="polite"></p></div><nav class="dh-actions" aria-label="Host controls"><button type="button" class="dh-voice" data-remote></button><button type="button" class="dh-rules" data-remote>Rules</button><a class="dh-menu" data-remote>Game menu</a></nav>';
    caption = panel.querySelector(".dh-caption"); voiceButton = panel.querySelector(".dh-voice"); figure = panel.querySelector(".dh-figure"); pose = panel.querySelector("svg.host");
    var menu = panel.querySelector(".dh-menu"), target = script && script.getAttribute("data-dessie-menu");
    menu.href = target || url("games/" + (app ? "?app=1" : ""));
    menu.addEventListener("click", function () { queue = []; stop(); });
    voiceButton.addEventListener("click", function () { if (!speaker) { return; } var wasLocked = !unlocked; unlock(); setVoice(wasLocked && enabled ? true : !enabled); });
    panel.querySelector(".dh-rules").addEventListener("click", function () { unlock(); queue = []; stop(); timed = false; paint(); var group = lines[game]; if (group) { request(group.rules, { key: "manual-rules:" + Date.now() }); } });
    var slot = document.querySelector("[data-dessie-host-slot]");
    if (slot) { slot.appendChild(panel); } else { document.body.insertBefore(panel, document.body.firstChild); }
    if (window.Dessie2D) { window.Dessie2D.mount(figure, url("quizshow/host/")); }
    else {
      var sprites = document.createElement("script"); sprites.src = url("quizshow/dessie2d.js");
      sprites.onload = function () { if (window.Dessie2D) { window.Dessie2D.mount(figure, url("quizshow/host/")); } };
      document.head.appendChild(sprites);
    }
    paint(); drain();
  }
  if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", mount, { once: true }); } else { mount(); }
  function json(path) {
    return new Promise(function (resolve, reject) {
      var timeout = setTimeout(function () { reject(new Error("Host asset timed out")); }, 6000);
      fetch(url(path), { cache: "no-cache" }).then(function (response) { if (!response.ok) { throw new Error("Unavailable host asset"); } return response.json(); })
        .then(function (data) { clearTimeout(timeout); resolve(data); }, function (error) { clearTimeout(timeout); reject(error); });
    });
  }
  Promise.all([
    json("games/dessie/lines.json").then(function (data) { lines = data; }).catch(function () {}),
    json("quizshow/voice/manifest.json").then(function (data) { manifest = data; }).catch(function () {})
  ]).then(function () {
    ready = true;
    var pending = awaiting; awaiting = [];
    pending.forEach(event); drain();
  });
}());
