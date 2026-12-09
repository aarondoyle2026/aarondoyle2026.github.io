(function () {
  "use strict";
  var app = new URLSearchParams(location.search).get("app") === "1", mode = app ? "tv" : "device";
  var device = document.getElementById("mode-device"), tv = document.getElementById("mode-tv"), hint = document.getElementById("mode-hint");
  function choose(next) {
    mode = next;
    device.setAttribute("aria-pressed", String(mode === "device")); tv.setAttribute("aria-pressed", String(mode === "tv"));
    hint.textContent = mode === "tv" ? "Dessie and the scores on the big screen. Players use their own phones; connect a new room for each game." : "Play together on one device, or choose online play inside a game.";
    document.querySelectorAll("a[data-game]").forEach(function (link) { link.href = DessieGames.route(link.getAttribute("data-game"), mode, app); });
  }
  device.onclick = function () { choose("device"); }; tv.onclick = function () { choose("tv"); };
  if (app) { device.hidden = true; tv.setAttribute("data-remote-default", ""); document.getElementById("tv-help-link").href += "&app=1"; var preview = document.getElementById("host-preview-link"); if (preview) { preview.href += "?app=1"; } }
  choose(mode);
  if (window.DessieHost) { DessieHost.event({ game: "hub", type: "intro", key: "hub:welcome" }); }
}());
