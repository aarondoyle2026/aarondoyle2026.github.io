/* Dessie in 3D (three.js r128). Reads the mood/gesture classes the game puts on the hidden SVG host
   and animates a toon-shaded 3D model to match. Falls back to the 2D SVG if WebGL isn't available. ES5. */
(function () {
  function mount(box) {
    if (!window.THREE || !box) { return false; }
    var T = window.THREE, cv = document.createElement("canvas"), R;
    try { R = new T.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, powerPreference: "low-power" }); } catch (e) { return false; }
    if (!R || !R.getContext()) { return false; }
    var W = 400, H = 540, K = Math.min(2, Math.max(1, (window.devicePixelRatio || 1)));
    R.setPixelRatio(K); R.setSize(W, H, false); R.setClearColor(0x000000, 0);
    cv.className = "d3"; box.appendChild(cv); box.classList.add("h3d");

    R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.NoToneMapping;
    var scene = new T.Scene(), cam = new T.PerspectiveCamera(25, W / H, 0.1, 100);
    cam.position.set(0, 3.1, 14.6); cam.lookAt(0, 2.95, 0);
    /* studio lighting: soft key, cool fill, coloured rims to lift him off the dark set */
    scene.add(new T.AmbientLight(0xffffff, 0.55));
    var key = new T.DirectionalLight(0xffffff, 0.75); key.position.set(4, 7, 8); scene.add(key);
    
    /* a little studio for reflections (shoes, satin, mic) */
    try {
      var es = new T.Scene(), eb = new T.Mesh(new T.BoxGeometry(20, 20, 20), new T.MeshBasicMaterial({ color: 0x1a1640, side: T.BackSide })); es.add(eb);
      function panel(c, x, y, z, w, h) { var p = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: c, side: T.DoubleSide })); p.position.set(x, y, z); p.lookAt(0, 0, 0); es.add(p); }
      panel(0xffffff, 3, 6, 7, 8, 3); panel(0xff6fd0, -8, 3, -4, 4, 8); panel(0x6fdcff, 8, 2, -4, 4, 8); panel(0xffd9a0, 0, -6, 6, 10, 2);
      var pm = new T.PMREMGenerator(R); scene.environment = pm.fromScene(es, 0.04).texture; pm.dispose();
    } catch (e) { }

    var gd = new Uint8Array([150, 255]), grad = new T.DataTexture(gd, 2, 1, T.LuminanceFormat); grad.minFilter = grad.magFilter = T.NearestFilter; grad.needsUpdate = true;
    function std(c, rough, metal, o) { var m = new T.MeshToonMaterial({ color: c, gradientMap: grad }); if (o && o.emissive) { o = { emissive: o.emissive, emissiveIntensity: o.emissiveIntensity }; } else { o = null; } if (o) { for (var k in o) { m[k] = o[k]; } } m.color.convertSRGBToLinear(); if (m.emissive) { m.emissive.convertSRGBToLinear(); } return m; }
    var M = {
      skin: std(0xf0b896, 0.55), hair: std(0x23315f, 0.32, 0.05), hair2: std(0x33467e, 0.3, 0.05), teal: std(0x1f6b6b), vest: std(0x2f6b55), ruby: std(0xd0213a), loafer: std(0x6b3a1e), potato: std(0xc8954f),
      jk: std(0xef6c4a, 0.42, 0.15), satin: std(0xd9573a, 0.2, 0.1), tr: std(0x26305e, 0.5), shoe: std(0x08080c, 0.12, 0.2),
      white: std(0xffffff, 0.35), teeth: std(0xffffff, 0.2), gold: std(0xe8b84a, 0.25, 0.9), mouth: std(0x4a1418, 0.6), tongue: std(0xd9556e, 0.5),
      iris: std(0x2a9d9a, 0.25), dark: std(0x0a0a10, 0.2), brow: std(0x23315f, 0.5), mic: std(0xc9ced6, 0.25, 1), micH: std(0x1c1c22, 0.3, 0.6),
      cheek: new T.MeshBasicMaterial({ color: 0xff7a6a, transparent: true, opacity: 0.32 }), lid: std(0xe8ac88, 0.6)
    };
    try {
      var pc = document.createElement("canvas"); pc.width = pc.height = 64; var px = pc.getContext("2d");
      px.fillStyle = "#26305e"; px.fillRect(0, 0, 64, 64); px.fillStyle = "#3a4c8c"; px.fillRect(0, 28, 64, 8); px.fillRect(28, 0, 8, 64);
      px.fillStyle = "#d8c7a0"; px.fillRect(0, 13, 64, 2); px.fillRect(13, 0, 2, 64);
      var ptx = new T.CanvasTexture(pc); ptx.wrapS = ptx.wrapT = T.RepeatWrapping; ptx.repeat.set(3, 3); ptx.encoding = T.sRGBEncoding; M.tr.map = ptx; M.tr.color.setRGB(1, 1, 1);
    } catch (e) { }
    var OUT = new T.MeshBasicMaterial({ color: 0x14121e, side: T.BackSide }); OUT.color.convertSRGBToLinear();
    function mesh(geo, mat, x, y, z, noOut) {
      var m = new T.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0);
      if (!noOut && mat !== M.cheek) {
        geo.computeBoundingSphere();
        if (geo.boundingSphere.radius > 0.04) {
          var g = geo.clone(), p = g.attributes.position, n = g.attributes.normal, t = 0.03, i;
          for (i = 0; i < p.count; i++) { p.setXYZ(i, p.getX(i) + n.getX(i) * t, p.getY(i) + n.getY(i) * t, p.getZ(i) + n.getZ(i) * t); }
          m.add(new T.Mesh(g, OUT));
        }
      }
      return m;
    }
    function sph(r, mat, x, y, z, sx, sy, sz) { var m = mesh(new T.SphereGeometry(r, 32, 20), mat, x, y, z); m.scale.set(sx || 1, sy || 1, sz || 1); return m; }
    function grp(x, y, z, parent) { var g = new T.Group(); g.position.set(x || 0, y || 0, z || 0); if (parent) { parent.add(g); } return g; }
    /* a tapered rounded tube hanging down from its group's origin */
    function limb(parent, r1, r2, len, mat) {
      parent.add(mesh(new T.CylinderGeometry(r1, r2, len, 20, 1, true), mat, 0, -len / 2, 0));
      parent.add(sph(r1, mat, 0, 0, 0)); parent.add(sph(r2, mat, 0, -len, 0));
    }

    var root = grp(0, 0, 0, scene), body = grp(0, 0, 0, root);
    var shadow = new T.Mesh(new T.CircleGeometry(1.0, 40), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35 }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.01; shadow.scale.set(1, 0.45, 1); scene.add(shadow);

    /* legs: hip -> knee -> foot (patent shoes, satin stripe) */
    function leg(x) {
      var hip = grp(x, 1.72, 0, body); limb(hip, 0.27, 0.22, 0.74, M.tr);
      
      var knee = grp(0, -0.74, 0, hip); limb(knee, 0.22, 0.19, 0.74, M.tr);
      var shoe = sph(0.22, M.loafer, 0, -0.87, 0.16, 0.95, 0.5, 1.9); knee.add(shoe); var bit = mesh(new T.TorusGeometry(0.06, 0.014, 6, 14, Math.PI), M.gold, 0, -0.79, 0.3, true); bit.rotation.x = -0.9; knee.add(bit);
      knee.add(mesh(new T.CylinderGeometry(0.155, 0.18, 0.06, 18), M.tr, 0, -0.75, 0));
      return { hip: hip, knee: knee };
    }
    var LL = leg(-0.25), LR = leg(0.25);

    /* tailored velvet tux with satin shawl lapels */
    var torso = grp(0, 1.75, 0, body); torso.scale.set(1.12, 1.0, 1.12);
    var pts = [], prof = [[0, -0.32], [0.56, -0.32], [0.64, 0], [0.7, 0.32], [0.68, 0.75], [0.64, 1.15], [0.63, 1.4], [0.52, 1.58], [0.22, 1.68], [0, 1.7]];
    for (var i = 0; i < prof.length; i++) { pts.push(new T.Vector2(prof[i][0], prof[i][1])); }
    var jacket = mesh(new T.LatheGeometry(pts, 40), M.jk); jacket.scale.set(1, 1, 0.7); torso.add(jacket);
    torso.add(sph(0.21, M.jk, -0.52, 1.42, 0, 1.25, 0.8, 1.0)); torso.add(sph(0.21, M.jk, 0.52, 1.42, 0, 1.25, 0.8, 1.0));
    var shirt = mesh(new T.ConeGeometry(0.3, 1.1, 3, 1), M.vest, 0, 1.1, 0.4); shirt.rotation.set(-0.12, 0, Math.PI); shirt.scale.set(1, 1, 0.25); torso.add(shirt);

    function lapel(sx) { var l = mesh(new T.BoxGeometry(0.15, 1.08, 0.04), M.satin, sx * 0.17, 1.08, 0.4); l.rotation.set(-0.16, 0, sx * -0.3); torso.add(l); }
    lapel(-1); lapel(1);

    torso.add(sph(0.045, M.gold, -0.2, 0.42, 0.5)); torso.add(sph(0.045, M.gold, 0.2, 0.42, 0.5)); torso.add(sph(0.045, M.gold, -0.22, 0.66, 0.48)); torso.add(sph(0.045, M.gold, 0.22, 0.66, 0.48));




    torso.add(sph(0.045, M.satin, 0, 0.5, 0.33, 1, 1, 0.5));
    var pq = mesh(new T.ConeGeometry(0.08, 0.13, 3), std(0xf3ead2), -0.36, 1.06, 0.4); pq.scale.set(1, 1, 0.3); torso.add(pq);
    var pin = sph(0.07, M.potato, 0.33, 1.2, 0.42, 1.3, 0.85, 0.5); pin.rotation.z = 0.4; torso.add(pin);
    /* fine sequin glitter through the velvet */
    var SQ = [], sqm = [], sqg = new T.SphereGeometry(0.016, 6, 4);
    function radAt(y) { for (var j = 1; j < prof.length; j++) { if (y <= prof[j][1]) { var u = (y - prof[j - 1][1]) / (prof[j][1] - prof[j - 1][1]); return prof[j - 1][0] + (prof[j][0] - prof[j - 1][0]) * u; } } return 0.5; }
    for (i = 0; i < 0; i++) {
      var a = Math.random() * Math.PI * 2, yy = -0.2 + Math.random() * 1.5, rr = radAt(yy);
      if (Math.abs(Math.sin(a)) < 0.4 && Math.cos(a) > 0 && yy > 0.55) { continue; }
      var mm = std(0xdfe6ff, 0.15, 1, { emissive: new T.Color(0x8fa8ff), emissiveIntensity: 0.4 }), sq = new T.Mesh(sqg, mm);
      sq.position.set(Math.sin(a) * rr, yy, Math.cos(a) * rr * 0.7); torso.add(sq); SQ.push(sq); sqm.push(Math.random() * 6);
    }

    /* arms: shoulder -> elbow -> hand, white cuffs and gold links */
    function arm(x) {
      var sh = grp(x, 1.36, 0, torso); limb(sh, 0.16, 0.14, 0.72, M.jk);
      var el = grp(0, -0.72, 0, sh); limb(el, 0.14, 0.13, 0.58, M.jk);
      el.add(mesh(new T.CylinderGeometry(0.125, 0.125, 0.08, 18), M.white, 0, -0.62, 0)); el.add(sph(0.025, M.gold, 0.12, -0.62, 0.02));
      el.add(sph(0.12, M.skin, 0, -0.76, 0.0, 0.9, 1.15, 0.75)); el.add(sph(0.05, M.skin, x < 0 ? 0.08 : -0.08, -0.72, 0.06));
      return { sh: sh, el: el };
    }
    var AL = arm(-0.62), AR = arm(0.62);

    var cards = grp(0.02, -0.86, 0.1, AL.el); cards.rotation.set(-0.3, 0.2, 0.15);
    cards.add(mesh(new T.BoxGeometry(0.3, 0.22, 0.02), M.teal, 0, -0.06, 0)); cards.add(mesh(new T.BoxGeometry(0.3, 0.22, 0.02), std(0xf3ead2), 0.03, -0.03, -0.025));
    cards.add(mesh(new T.BoxGeometry(0.2, 0.025, 0.01), M.gold, 0, -0.02, 0.015, true)); cards.add(mesh(new T.BoxGeometry(0.14, 0.025, 0.01), M.gold, 0, -0.08, 0.015, true));
    var mic = grp(0, -0.76, 0.02, AR.el);
    mic.add(mesh(new T.CylinderGeometry(0.045, 0.035, 0.42, 16), M.gold, 0, -0.16, 0));
    mic.add(mesh(new T.CylinderGeometry(0.075, 0.06, 0.06, 16), M.gold, 0, -0.37, 0));
    mic.add(sph(0.12, M.gold, 0, -0.52, 0, 1, 1.35, 1)); var gl = mesh(new T.TorusGeometry(0.122, 0.018, 6, 24), std(0xb98a2e), 0, -0.52, 0, true); gl.rotation.y = Math.PI / 2; mic.add(gl); mic.add(sph(0.085, std(0x6b5a3a), 0, -0.52, 0.06, 0.9, 1.3, 0.5));

    /* head */
    var neck = grp(0, 1.62, 0, torso); neck.add(mesh(new T.CylinderGeometry(0.13, 0.15, 0.32, 18), M.skin, 0, 0.12, 0));
    var roll = mesh(new T.TorusGeometry(0.19, 0.08, 10, 24), M.vest, 0, 1.68, 0.02); roll.rotation.x = Math.PI / 2; torso.add(roll); torso.add(mesh(new T.CylinderGeometry(0.16, 0.18, 0.28, 18), M.vest, 0, 1.8, 0.0));
    var head = grp(0, 0.28, 0, neck), hc = 0.56; head.scale.set(1.42 / 1.12, 1.42, 1.42 / 1.12);
    /* one smooth head with a big lantern jaw */
    var hp = [[0, -0.6], [0.3, -0.58], [0.5, -0.48], [0.62, -0.3], [0.67, -0.1], [0.65, 0.1], [0.58, 0.28], [0.48, 0.42], [0.34, 0.53], [0.18, 0.59], [0, 0.61]], hv = [];
    for (i = 0; i < hp.length; i++) { hv.push(new T.Vector2(hp[i][0], hp[i][1])); }
    var hgeo = new T.LatheGeometry(new T.SplineCurve(hv).getPoints(40), 48); hgeo.computeVertexNormals();
    var skull = mesh(hgeo, M.skin, 0, hc, 0); skull.scale.set(1.04, 1, 0.9); head.add(skull);
    var earL = sph(0.17, M.skin, -0.64, hc + 0.02, -0.02, 0.45, 1, 0.8); earL.rotation.y = -0.6; head.add(earL); var earR = sph(0.17, M.skin, 0.64, hc + 0.02, -0.02, 0.45, 1, 0.8); earR.rotation.y = 0.6; head.add(earR);
    head.add(sph(0.12, std(0xee8a72, 0.45), 0, hc - 0.08, 0.6, 1.05, 0.95, 1.0));
    head.add(sph(0.12, M.cheek, -0.36, hc - 0.14, 0.47, 1, 0.65, 0.3)); head.add(sph(0.12, M.cheek, 0.36, hc - 0.14, 0.47, 1, 0.65, 0.3));
    function eye(x, k) {
      var g = grp(x, hc + 0.12, 0.47, head); g.scale.setScalar(k);
      g.add(sph(0.15, M.white, 0, 0, 0, 1, 1.08, 0.7));
      g.add(sph(0.07, M.iris, 0.015, -0.03, 0.08, 1, 1, 0.45)); g.add(sph(0.036, M.dark, 0.015, -0.03, 0.105, 1, 1, 0.45)); g.add(sph(0.016, new T.MeshBasicMaterial({ color: 0xffffff }), 0.04, -0.005, 0.115));
            var lid = mesh(new T.SphereGeometry(0.158, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), M.lid, 0, 0, 0); lid.scale.set(1.02, 1.1, 0.74); lid.rotation.x = 0.45; g.add(lid);
      return g;
    }
    var EL = eye(-0.22, 1.12), ER = eye(0.22, 1.12);
    var BROWY = hc + 0.21;
    function brow(x) { var g = grp(x, BROWY, 0.6, head), b = mesh(new T.TorusGeometry(0.16, 0.06, 10, 20, Math.PI * 0.75), M.brow); b.rotation.set(-0.2, 0, Math.PI * 0.125); b.scale.set(1, 0.55, 1); g.add(b); return g; }
    var BL = brow(-0.23), BR = brow(0.24);
    var mouth = grp(0, hc - 0.3, 0.53, head);
    var mIn = sph(0.2, M.mouth, 0, 0, 0, 1, 0.5, 0.35); mouth.add(mIn);
    var teeth = mesh(new T.BoxGeometry(0.32, 0.05, 0.05), M.teeth, 0, 0.04, 0.075); mouth.add(teeth);
    var tongue = sph(0.07, M.tongue, 0, -0.045, 0.03, 1, 0.4, 0.5); mouth.add(tongue);
    var smile = mesh(new T.TorusGeometry(0.11, 0.014, 6, 20, Math.PI * 0.8), M.mouth, 0, 0.05, 0.035); smile.rotation.z = Math.PI + Math.PI * 0.1; mouth.add(smile);
    /* slick hair: tight sides, glossy swept-back quiff */
    var cap = mesh(new T.SphereGeometry(0.62, 40, 18, 0, Math.PI * 2, 0, Math.PI * 0.36), M.hair, 0, hc + 0.03, -0.08);
    cap.scale.set(1.07, 0.98, 0.99); cap.rotation.x = -0.28; head.add(cap);
    head.add(sph(0.09, M.hair, -0.6, hc + 0.14, 0.05, 0.42, 1.5, 0.9)); head.add(sph(0.09, M.hair, 0.6, hc + 0.14, 0.05, 0.42, 1.5, 0.9));
    var QFY = hc + 0.44, qf = grp(0.04, QFY, 0.04, head); qf.rotation.set(0.05, 0, -0.1); qf.scale.setScalar(0.92);
    /* swept-back pompadour with a cheeky curl */
    var pomp = sph(0.36, M.hair, -0.04, 0.02, 0.06, 1.75, 0.72, 1.45); pomp.rotation.z = 0.12; qf.add(pomp);
    var front = sph(0.24, M.hair, -0.1, 0.12, 0.36, 1.7, 0.8, 1.0); front.rotation.z = 0.2; qf.add(front);
    qf.add(sph(0.1, M.hair2, -0.08, 0.26, 0.42, 3.0, 0.45, 0.9));
    var curl = mesh(new T.TorusGeometry(0.07, 0.025, 8, 16, Math.PI * 1.6), M.hair, 0.22, 0.02, 0.5); curl.rotation.set(0, 0.3, 0.6); qf.add(curl);

    /* ---------- animation ---------- */
    var cur = {}, t0 = performance.now(), last = t0, blinkAt = t0 + 2500, spinAt = 0, hadSpin = false, svg = null;
    function sm(k, target, dt, speed) { if (cur[k] === undefined) { cur[k] = target; } cur[k] += (target - cur[k]) * Math.min(1, dt * (speed || 10)); return cur[k]; }
    function frame(now) {
      requestAnimationFrame(frame);
      if (!svg || !svg.parentNode) { svg = box.querySelector("svg.host"); }
      if (!svg) { return; }
      var dt = Math.min(0.05, (now - last) / 1000), t = (now - t0) / 1000; last = now;
      var c = svg.classList, fl = box.querySelector(".hflip");
      var walk = c.contains("walk"), talk = c.contains("talk"), laugh = c.contains("laugh"), dance = c.contains("dance");
      var A = { yaw: 0, by: 0, bx: 0, broll: 0, bpitch: 0, hl: 0, hr: 0, kl: 0, kr: 0,
        alz: -0.12, alx: 0, elx: -0.15, elz: 0, arz: 0.3, arx: -0.35, erx: -2.3, erz: 0.1,
        hx: 0, hy: 0, hz: 0, mo: 0.34, mw: 1.3, eye: 1, bl: 0, br: 0, bly: 0, bry: 0, crouch: 0 };
      /* idle breathing and sway */
      A.by = Math.sin(t * 2) * 0.02; A.broll = Math.sin(t * 1.3) * 0.02; A.hz = Math.sin(t * 0.9) * 0.04;
      if (walk) {
        var w = t * 11, sgn = fl && fl.classList.contains("left") ? -1 : 1;
        A.yaw = sgn * 1.15; A.hl = Math.sin(w) * 0.55; A.hr = -Math.sin(w) * 0.55;
        A.kl = Math.max(0, -Math.sin(w + 0.8)) * 0.9; A.kr = Math.max(0, Math.sin(w + 0.8)) * 0.9;
        A.by = Math.abs(Math.cos(w)) * 0.12; A.broll = Math.sin(w) * 0.05;
        A.alx = -Math.sin(w) * 0.55; A.elx = -0.35; A.arx = -0.25 + Math.sin(w) * 0.12;
      }
      if (talk) { A.mo = 0.25 + Math.abs(Math.sin(t * 13)) * 0.75; A.hx = Math.sin(t * 5) * 0.06; if (!walk) { A.alx = -0.5 + Math.sin(t * 2.2) * 0.3; A.elx = -0.9; A.alz = -0.25; } }
      if (laugh) { A.eye = 0.12; A.mo = 0.9; A.by += Math.abs(Math.sin(t * 16)) * 0.06; A.hx = -0.12; }
      if (c.contains("happy")) { A.mo = Math.max(A.mo, 0.5); }
      if (c.contains("smug")) { A.bry = 0.1; A.br = 0.25; A.mw = 1.15; A.hz = -0.1; }
      if (c.contains("shock")) { A.bly = 0.12; A.bry = 0.12; A.mo = 0.8; A.mw = 0.6; A.eye = 1.25; }
      if (c.contains("sad")) { A.bl = -0.35; A.br = 0.35; A.mo = 0.15; A.hx = 0.15; }
      /* gestures */
      if (c.contains("wave")) { A.alz = -2.6; A.alx = 0; A.elz = -0.5 + Math.sin(t * 12) * 0.45; A.elx = 0; }
      if (c.contains("point")) { A.alz = -1.25; A.alx = -0.35; A.elx = 0; A.elz = 0; A.hy = -0.25; A.hz = 0.1; }
      if (c.contains("pointup")) { A.alz = -2.85; A.alx = -0.2; A.elx = 0; A.elz = 0; A.hx = -0.25; }
      if (c.contains("watch")) { A.alz = -0.65; A.alx = 0; A.elz = 2.0; A.elx = 0; A.hz = 0.15; A.kr = Math.max(0, Math.sin(t * 14)) * 0.35; A.hr = -A.kr * 0.4; }
      if (c.contains("quiff")) { A.alz = -2.5; A.alx = -0.6; A.elz = -1.2; A.elx = -0.6; A.hz = -0.12; A.hx = -0.05; }
      if (c.contains("shrug")) { A.alz = -0.7; A.alx = -0.6; A.elx = -1.3; A.arz = 0.7; A.hy = 0; A.by += 0.05; A.mw = 0.8; A.hz = 0.15 * Math.sin(t * 6); }
      if (c.contains("jump")) { A.by += Math.max(0, Math.sin(t * 13)) * 0.7; A.alz = -2.8; A.eye = 1.25; }
      if (c.contains("duck")) { A.crouch = 0.55; A.alz = -2.6; A.alx = -1.2; A.elx = -1.6; A.hx = 0.3; A.eye = 1.25; A.mo = 0.8; }
      if (c.contains("bow")) { A.bpitch = 0.45; A.alx = -0.9; A.elx = -1.4; A.alz = 0.2; }
      if (dance) {
        var d = t * 9; A.broll = Math.sin(d) * 0.16; A.by += Math.abs(Math.sin(d)) * 0.2; A.hz = -Math.sin(d) * 0.15;
        A.alz = -2.2 + Math.sin(d) * 0.5; A.elx = 0; A.arz = 1.1 + Math.sin(d) * 0.3; A.arx = -0.2; A.erx = -1.2;
        A.hl = Math.max(0, Math.sin(d)) * -0.7; A.hr = Math.max(0, -Math.sin(d)) * -0.7; A.kl = -A.hl * 1.2; A.kr = -A.hr * 1.2; A.mo = 0.6;
      }
      if (c.contains("spin") && !hadSpin) { spinAt = now; } hadSpin = c.contains("spin");
      var spin = 0; if (spinAt && now - spinAt < 900) { var p = (now - spinAt) / 900; spin = (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2) * Math.PI * 2; } else { spinAt = 0; }
      /* blink */
      if (now > blinkAt) { if (now > blinkAt + 140) { blinkAt = now + 2500 + Math.random() * 3000; } else { A.eye = Math.min(A.eye, 0.1); } }

      /* the toupee never quite keeps up */
      var tp = walk ? 0.04 + Math.abs(Math.sin(t * 11)) * 0.06 : dance ? Math.abs(Math.sin(t * 9)) * 0.12 : c.contains("jump") ? Math.max(0, Math.sin(t * 13 - 0.6)) * 0.32 : laugh ? Math.abs(Math.sin(t * 16)) * 0.07 : c.contains("shock") ? 0.2 : c.contains("duck") ? 0.15 : 0;
      tp = sm("tp", tp * 0.4, dt, 14); qf.position.y = QFY + tp; qf.rotation.x = 0.05 - tp * 1.4; qf.rotation.z = -0.1 + Math.sin(t * 7) * tp * 0.8;
      root.rotation.y = sm("yaw", A.yaw, dt, 8) + spin;
      body.position.y = sm("by", A.by - A.crouch * 0.55, dt, 16); body.rotation.z = sm("broll", A.broll, dt, 12); body.rotation.x = sm("bp", A.bpitch, dt, 8);
      LL.hip.rotation.x = sm("hl", A.hl - A.crouch * 1.1, dt, 18); LR.hip.rotation.x = sm("hr", A.hr - A.crouch * 1.1, dt, 18);
      LL.knee.rotation.x = sm("kl", A.kl + A.crouch * 2.0, dt, 18); LR.knee.rotation.x = sm("kr", A.kr + A.crouch * 2.0, dt, 18);
      AL.sh.rotation.z = sm("alz", A.alz, dt); AL.sh.rotation.x = sm("alx", A.alx, dt); AL.el.rotation.x = sm("elx", A.elx, dt); AL.el.rotation.z = sm("elz", A.elz, dt);
      AR.sh.rotation.z = sm("arz", A.arz, dt); AR.sh.rotation.x = sm("arx", A.arx, dt); AR.el.rotation.x = sm("erx", A.erx, dt); AR.el.rotation.z = sm("erz", A.erz, dt);
      head.rotation.x = sm("hx", A.hx, dt); head.rotation.y = sm("hy", A.hy, dt); head.rotation.z = sm("hz", A.hz, dt);
      var mo = sm("mo", A.mo, dt, 22), mw = sm("mw", A.mw, dt);
      mIn.scale.set(mw, 0.12 + mo * 0.6, 0.35); mIn.visible = mo > 0.16; teeth.visible = mo > 0.3; tongue.visible = mo > 0.45; smile.visible = mo <= 0.16;
      var ey = sm("eye", A.eye, dt, 30); EL.scale.y = ey; ER.scale.y = ey;
      BL.rotation.z = sm("bl", A.bl, dt); BR.rotation.z = sm("br", A.br, dt);
      BL.position.y = BROWY + sm("bly", A.bly * 0.6, dt); BR.position.y = BROWY + sm("bry", A.bry * 0.6, dt);
      for (var q = 0; q < SQ.length; q++) { var tw = 0.5 + 0.5 * Math.sin(t * 4 + sqm[q]); SQ[q].material.emissiveIntensity = 0.15 + tw * tw * 1.4; }
      shadow.scale.set(1 - body.position.y * 0.3, 0.45 - body.position.y * 0.1, 1);
      R.render(scene, cam);
    }
    requestAnimationFrame(frame);
    return true;
  }
  window.Dessie3D = { mount: mount };
})();
