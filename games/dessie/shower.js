(function (factory) {
  var project = factory();
  if (typeof module === "object" && module.exports) { module.exports = project; }
  if (typeof window !== "undefined") { window.DessieAdapters = window.DessieAdapters || {}; window.DessieAdapters.shower = project; }
})(function () {
  function object(value) { return value && typeof value === "object" ? value : {}; }
  function text(value) { return typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 80) : ""; }
  function number(value) { return typeof value === "number" && isFinite(value) ? value : null; }
  function count(value) { return Math.max(0, Math.floor(number(value) || 0)); }
  return function (state) {
    var game = object(state), allowed = ["lobby", "intro", "pass", "hand", "toczar", "choose", "judge", "result", "over"];
    var phase = allowed.indexOf(game.phase) >= 0 ? game.phase : "lobby";
    var all = Array.isArray(game.players) ? game.players : [], reader = count(game.czar), name = text(object(all[reader]).name);
    var players = all.filter(function (player) { return text(object(player).name); }).map(function (player) { return { name: text(player.name), score: number(player.score) }; });
    var summary, cue = "ready";
    if (phase === "lobby") { summary = "Join the room and choose the game settings on your devices."; cue = "lobby"; }
    else if (phase === "judge") { summary = (name ? name + " is the reader. " : "The reader is choosing. ") + "The human reader judges the funniest submission on their device."; cue = "timeup"; }
    else if (phase === "result") { summary = "The human reader has chosen a round winner. Scores are shown below."; cue = "result"; }
    else if (phase === "over") { summary = "The game has ended. Final scores are shown below."; cue = "winner"; }
    else if (phase === "toczar") { summary = "Pass the device to the reader. Keep submissions anonymous until judging."; }
    else { summary = (name ? name + " is the reader this round. " : "A round is ready. ") + "Read the prompt and choose cards privately on your devices."; if (phase === "intro" || phase === "choose") { cue = "turn"; } }
    return {
      phase: phase, title: "Shower of Cards", summary: summary, players: players, timed: false, cue: cue,
      key: ["shower", count(game.dessieStarted), phase, count(game.round), reader, phase === "lobby" ? players.length : ""].join(":")
    };
  };
});
