(function (factory) {
  var project = factory();
  if (typeof module === "object" && module.exports) { module.exports = project; }
  if (typeof window !== "undefined") { window.DessieAdapters = window.DessieAdapters || {}; window.DessieAdapters.quiz = project; }
})(function () {
  function object(value) { return value && typeof value === "object" ? value : {}; }
  function text(value) { return typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 80) : ""; }
  function number(value) { return typeof value === "number" && isFinite(value) ? value : null; }
  function count(value) { return Math.max(0, Math.floor(number(value) || 0)); }
  function rows(teams, mode) {
    return (Array.isArray(teams) ? teams : []).filter(function (team) { return text(object(team).name); }).map(function (team) {
      var score = mode === "wheel" ? (Array.isArray(team.wedges) ? team.wedges.length : null) : mode === "board" ? number(team.pos) : number(team.score);
      return { name: text(team.name), score: score };
    });
  }
  return function (state) {
    var room = object(state), game = object(room.g || room), config = object(room.cfg);
    var allowed = ["lobby", "spin", "question", "result", "roundEnd", "pubq", "pubBreak", "mark", "over"];
    var phase = room.phase === "lobby" || !state ? "lobby" : allowed.indexOf(game.phase) >= 0 ? game.phase : "lobby";
    var modes = ["wheel", "board", "score", "pub"], mode = modes.indexOf(game.game) >= 0 ? game.game : modes.indexOf(config.game) >= 0 ? config.game : "wheel";
    var teams = Array.isArray(game.teams) ? game.teams : config.teams, players = rows(teams, mode);
    var turn = count(game.turn), current = object(Array.isArray(teams) ? teams[turn] : null), name = text(current.name);
    var summary, cue = "ready", timed = phase === "question" && (number(game.timer) || 0) > 0;
    var metric = mode === "wheel" ? "Slices won are shown below." : mode === "board" ? "Board squares are shown below." : "Team points are shown below.";
    if (phase === "lobby") { summary = "Choose teams and quiz settings on your devices."; cue = "lobby"; }
    else if (phase === "spin") { summary = (name ? name + " is up next. " : "The next team is up. ") + "Spin and choose the next question on your device. " + metric; cue = "turn"; }
    else if (phase === "question" || phase === "pubq") { summary = (phase === "question" && name ? name + " is answering. " : "A question is in progress. ") + "Use your device for the question and answers. " + metric; cue = "turn"; }
    else if (phase === "mark") { summary = "The host is marking the answer sheets. " + metric; }
    else if (phase === "over") { summary = "The quiz has ended. Final standings are ready. " + metric; cue = game.ended && game.winner == null && !game.tie ? "result" : "winner"; }
    else { summary = "Check the round result on your devices. " + metric; cue = phase === "result" && object(game.cur).timeout === true ? "timeup" : "result"; }
    var question = mode === "pub" ? count(game.qi) : count(current.asked);
    var view = {
      phase: phase, title: "The Big Night Quiz", summary: summary, players: players, timed: timed, cue: cue,
      key: ["quiz", count(game.dessieStarted), phase, mode, count(game.roundNo), turn, question, phase === "lobby" ? players.length : ""].join(":")
    };
    if (timed && number(object(game.cur).ends) > 0) { view.endsAt = game.cur.ends; view.durationSeconds = game.timer; }
    return view;
  };
});
