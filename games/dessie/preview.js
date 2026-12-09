(function () {
  "use strict";
  var sequence = 0;
  if (new URLSearchParams(location.search).get("app") === "1" || window.AndroidTTS) {
    document.querySelectorAll('a[href="../"]').forEach(function (link) { link.href = "../?app=1"; });
  }
  if (window.DessieHost) { DessieHost.event({ game: "hub", type: "intro", key: "meet:hello" }); }
  document.querySelectorAll("button[data-cue]").forEach(function (button) {
    button.addEventListener("click", function () {
      if (!window.DessieHost) { return; }
      DessieHost.stop();
      DessieHost.event({ game: "hub", type: button.getAttribute("data-cue"), key: "meet:" + (++sequence), timed: false, speaker: true });
    });
  });
}());
