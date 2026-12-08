(function (factory) {
  var project = factory();
  if (typeof module === "object" && module.exports) { module.exports = project; }
  if (typeof window !== "undefined") { window.DessieAdapters = window.DessieAdapters || {}; window.DessieAdapters.harbour = project; }
})(function () {
  function object(value) { return value && typeof value === "object" ? value : {}; }
  function text(value) { return typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 80) : ""; }
  function number(value) { return typeof value === "number" && isFinite(value) ? value : null; }
  function count(value) { return Math.max(0, Math.floor(number(value) || 0)); }
  return function (state) {
    var game = object(state), allowed = ["lobby", "roll", "buy", "debt", "end"];
    var phase = game.over === true ? "over" : allowed.indexOf(game.phase) >= 0 ? game.phase : "lobby";
    var all = Array.isArray(game.players) ? game.players : [], turn = count(game.turn), name = text(object(all[turn]).name);
    var players = all.filter(function (player) { return text(object(player).name); }).map(function (player) { return { name: text(player.name), score: number(player.cash) }; });
    var summary, cue;
    if (phase === "lobby") { summary = "Join the room and choose the game settings on your devices."; cue = "lobby"; }
    else if (phase === "over") { summary = "The game has ended. Cash is shown below; view full property totals on your devices."; cue = "winner"; }
    else {
      var action = phase === "buy" ? "is deciding whether to buy" : phase === "debt" ? "is managing a debt" : phase === "end" ? "has finished this move" : "is ready to roll";
      summary = (name || "The current player") + " " + action + ". Cash is shown below.";
      cue = phase === "end" ? "result" : "turn";
    }
    return {
      phase: phase, title: "Harbour Barons", summary: summary, players: players, timed: false, cue: cue,
      key: ["harbour", count(game.dessieStarted), phase, turn, count(game.rollSeq), phase === "lobby" ? players.length : ""].join(":")
    };
  };
});
