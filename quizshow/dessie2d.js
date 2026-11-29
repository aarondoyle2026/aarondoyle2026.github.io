/* Dessie as illustrated sprites. Reads the mood/gesture classes the game puts on the hidden SVG host
   and shows the matching drawn pose. All poses face right; he's mirrored to face where he's going. ES5. */
(function () {
  var NAMES = ["main", "talk1", "talk2", "talk3", "laugh", "wave", "point", "shock", "dance", "shrug", "walk1", "walk2", "walk3", "walk4"];
  function mount(box, base) {
    if (!box) { return false; }
    base = base || "host/";
    var img = document.createElement("img"), cache = {}, ok = 0, bad = false, i;
    for (i = 0; i < NAMES.length; i++) {
      (function (n) { var im = new Image(); im.onload = function () { ok++; }; im.onerror = function () { bad = true; }; im.src = base + n + ".webp"; cache[n] = im; })(NAMES[i]);
    }
    img.className = "spr"; img.alt = ""; img.src = base + "main.webp"; img.draggable = false;
    img.onerror = function () { box.classList.remove("hspr"); if (img.parentNode) { img.parentNode.removeChild(img); } };
    box.appendChild(img); box.classList.add("hspr");

    var shown = "", lastSwap = 0, talkF = "talk2", stage = document.getElementById("stage"), t0 = performance.now(), svg = null, spinAt = 0, hadSpin = false;
    function show(n) { if (n !== shown && cache[n]) { img.src = cache[n].src; shown = n; } }
    function frame(now) {
      requestAnimationFrame(frame);
      if (bad) { return; }
      if (!svg || !svg.parentNode) { svg = box.querySelector("svg.host"); }
      if (!svg) { return; }
      var c = svg.classList, t = (now - t0) / 1000, fl = box.querySelector(".hflip"), pose = "main", y = 0, rot = 0, sx = 1, sy = 1;
      var walk = c.contains("walk"), talk = c.contains("talk"), laugh = c.contains("laugh");
      if (walk) {
        pose = "walk" + (1 + Math.floor(t * 7.5) % 4); y = -Math.abs(Math.sin(t * 7.5 * Math.PI / 2)) * 6;
      } else if (c.contains("dance")) {
        pose = Math.floor(t * 2.6) % 2 ? "dance" : "laugh"; y = -Math.abs(Math.sin(t * 8)) * 22; rot = Math.sin(t * 8) * 4;
      } else if (c.contains("wave")) { pose = "wave"; rot = Math.sin(t * 9) * 1.5; }
      else if (c.contains("point") || c.contains("pointup")) { pose = "point"; }
      else if (c.contains("jump")) { pose = "shock"; y = -Math.max(0, Math.sin(t * 13)) * 60; }
      else if (c.contains("duck")) { pose = "shock"; y = 26; sy = 0.92; }
      else if (c.contains("shock")) { pose = "shock"; }
      else if (c.contains("shrug")) { pose = "shrug"; }
      else if (c.contains("bow")) { pose = "main"; rot = -10; y = 8; }
      else if (laugh) { pose = "laugh"; y = -Math.abs(Math.sin(t * 15)) * 7; }
      else if (talk) {
        /* lip flap: pick a new mouth shape every ~90ms */
        if (now - lastSwap > 85 + Math.random() * 40) { lastSwap = now; var r = Math.random(); talkF = r < 0.28 ? "talk1" : r < 0.62 ? "talk2" : r < 0.86 ? "talk3" : "main"; }
        pose = talkF; y = -Math.abs(Math.sin(t * 5)) * 3;
      } else if (c.contains("happy")) { pose = "laugh"; }
      if (talk && (pose === "wave" || pose === "point" || pose === "shrug")) { y -= Math.abs(Math.sin(t * 6)) * 2; }
      if (!walk && !c.contains("dance") && !c.contains("jump")) { sy *= 1 + Math.sin(t * 2.2) * 0.006; }
      /* which way to face: walking direction, a forced direction, else towards the middle of the stage */
      var left;
      if (walk) { left = !!(fl && fl.classList.contains("left")); }
      else if (box.getAttribute("data-face")) { left = box.getAttribute("data-face") === "left"; }
      else {
        var br = box.getBoundingClientRect(), sr = stage ? stage.getBoundingClientRect() : { left: 0, width: window.innerWidth };
        left = (br.left + br.width / 2) > (sr.left + sr.width / 2);
      }
      if (c.contains("spin") && !hadSpin) { spinAt = now; } hadSpin = c.contains("spin");
      if (spinAt && now - spinAt < 700) { var p = (now - spinAt) / 700; sx = Math.cos(p * Math.PI * 2); if (sx < 0) { left = !left; sx = -sx; } sx = Math.max(0.05, sx); } else { spinAt = 0; }
      show(pose);
      img.style.transform = "translateY(" + y.toFixed(1) + "px) rotate(" + rot.toFixed(1) + "deg) scale(" + ((left ? -1 : 1) * sx).toFixed(3) + "," + sy.toFixed(3) + ")";
    }
    requestAnimationFrame(frame);
    return true;
  }
  window.Dessie2D = { mount: mount };
})();
