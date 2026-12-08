/* Shared by the recording job and clip import: the exact spoken prompt determines its filename. */
var fs = require("fs"), vm = require("vm"), crypto = require("crypto"), path = require("path");
var EXTRA = [
  "I can't reach the internet buzzers. Check the connection and refresh the page.",
  "Welcome back! Phones should reconnect by themselves.",
  "We're back! Picking up where we left off.",
  "Double time! From now on the clocks run twice as fast!",
  "Can you hear me now? Grand.",
  "Join on the buzzer underneath first, then press Start the show on it.",
  "We need at least one player! Scan the code on your phone."
];
var TAGS = {
  open: "dramatically", lobby: "mischievously", joined: "warmly", ready: "excited", start: "excited",
  round: "dramatically", pick: "mischievously", picked: "curious", allRight: "excited", noneRight: "sarcastic",
  someRight: "excited", oneRight: "dramatically", fastest: "excited", wrong: "sarcastic", right: "mischievously",
  ages: "sarcastic", slow: "surprised", bombStart: "excited", bombPass: "excited", bombKeep: "mischievously",
  boom: "dramatically", steal: "mischievously", stole: "dramatically", board: "dramatically", boardLast: "sarcastic",
  boardTie: "mischievously", comeback: "excited", finalStart: "dramatically", out: "dramatically", win: "excited",
  outro: "mischievously", again: "excited"
};
function auto(t) {
  var s = t.replace(/^\{[nvc]\}, /, "").replace(/, \{[nv]\}([.!?])/g, "$1").trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}
function perform(s, group, t) {
  var tag = TAGS[group] || "warmly";
  if (group.indexOf("party:") === 0) {
    var type = group.split(":")[2];
    tag = { intro: "dramatically", rules: "warmly", ready: "excited", turn: "mischievously", timeup: "dramatically", result: "mischievously", winner: "excited", lobby: "warmly" }[type] || "warmly";
  }
  if (group === "other") {
    if (t === EXTRA[0]) { tag = "serious"; }
    if (t === EXTRA[3]) { tag = "dramatically"; }
    if (t === EXTRA[4]) { tag = "mischievously"; }
  }
  // Match the opening performance from the selected audition, including its change of tone.
  if (s.indexOf("Hello, hello, HELLO and welcome to Hit the Buzzer!") === 0) {
    s = s.replace(" I'm your host", " [mischievously] I'm your host");
  }
  return "[" + tag + "] " + s;
}
function load(options) {
  options = options || {};
  var dir = options.dir || __dirname, env = options.env || process.env;
  var configPath = path.join(dir, "config.json"), config = fs.existsSync(configPath) ? JSON.parse(fs.readFileSync(configPath, "utf8")) : {};
  var voice = env.ELEVENLABS_VOICE_ID || config.voice, model = env.ELEVENLABS_MODEL || config.model || "eleven_multilingual_v2";
  var outputFormat = config.output_format || "mp3_44100_64", tags = /^eleven_v[34]$/.test(model);
  var ctx = {}; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(dir, "../lines.js"), "utf8") + ";this.L = LINES;", ctx);
  var spoken = JSON.parse(fs.readFileSync(path.join(dir, "spoken.json"), "utf8")), entries = [], seen = {};
  function walk(o, group) {
    if (typeof o === "string") {
      if (!seen[o]) { entries.push({ t: o, group: group }); seen[o] = true; }
    } else if (Array.isArray(o)) { o.forEach(function (x) { walk(x, group); }); }
    else { Object.keys(o).forEach(function (k) { walk(o[k], group || k); }); }
  }
  walk(ctx.L); EXTRA.forEach(function (t) { walk(t, "other"); });
  var partyPath = path.join(dir, "../../games/dessie/lines.json");
  if (options.includeParty !== false && fs.existsSync(partyPath)) {
    var party = JSON.parse(fs.readFileSync(partyPath, "utf8"));
    Object.keys(party).forEach(function (game) {
      Object.keys(party[game]).forEach(function (type) { walk(party[game][type], "party:" + game + ":" + type); });
    });
  }
  var items = entries.map(function (x) {
    var s = (spoken[x.t] || auto(x.t)).replace(/\bye\b/g, "yeh");
    if (/\{/.test(s)) { throw new Error("Add a name-free spoken version in voice/spoken.json for: " + x.t); }
    var say = tags ? perform(s, x.group, x.t) : s;
    return { t: x.t, spoken: s, say: say, group: x.group, file: crypto.createHash("sha1").update(voice + "|" + model + "|" + say).digest("hex").slice(0, 16) + ".mp3" };
  });
  return { voice: voice, model: model, outputFormat: outputFormat, items: items };
}
module.exports = { load: load };
