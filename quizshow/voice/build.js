/* Records Dessie's lines with ElevenLabs. Run by the "Build Dessie voice" GitHub job.
   Needs ELEVENLABS_API_KEY (secret) and ELEVENLABS_VOICE_ID (variable). Only new or changed lines are recorded. */
var fs = require("fs"), vm = require("vm"), crypto = require("crypto"), path = require("path");
var DIR = __dirname, ROOT = path.join(DIR, "..");
var KEY = process.env.ELEVENLABS_API_KEY, VOICE = process.env.ELEVENLABS_VOICE_ID, MODEL = process.env.ELEVENLABS_MODEL || "eleven_multilingual_v2";
var DRY = process.argv.indexOf("--dry") >= 0;
/* lines Dessie says that live in tv.js rather than lines.js */
var EXTRA = [
  "I can't reach the internet buzzers. Check the connection and refresh the page.",
  "Welcome back! Phones should reconnect by themselves.",
  "We're back! Picking up where we left off.",
  "Double time! From now on the clocks run twice as fast!",
  "Can you hear me now? Grand.",
  "Join on the buzzer underneath first, then press Start the show on it.",
  "We need at least one player! Scan the code on your phone."
];
var ctx = {}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(ROOT, "lines.js"), "utf8") + ";this.L = LINES;", ctx);
var all = [];
(function walk(o) { if (typeof o === "string") { all.push(o); } else if (Array.isArray(o)) { o.forEach(walk); } else { Object.keys(o).forEach(function (k) { walk(o[k]); }); } })(ctx.L);
all = all.concat(EXTRA).filter(function (t, i, a) { return a.indexOf(t) === i; });
var SPOKEN = JSON.parse(fs.readFileSync(path.join(DIR, "spoken.json"), "utf8"));
function auto(t) { var s = t.replace(/^\{[nvc]\}, /, "").replace(/, \{[nv]\}([.!?])/g, "$1"); s = s.trim(); return s.charAt(0).toUpperCase() + s.slice(1); }
var items = all.map(function (t) { var s = SPOKEN[t] || auto(t); return { t: t, say: s.replace(/\bye\b/g, "yeh") }; });
var bad = items.filter(function (x) { return /\{/.test(x.say); });
if (bad.length) { console.log("These lines need a spoken version in voice/spoken.json:"); bad.forEach(function (x) { console.log("  " + x.t); }); process.exit(1); }
var chars = items.reduce(function (a, x) { return a + x.say.length; }, 0);
console.log(items.length + " lines, " + chars + " characters in total");
if (DRY) { items.forEach(function (x) { console.log("- " + x.say); }); process.exit(0); }
if (!KEY || !VOICE) { console.log("No ELEVENLABS_API_KEY / ELEVENLABS_VOICE_ID set yet, so nothing to record."); process.exit(0); }
function fileFor(x) { return crypto.createHash("sha1").update(VOICE + "|" + MODEL + "|" + x.say).digest("hex").slice(0, 16) + ".mp3"; }
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
(async function () {
  var todo = items.filter(function (x) { return !fs.existsSync(path.join(DIR, fileFor(x))); }), used = 0, n = 0;
  console.log(todo.length + " new lines to record (" + todo.reduce(function (a, x) { return a + x.say.length; }, 0) + " characters)");
  for (var i = 0; i < todo.length; i++) {
    var x = todo[i], ok = false;
    for (var tryN = 0; tryN < 3 && !ok; tryN++) {
      var res = await fetch("https://api.elevenlabs.io/v1/text-to-speech/" + VOICE + "?output_format=mp3_44100_64", {
        method: "POST", headers: { "xi-api-key": KEY, "Content-Type": "application/json", "Accept": "audio/mpeg" },
        body: JSON.stringify({ text: x.say, model_id: MODEL, voice_settings: { stability: 0.4, similarity_boost: 0.8, style: 0.35, use_speaker_boost: true, speed: 1.05 } })
      });
      if (res.ok) { fs.writeFileSync(path.join(DIR, fileFor(x)), Buffer.from(await res.arrayBuffer())); ok = true; n++; used += x.say.length; }
      else {
        var body = await res.text(); console.log("ElevenLabs said " + res.status + " for: " + x.say + "\n  " + body.slice(0, 300));
        if (res.status === 401 || res.status === 402 || /quota|credits/i.test(body)) { tryN = 9; break; }
        await sleep(2000 * (tryN + 1));
      }
    }
    if (!ok && i < todo.length) { if (/quota|credits/i.test("" + body)) { console.log("Out of credits; stopping. The lines recorded so far are kept."); break; } }
    await sleep(350);
  }
  var clips = {}, keep = {};
  items.forEach(function (x) { var f = fileFor(x); if (fs.existsSync(path.join(DIR, f))) { clips[x.t] = f; keep[f] = 1; } });
  fs.readdirSync(DIR).forEach(function (f) { if (/\.mp3$/.test(f) && !keep[f]) { fs.unlinkSync(path.join(DIR, f)); } });
  fs.writeFileSync(path.join(DIR, "manifest.json"), JSON.stringify({ voice: VOICE, model: MODEL, clips: clips }, null, 1));
  console.log("Recorded " + n + " lines (" + used + " characters). " + Object.keys(clips).length + " of " + items.length + " lines now have Dessie's voice.");
})();
