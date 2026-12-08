/* Public TV projection: never copy word cards, picks, logs, or describer-only data. */
(function (root, factory) {
  var project = factory();
  if (typeof module === "object" && module.exports) { module.exports = project; }
  else { (root.DessieAdapters = root.DessieAdapters || {}).thirty = project; }
}(typeof window !== "undefined" ? window : this, function () {
  function number(value, fallback) { return typeof value === "number" && isFinite(value) ? value : fallback; }
  function name(value, fallback) { return typeof value === "string" && value ? value.slice(0, 80) : fallback; }
  return function (state) {
    state = state || {};
    var g = state.g || {}, cfg = g.cfg || state.cfg || {}, teams = Array.isArray(g.teams) ? g.teams : (Array.isArray(cfg.teams) ? cfg.teams : []);
    var players = teams.slice(0, 6).map(function (team, index) { return { name: name(team.name, "Team " + (index + 1)), score: number(team.pos, 0) }; });
    var turn = number(g.turn, 0), current = players[turn], live = g.live, active = state.phase === "game";
    var phase = !active ? "lobby" : g.over ? "winner" : live ? (live.stage === "live" ? "turn" : "result") : "ready";
    var cue = phase === "result" ? "timeup" : phase;
    var seconds = number(live && live.time, number(cfg.time, 30));
    var goal = number(cfg.goal, 36), title = "Thirty Seconds Flat", summary;
    if (phase === "lobby") { summary = "Choose teams and decks on your devices. " + seconds + " second turns; first to " + goal + " spaces."; }
    else if (phase === "winner") { summary = "Game complete. Check the final team scores."; }
    else if (phase === "turn") { summary = (current ? current.name : "The active team") + " are playing. Keep giving clues on your devices."; }
    else if (phase === "result") { summary = "Time to check the score and confirm the move on the describer's device."; }
    else { summary = (current ? current.name : "The next team") + " are up next. " + seconds + " second turn."; }
    var turns = teams.map(function (team) { return number(team.turns, 0); }).join(".");
    var end = number(live && live.ends, 0);
    var view = { phase: phase, title: title, summary: summary, players: players, timed: phase === "turn", cue: cue,
      key: ["thirty", number(g.dessieStarted, 0), phase, turn, turns, live ? end : ""].join(":") };
    if (phase === "turn" && end > 0) { view.endsAt = end; view.durationSeconds = seconds; }
    return view;
  };
}));
