/* Hit the Buzzer! shared code: characters, host, colours, realtime. ES5 only. */
var QS = (function () {
  var D = "#1d1a2b";
  var PCOL = ["#2f80ed", "#ff8a1f", "#27ae60", "#f2c230", "#e63974", "#9b51e0", "#18c6c6", "#ef4040"];
  var PNAME = ["Blue", "Orange", "Green", "Yellow", "Pink", "Purple", "Teal", "Red"];
  var ACOL = ["#2f80ed", "#ff8a1f", "#27ae60", "#f2c230"];
  var ANAME = ["Blue", "Orange", "Green", "Yellow"];

  var CAP = "M23 46 C22 26 36 17 50 17 C64 17 78 26 77 46 C70 34 60 30 50 30 C40 30 30 34 23 46Z";
  function ears(skin) { return '<circle cx="23" cy="51" r="6" fill="' + skin + '" stroke="' + D + '" stroke-width="2"/><circle cx="77" cy="51" r="6" fill="' + skin + '" stroke="' + D + '" stroke-width="2"/>'; }
  var STACHE = '<path d="M35 61 C41 54 47 55 50 58 C53 55 59 54 65 61 C59 63 53 62 50 60 C47 62 41 63 35 61Z" fill="#3b2416"/>';

  var CH = [
    { id: "granny", name: "Granny Gráinne", skin: "#f5d0b5", sound: "honk",
      back: '<circle cx="50" cy="13" r="10" fill="#cfd3da" stroke="' + D + '" stroke-width="2"/>',
      front: '<path d="' + CAP + '" fill="#cfd3da" stroke="' + D + '" stroke-width="2"/><circle cx="40" cy="46" r="9" fill="none" stroke="#6b4f9e" stroke-width="2.5"/><circle cx="60" cy="46" r="9" fill="none" stroke="#6b4f9e" stroke-width="2.5"/><path d="M49 46h2" stroke="#6b4f9e" stroke-width="2.5"/><circle cx="23" cy="60" r="2.6" fill="#fff"/><circle cx="77" cy="60" r="2.6" fill="#fff"/>' },
    { id: "disco", name: "Disco Dave", skin: "#8d5524", sound: "disco",
      back: '<circle cx="50" cy="38" r="37" fill="#2b1a10"/>',
      front: '<rect x="29" y="39" width="18" height="12" rx="5" fill="#111"/><rect x="53" y="39" width="18" height="12" rx="5" fill="#111"/><path d="M47 44h6" stroke="#111" stroke-width="3"/><path d="M33 42l5 0" stroke="#fff" stroke-opacity=".6" stroke-width="2"/><path d="M57 42l5 0" stroke="#fff" stroke-opacity=".6" stroke-width="2"/>' },
    { id: "robot", name: "Robo-Rory", skin: "#c5d0da", sound: "laser", noEars: 1,
      back: '<rect x="15" y="42" width="8" height="16" rx="2" fill="#8a97a6" stroke="' + D + '" stroke-width="2"/><rect x="77" y="42" width="8" height="16" rx="2" fill="#8a97a6" stroke="' + D + '" stroke-width="2"/>',
      front: '<path d="M50 20V8" stroke="' + D + '" stroke-width="2.5"/><circle cx="50" cy="7" r="4.5" fill="#ff4b4b" class="blinky"/><circle cx="30" cy="30" r="2" fill="#8a97a6"/><circle cx="70" cy="30" r="2" fill="#8a97a6"/>' },
    { id: "alien", name: "Zorp", skin: "#8fe388", sound: "warble",
      front: '<path d="M40 23 L31 6" stroke="' + D + '" stroke-width="2.5"/><path d="M60 23 L69 6" stroke="' + D + '" stroke-width="2.5"/><circle cx="31" cy="6" r="4.5" fill="#ff6bd6"/><circle cx="69" cy="6" r="4.5" fill="#ff6bd6"/>' },
    { id: "pirate", name: "Captain Kev", skin: "#e8b48a", sound: "arr",
      mid: '<path d="M27 58 C29 86 71 86 73 58 C66 72 34 72 27 58Z" fill="#1d1a2b"/>',
      front: '<path d="M22 42 C23 21 38 17 50 17 C62 17 77 21 78 42 C66 34 34 34 22 42Z" fill="#d62828" stroke="' + D + '" stroke-width="2"/><circle cx="40" cy="27" r="2" fill="#fff"/><circle cx="56" cy="24" r="2" fill="#fff"/><circle cx="66" cy="31" r="2" fill="#fff"/><path d="M77 34 L88 30 L84 40Z" fill="#d62828" stroke="' + D + '" stroke-width="2"/><path d="M28 32 L77 54" stroke="#111" stroke-width="2"/><ellipse cx="60" cy="46" rx="8.5" ry="8" fill="#111"/>' },
    { id: "punk", name: "Punk Nuala", skin: "#f1c27d", sound: "guitar",
      front: '<path d="M40 28 L42 2 L46 22 L50 -1 L54 22 L58 3 L60 28 C54 24 46 24 40 28Z" fill="#ff4fa3" stroke="' + D + '" stroke-width="2"/><circle cx="77" cy="58" r="3" fill="none" stroke="#c0c0c0" stroke-width="2"/><circle cx="23" cy="58" r="3" fill="none" stroke="#c0c0c0" stroke-width="2"/>' },
    { id: "cowboy", name: "Howdy Hugh", skin: "#e0a370", sound: "yeehaw",
      mid: STACHE,
      front: '<ellipse cx="50" cy="27" rx="40" ry="7" fill="#8b5a2b" stroke="' + D + '" stroke-width="2"/><path d="M31 27 C31 8 40 5 50 10 C60 5 69 8 69 27Z" fill="#a0632e" stroke="' + D + '" stroke-width="2"/><path d="M31 22 H69" stroke="#3b2416" stroke-width="4"/>' },
    { id: "chef", name: "Chef Paddy", skin: "#f6c9a8", sound: "boing",
      mid: '<path d="M33 60 C38 53 46 55 50 58 C54 55 62 53 67 60 C70 57 72 55 71 52 M33 60 C30 57 28 55 29 52" fill="#111" stroke="#111" stroke-width="2.5"/>',
      front: '<rect x="30" y="16" width="40" height="11" rx="2" fill="#fff" stroke="' + D + '" stroke-width="2"/><circle cx="38" cy="10" r="10" fill="#fff" stroke="' + D + '" stroke-width="2"/><circle cx="62" cy="10" r="10" fill="#fff" stroke="' + D + '" stroke-width="2"/><circle cx="50" cy="6" r="12" fill="#fff" stroke="' + D + '" stroke-width="2"/><rect x="31" y="15" width="38" height="5" fill="#fff"/>' },
    { id: "vampire", name: "Count Declan", skin: "#e9e4f2", sound: "organ",
      front: '<path d="M22 44 C21 21 36 15 50 15 C64 15 79 21 78 44 C71 30 60 25 50 35 C40 25 29 30 22 44Z" fill="#111" stroke="' + D + '" stroke-width="2"/><path class="fang" d="M44 62 L46 69 L48 62Z M52 62 L54 69 L56 62Z" fill="#fff" stroke="' + D + '" stroke-width="1"/><path d="M26 92 L14 78 L38 86Z M74 92 L86 78 L62 86Z" fill="#7a0018" stroke="' + D + '" stroke-width="2"/>' },
    { id: "astro", name: "Spaceman Seán", skin: "#f0c7a0", sound: "laser", noEars: 1,
      back: '<circle cx="50" cy="47" r="38" fill="#e8eef5" stroke="' + D + '" stroke-width="2.5"/>',
      front: '<circle cx="50" cy="47" r="32" fill="#9fd3ff" fill-opacity=".22" stroke="#9aa9bb" stroke-width="4"/><path d="M30 34 C34 26 40 22 46 21" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" opacity=".8"/><path d="M78 30 L88 22" stroke="' + D + '" stroke-width="2.5"/><circle cx="89" cy="21" r="3.5" fill="#ffd23f"/>' },
    { id: "striker", name: "Striker Saoirse", skin: "#c68642", sound: "whistle",
      back: '<ellipse cx="80" cy="32" rx="9" ry="16" transform="rotate(30 80 32)" fill="#2b1a10"/>',
      front: '<path d="' + CAP + '" fill="#2b1a10"/><rect x="24" y="28" width="52" height="7" rx="3" fill="#fff" stroke="' + D + '" stroke-width="1.5"/><path d="M30 31.5h40" stroke="#27ae60" stroke-width="2"/>' },
    { id: "farmer", name: "Farmer Mick", skin: "#f4a582", sound: "moo",
      front: '<path d="M22 36 C24 14 76 14 78 34 C70 28 30 28 22 36Z" fill="#6b705c" stroke="' + D + '" stroke-width="2"/><path d="M20 36 C40 42 68 42 86 32 C70 26 36 28 20 36Z" fill="#555a48" stroke="' + D + '" stroke-width="2"/><path d="M58 66 L78 58" stroke="#e9c46a" stroke-width="2.5" stroke-linecap="round"/>' },
    { id: "viking", name: "Ivar the Loud", skin: "#f2c4a0", sound: "horn",
      mid: '<path d="M25 56 C25 94 75 94 75 56 C66 70 34 70 25 56Z" fill="#d2691e" stroke="' + D + '" stroke-width="2"/><path d="M42 80 L42 92 M58 80 L58 92" stroke="#a0471b" stroke-width="3"/>',
      front: '<path d="M22 38 C22 14 78 14 78 38Z" fill="#9aa5b1" stroke="' + D + '" stroke-width="2"/><path d="M22 37 H78" stroke="#6c7683" stroke-width="4"/><path d="M50 16 V37" stroke="#6c7683" stroke-width="3"/><path d="M25 30 C10 26 5 12 9 3 C13 15 20 19 30 23Z" fill="#f1e3c6" stroke="' + D + '" stroke-width="2"/><path d="M75 30 C90 26 95 12 91 3 C87 15 80 19 70 23Z" fill="#f1e3c6" stroke="' + D + '" stroke-width="2"/>' },
    { id: "ghost", name: "Boo-ey Louie", skin: "#f5f7ff", sound: "wooo", noEars: 1, dark: 1,
      back: '<path d="M23 50 C20 70 26 84 22 92 C30 88 34 94 40 88 C46 94 52 88 58 94 C64 88 70 94 78 90 C74 82 80 70 77 50Z" fill="#f5f7ff" stroke="' + D + '" stroke-width="2"/>' },
    { id: "monkey", name: "Cheeky Charlie", skin: "#9c6b3e", sound: "ooh", noEars: 1,
      back: '<circle cx="20" cy="50" r="11" fill="#9c6b3e" stroke="' + D + '" stroke-width="2"/><circle cx="20" cy="50" r="6" fill="#e0b48a"/><circle cx="80" cy="50" r="11" fill="#9c6b3e" stroke="' + D + '" stroke-width="2"/><circle cx="80" cy="50" r="6" fill="#e0b48a"/>',
      mid: '<path d="M30 44 C30 34 46 34 50 40 C54 34 70 34 70 44 C70 52 62 54 50 52 C38 54 30 52 30 44Z" fill="#e0b48a"/><ellipse cx="50" cy="63" rx="17" ry="12" fill="#e0b48a"/>' },
    { id: "diva", name: "Diva Deirdre", skin: "#f7d3c0", sound: "sparkle", mouth: "#c9184a",
      back: '<path d="M14 70 C4 40 20 8 50 8 C80 8 96 40 86 70 C80 60 78 50 76 44 L24 44 C22 50 20 60 14 70Z" fill="#f6d365" stroke="' + D + '" stroke-width="2"/>',
      front: '<path d="' + CAP + '" fill="#f6d365"/><path d="M34 22 L38 12 L44 19 L50 8 L56 19 L62 12 L66 22Z" fill="#ffd700" stroke="' + D + '" stroke-width="1.5"/><circle cx="50" cy="13" r="2.4" fill="#e63974"/><circle cx="23" cy="60" r="3" fill="#e63974"/><circle cx="77" cy="60" r="3" fill="#e63974"/>' }
  ];
  var BYID = {};
  for (var i = 0; i < CH.length; i++) { BYID[CH[i].id] = CH[i]; }

  function charSVG(id, col, extraClass) {
    var c = BYID[id] || CH[0], s = c.skin, eyeW = c.dark ? "#1d1a2b" : "#fff", pup = c.dark ? "#fff" : D, mouth = c.mouth || "#5a1e1e";
    var delay = (Math.random() * 4).toFixed(2);
    var h = '<svg class="ch ' + (extraClass || "") + '" viewBox="0 -8 100 118" style="--pc:' + (col || "#2f80ed") + '"><g class="bob">';
    h += '<path d="M12 110 C12 90 28 82 50 82 C72 82 88 90 88 110Z" fill="var(--pc)" stroke="' + D + '" stroke-width="2"/>';
    h += '<path d="M40 84 L50 96 L60 84" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="3"/>';
    h += '<rect x="43" y="70" width="14" height="14" fill="' + s + '" stroke="' + D + '" stroke-width="2"/>';
    h += c.back || "";
    if (!c.noEars) { h += ears(s); }
    h += '<ellipse cx="50" cy="48" rx="27" ry="28" fill="' + s + '" stroke="' + D + '" stroke-width="2.5"/>';
    h += '<circle cx="34" cy="58" r="5" fill="#ff7a8a" opacity=".35"/><circle cx="66" cy="58" r="5" fill="#ff7a8a" opacity=".35"/>';
    h += c.mid || "";
    h += '<g class="eyes" style="animation-delay:' + delay + 's"><ellipse cx="40" cy="46" rx="6" ry="7" fill="' + eyeW + '" stroke="' + D + '" stroke-width="1.5"/><ellipse cx="60" cy="46" rx="6" ry="7" fill="' + eyeW + '" stroke="' + D + '" stroke-width="1.5"/>';
    h += '<g class="pup"><circle cx="41" cy="47" r="3.2" fill="' + pup + '"/><circle cx="61" cy="47" r="3.2" fill="' + pup + '"/><circle cx="42" cy="45.5" r="1" fill="#fff"/><circle cx="62" cy="45.5" r="1" fill="#fff"/></g></g>';
    h += '<g class="brows"><path class="bl" d="M33 36 Q40 31 46 35" stroke="' + D + '" stroke-width="3" fill="none" stroke-linecap="round"/><path class="br" d="M54 35 Q60 31 67 36" stroke="' + D + '" stroke-width="3" fill="none" stroke-linecap="round"/></g>';
    h += '<path class="ms" d="M39 61 Q50 74 61 61 Q50 67 39 61Z" fill="' + mouth + '" stroke="' + D + '" stroke-width="2" stroke-linejoin="round"/>';
    h += '<ellipse class="mo" cx="50" cy="65" rx="5.5" ry="7" fill="' + mouth + '" stroke="' + D + '" stroke-width="2"/>';
    h += '<path class="md" d="M41 69 Q50 60 59 69" stroke="' + D + '" stroke-width="3" fill="none" stroke-linecap="round"/>';
    h += c.front || "";
    h += '</g></svg>';
    return h;
  }

  var CSS = [
    ".ch{display:block;width:100%;height:auto;overflow:visible}",
    ".ch .mo,.ch .md{display:none}.ch.buzz .ms,.ch.sad .ms,.ch.out .ms{display:none}.ch.buzz .mo{display:inline}.ch.sad .md,.ch.out .md{display:inline}",
    ".ch .eyes{transform-box:fill-box;transform-origin:center;animation:qsBlink 5s infinite}",
    "@keyframes qsBlink{0%,94%,100%{transform:scaleY(1)}97%{transform:scaleY(.1)}}",
    ".ch .bob{transform-box:fill-box;transform-origin:50% 100%;animation:qsBob 2.6s ease-in-out infinite}",
    "@keyframes qsBob{50%{transform:translateY(-2px) rotate(1.5deg)}}",
    ".ch.happy .bob{animation:qsJump .45s ease-in-out 4}@keyframes qsJump{50%{transform:translateY(-14px) scale(1.05)}}",
    ".ch.sad .bob{animation:qsShake .35s ease-in-out 3}@keyframes qsShake{25%{transform:translateX(-4px) rotate(-4deg)}75%{transform:translateX(4px) rotate(4deg)}}",
    ".ch.buzz .bob{animation:qsPop .3s ease-out 1}@keyframes qsPop{40%{transform:scale(1.12) translateY(-4px)}}",
    ".ch .brows,.ch .bl,.ch .br{transform-box:fill-box;transform-origin:center;transition:transform .25s}",
    ".ch.buzz .brows,.ch.happy .brows{transform:translateY(-4px)}.ch.sad .bl{transform:rotate(-18deg) translateY(2px)}.ch.sad .br{transform:rotate(18deg) translateY(2px)}",
    ".ch.out{filter:grayscale(1) brightness(.55)}.ch.out .bob{animation:none;transform:rotate(-8deg) translateY(6px)}",
    ".ch .blinky{animation:qsBl 1s steps(2) infinite}@keyframes qsBl{50%{opacity:.2}}",
    ".host .mtalk{display:none}.host.talk .mgrin{display:none}.host.talk .mtalk{display:inline}",
    ".host .mtalk{transform-box:fill-box;transform-origin:50% 0;animation:qsYap .14s ease-in-out infinite alternate}@keyframes qsYap{from{transform:scaleY(.25)}to{transform:scaleY(1)}}",
    ".host .hb{transform-box:fill-box;transform-origin:50% 100%;animation:qsSway 3.2s ease-in-out infinite}@keyframes qsSway{0%,100%{transform:rotate(-1.5deg)}50%{transform:rotate(1.5deg) translateY(-3px)}}",
    ".host .heyes{transform-box:fill-box;transform-origin:center;animation:qsBlink 4.3s infinite}.host .shut{display:none}",
    ".host.laugh .heyes{display:none}.host.laugh .shut{display:inline}.host.laugh .hb{animation:qsLol .22s ease-in-out 8}@keyframes qsLol{50%{transform:translateY(-6px) rotate(2deg)}}",
    ".host .hbl,.host .hbr{transform-box:fill-box;transform-origin:center;transition:transform .25s}",
    ".host.smug .hbr{transform:translateY(-9px) rotate(-12deg)}.host.shock .hbl,.host.shock .hbr{transform:translateY(-11px)}.host.sad .hbl{transform:rotate(-16deg)}.host.sad .hbr{transform:rotate(16deg)}",
    ".host .arm{transform-box:fill-box;transform-origin:20% 90%;transition:transform .3s}.host.talk .arm{animation:qsMic 1.1s ease-in-out infinite}@keyframes qsMic{50%{transform:rotate(-6deg)}}",
    ".host .spark{animation:qsSpark 1.6s ease-in-out infinite}@keyframes qsSpark{50%{opacity:.15}}"
  ].join("\n");

  function hostSVG() {
    var sk = "#f2c19b", hair = "#b5562a";
    var h = '<svg class="host" viewBox="0 0 220 280"><g class="hb">';
    h += '<path d="M20 280 C20 214 58 196 110 196 C162 196 200 214 200 280Z" fill="#1f8a5b" stroke="' + D + '" stroke-width="3"/>';
    var sp = "", pts = [[40, 236], [62, 222], [52, 258], [168, 232], [150, 220], [178, 262], [80, 268], [140, 266], [34, 268], [186, 246]];
    for (var i = 0; i < pts.length; i++) { sp += '<circle class="spark" style="animation-delay:' + (i * 0.17).toFixed(2) + 's" cx="' + pts[i][0] + '" cy="' + pts[i][1] + '" r="3" fill="#fff6a8"/>'; }
    h += sp;
    h += '<path d="M92 198 L110 250 L128 198Z" fill="#fff" stroke="' + D + '" stroke-width="2.5"/>';
    h += '<path d="M78 198 L104 262 L92 200Z M142 198 L116 262 L128 200Z" fill="#ff4fa3" stroke="' + D + '" stroke-width="2.5"/>';
    h += '<path d="M96 204 L110 212 L96 220Z M124 204 L110 212 L124 220Z" fill="#ff4fa3" stroke="' + D + '" stroke-width="2.5"/><circle cx="110" cy="212" r="4.5" fill="#ffd23f" stroke="' + D + '" stroke-width="2"/>';
    h += '<rect x="96" y="170" width="28" height="30" fill="' + sk + '" stroke="' + D + '" stroke-width="3"/>';
    h += '<ellipse cx="58" cy="112" rx="10" ry="14" fill="' + sk + '" stroke="' + D + '" stroke-width="3"/><ellipse cx="162" cy="112" rx="10" ry="14" fill="' + sk + '" stroke="' + D + '" stroke-width="3"/>';
    h += '<ellipse cx="110" cy="112" rx="50" ry="62" fill="' + sk + '" stroke="' + D + '" stroke-width="3"/>';
    h += '<path d="M60 96 C60 120 64 132 68 140 L72 104Z M160 96 C160 120 156 132 152 140 L148 104Z" fill="' + hair + '" stroke="' + D + '" stroke-width="2.5"/>';
    h += '<path d="M58 100 C46 52 70 14 118 12 C160 10 186 36 170 70 C168 56 154 46 136 48 C152 34 118 22 96 38 C80 50 70 64 64 100Z" fill="' + hair + '" stroke="' + D + '" stroke-width="3"/>';
    h += '<path d="M86 30 C104 18 140 18 156 34" stroke="#e07b45" stroke-width="5" fill="none" stroke-linecap="round"/>';
    h += '<circle cx="80" cy="140" r="9" fill="#ff7a8a" opacity=".35"/><circle cx="140" cy="140" r="9" fill="#ff7a8a" opacity=".35"/>';
    h += '<g class="heyes"><ellipse cx="90" cy="106" rx="11" ry="12" fill="#fff" stroke="' + D + '" stroke-width="2.5"/><ellipse cx="130" cy="106" rx="11" ry="12" fill="#fff" stroke="' + D + '" stroke-width="2.5"/><circle cx="93" cy="108" r="5.5" fill="#2a6f97"/><circle cx="133" cy="108" r="5.5" fill="#2a6f97"/><circle cx="93" cy="108" r="2.6" fill="' + D + '"/><circle cx="133" cy="108" r="2.6" fill="' + D + '"/><circle cx="95" cy="105" r="1.6" fill="#fff"/><circle cx="135" cy="105" r="1.6" fill="#fff"/></g>';
    h += '<g class="shut"><path d="M79 108 Q90 98 101 108" stroke="' + D + '" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M119 108 Q130 98 141 108" stroke="' + D + '" stroke-width="3.5" fill="none" stroke-linecap="round"/></g>';
    h += '<path class="hbl" d="M76 88 Q90 78 102 86" stroke="#8a3b18" stroke-width="7" fill="none" stroke-linecap="round"/><path class="hbr" d="M118 86 Q130 78 144 88" stroke="#8a3b18" stroke-width="7" fill="none" stroke-linecap="round"/>';
    h += '<path d="M110 112 C104 126 102 132 110 134 C114 134 116 132 115 130" fill="none" stroke="' + D + '" stroke-width="3" stroke-linecap="round"/>';
    h += '<g class="mgrin"><path d="M82 144 Q110 176 138 144 Q110 156 82 144Z" fill="#5a1e1e" stroke="' + D + '" stroke-width="3" stroke-linejoin="round"/><path d="M88 147 Q110 156 132 147 L130 152 Q110 159 90 152Z" fill="#fff"/></g>';
    h += '<g class="mtalk"><ellipse cx="110" cy="152" rx="17" ry="14" fill="#5a1e1e" stroke="' + D + '" stroke-width="3"/><path d="M96 146 Q110 140 124 146 L122 150 Q110 146 98 150Z" fill="#fff"/><ellipse cx="110" cy="160" rx="9" ry="4" fill="#e0607e"/></g>';
    h += '<g class="arm"><path d="M182 280 C186 250 186 228 172 214" stroke="' + D + '" stroke-width="3" fill="#1f8a5b"/><circle cx="168" cy="206" r="13" fill="' + sk + '" stroke="' + D + '" stroke-width="3"/><rect x="163" y="160" width="10" height="42" rx="4" fill="#333" stroke="' + D + '" stroke-width="2"/><circle cx="168" cy="156" r="12" fill="#9aa5b1" stroke="' + D + '" stroke-width="3"/><path d="M160 152h16M159 157h18M161 162h14" stroke="#6c7683" stroke-width="1.5"/></g>';
    h += '</g></svg>';
    return h;
  }

  function injectCSS() {
    if (document.getElementById("qsCSS")) { return; }
    var st = document.createElement("style"); st.id = "qsCSS"; st.textContent = CSS; document.head.appendChild(st);
  }

  /* ---------- realtime via Supabase broadcast ---------- */
  function loadSB(cb) {
    if (window.supabase && window.supabase.createClient) { cb(); return; }
    var s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js";
    s.onload = function () { cb(); };
    s.onerror = function () { cb("load"); };
    document.head.appendChild(s);
  }
  function Net(code, onMsg, onStatus) {
    var self = this; self.ch = null; self.ok = false; self.q = [];
    loadSB(function (err) {
      if (err || !window.HB_ONLINE) { if (onStatus) { onStatus("error"); } return; }
      var cl = window.supabase.createClient(window.HB_ONLINE.url, window.HB_ONLINE.key, { realtime: { params: { eventsPerSecond: 40 } } });
      self.cl = cl;
      self.ch = cl.channel("qs_" + code, { config: { broadcast: { self: false } } });
      self.ch.on("broadcast", { event: "m" }, function (p) { onMsg(p.payload); });
      self.ch.subscribe(function (st) {
        if (st === "SUBSCRIBED") { self.ok = true; while (self.q.length) { self.send(self.q.shift()); } }
        if (onStatus) { onStatus(st); }
      });
    });
  }
  Net.prototype.send = function (obj) {
    if (!this.ok) { this.q.push(obj); return; }
    try { this.ch.send({ type: "broadcast", event: "m", payload: obj }); } catch (e) {}
  };

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function uid() { return "p" + Math.random().toString(36).slice(2, 10); }
  function store(k, v) { try { if (v === undefined) { var r = localStorage.getItem("qs_" + k); return r == null ? null : JSON.parse(r); } localStorage.setItem("qs_" + k, JSON.stringify(v)); } catch (e) { return null; } }

  return { CH: CH, BYID: BYID, PCOL: PCOL, PNAME: PNAME, ACOL: ACOL, ANAME: ANAME, charSVG: charSVG, hostSVG: hostSVG, injectCSS: injectCSS, Net: Net, esc: esc, uid: uid, store: store };
})();
