/* D-pad controls for the shared menu and TV companion. No game state is changed here. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) { module.exports = api; }
  if (root && root.document) { api.install(root); }
})(typeof window !== "undefined" ? window : null, function () {
  "use strict";
  function isEditable(el) {
    if (!el) { return false; }
    if (el.isContentEditable) { return true; }
    var tag = String(el.tagName || "").toLowerCase();
    if (tag === "textarea" || tag === "select") { return true; }
    return tag === "input" && !/^(button|submit|reset|checkbox|radio|range|hidden)$/i.test(el.type || "text");
  }
  function chooseNext(current, candidates, key) {
    if (!candidates.length) { return null; }
    if (!current || candidates.indexOf(current) < 0) { return candidates[0]; }
    var origin = current.getBoundingClientRect(), horizontal = key === "ArrowLeft" || key === "ArrowRight";
    var sign = key === "ArrowLeft" || key === "ArrowUp" ? -1 : 1;
    var ox = origin.left + origin.width / 2, oy = origin.top + origin.height / 2, best = null, bestScore = Infinity;
    candidates.forEach(function (item) {
      if (item === current) { return; }
      var r = item.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      var primary = (horizontal ? x - ox : y - oy) * sign;
      if (primary <= 1) { return; }
      var cross = Math.abs(horizontal ? y - oy : x - ox);
      var beam = horizontal ? r.top < origin.bottom && r.bottom > origin.top : r.left < origin.right && r.right > origin.left;
      var score = primary + cross * (beam ? 0.35 : 2) + (beam ? 0 : 10000);
      if (score < bestScore) { bestScore = score; best = item; }
    });
    return best || current;
  }
  function install(win) {
    if (win.DessieRemote) { return win.DessieRemote; }
    var doc = win.document, script = doc.currentScript, scheduled = false;
    var defaultMenu = script && script.src ? new win.URL("../", script.src).href : new win.URL("./", win.location.href).href;
    function view() { return doc.body && doc.body.getAttribute("data-dessie-view") || ""; }
    function isTV() { return /[?&]app=1/.test(win.location.search) || !!win.AndroidTTS; }
    function visible(el) {
      if (el.disabled || el.getAttribute("aria-disabled") === "true" || el.getAttribute("aria-hidden") === "true" || el.tabIndex < 0) { return false; }
      if (el.tagName === "INPUT" && el.readOnly && !el.hasAttribute("data-remote")) { return false; }
      var r = el.getBoundingClientRect(), s = win.getComputedStyle(el);
      if (!r.width || !r.height || s.display === "none" || s.visibility === "hidden") { return false; }
      var p = el;
      while (p && p !== doc.body) { if (p.hidden || p.getAttribute("aria-hidden") === "true") { return false; } p = p.parentElement; }
      if (view() === "buzzer") {
        var start = doc.getElementById("start");
        if (start && !start.classList.contains("hidden") && !start.contains(el)) { return false; }
      }
      return true;
    }
    function items() { return Array.prototype.slice.call(doc.querySelectorAll("button,a[href],input,select,textarea,[tabindex],[data-remote]")).filter(visible); }
    function focus(el) {
      if (!el) { return; }
      Array.prototype.forEach.call(doc.querySelectorAll(".dessie-remote-focus"), function (old) { old.classList.remove("dessie-remote-focus"); });
      el.classList.add("dessie-remote-focus"); el.focus();
      if (el.scrollIntoView) { el.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "auto" }); }
    }
    function initial() {
      if (!isTV() || isEditable(doc.activeElement)) { return; }
      // The quiz already treats OK as its main game action. Only move to its
      // toolbar after the viewer deliberately navigates with the D-pad.
      if (view() === "buzzer") { return; }
      var list = items();
      if (list.indexOf(doc.activeElement) < 0) { focus(list.filter(function (el) { return el.hasAttribute("data-remote-default"); })[0] || list[0]); }
    }
    function menuURL() {
      var attr = doc.body && doc.body.getAttribute("data-dessie-menu"), url = new win.URL(attr || defaultMenu, win.location.href);
      if (isTV()) { url.searchParams.set("app", "1"); }
      return url.href;
    }
    function back() {
      if (view() === "menu") { return false; }
      if (win.DessieHost && win.DessieHost.stop) { win.DessieHost.stop(); }
      try { if (win.speechSynthesis) { win.speechSynthesis.cancel(); } if (win.AndroidTTS) { win.AndroidTTS.stop(); } } catch (e) {}
      win.location.href = menuURL(); return true;
    }
    function keydown(e) {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || isEditable(doc.activeElement)) { return; }
      var key = e.key || "", list = items(), active = list.indexOf(doc.activeElement) >= 0 ? doc.activeElement : null;
      var buzzer = view() === "buzzer" && win.QSTV;
      if (/^Arrow(Up|Down|Left|Right)$/.test(key)) {
        // The quiz's left/right controls still choose game length when no control is focused.
        if (buzzer && !active && (key === "ArrowLeft" || key === "ArrowRight")) { return; }
        var next = chooseNext(active, list, key); if (!next) { return; }
        e.preventDefault(); e.stopImmediatePropagation(); focus(next);
      } else if (key === "Enter" || key === " ") {
        // Let Hit the Buzzer's own primary action handle Enter away from a focused button.
        if (buzzer && !active) { return; }
        if (!active) { active = list[0]; focus(active); }
        if (active) { e.preventDefault(); e.stopImmediatePropagation(); active.click(); }
      } else if (key === "Escape" && view() !== "menu") { e.preventDefault(); e.stopImmediatePropagation(); back(); }
    }
    doc.addEventListener("keydown", keydown, true);
    function ready() {
      var style = doc.createElement("style"); style.id = "dessie-remote-style";
      style.textContent = ".dessie-remote-focus{outline:4px solid #ffd23f!important;outline-offset:5px!important}.dessie-remote-focus:focus{box-shadow:0 0 0 8px rgba(35,49,95,.65)!important}";
      doc.head.appendChild(style); initial();
      if (win.MutationObserver && doc.body) { new win.MutationObserver(function () { if (!scheduled) { scheduled = true; win.setTimeout(function () { scheduled = false; initial(); }, 0); } }).observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "disabled", "aria-hidden"] }); }
    }
    if (doc.readyState === "loading") { doc.addEventListener("DOMContentLoaded", ready, { once: true }); } else { ready(); }
    var api = { back: back, refresh: initial, focus: focus, menuURL: menuURL };
    win.DessieRemote = api; return api;
  }
  return { chooseNext: chooseNext, isEditable: isEditable, install: install };
});
