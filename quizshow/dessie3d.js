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

    var scene = new T.Scene(), cam = new T.PerspectiveCamera(25, W / H, 0.1, 100);
    cam.position.set(0, 3.1, 15.6); cam.lookAt(0, 2.86, 0);
    scene.add(new T.HemisphereLight(0xffffff, 0x4a3f8a, 0.55));
    var key = new T.DirectionalLight(0xffffff, 0.75); key.position.set(3, 6, 6); scene.add(key);
    var rim = new T.DirectionalLight(0xff9de2, 0.35); rim.position.set(-5, 3, -4); scene.add(rim);

    var gd = new Uint8Array([90, 160, 255]), grad = new T.DataTexture(gd, 3, 1, T.LuminanceFormat);
    grad.minFilter = grad.magFilter = T.NearestFilter; grad.needsUpdate = true;
    function toon(c, o) { var m = new T.MeshToonMaterial({ color: c, gradientMap: grad }); if (o) { for (var k in o) { m[k] = o[k]; } } return m; }
    var M = {
      skin: toon(0xf2c19b), hair: toon(0xb5562a), hair2: toon(0xd8703c), jk: toon(0x1f8a5b), tr: toon(0x2b2350), shoe: toon(0x1a1426),
      white: toon(0xffffff), pink: toon(0xff4fa3), gold: toon(0xffd23f), mouth: toon(0x5a1e1e), tongue: toon(0xe0607e),
      iris: toon(0x2a6f97), dark: new T.MeshBasicMaterial({ color: 0x1d1a2b }), brow: toon(0x8a3b18), mic: toon(0x9aa5b1), micH: toon(0x333333),
      cheek: new T.MeshBasicMaterial({ color: 0xff7a8a, transparent: true, opacity: 0.35 })
    };
    var OUT = new T.MeshBasicMaterial({ color: 0x1d1a2b, side: T.BackSide });

    /* outline by pushing a copy of the shape out along its normals */
    function outline(mesh, t) {
      var g = mesh.geometry.clone(), p = g.attributes.position, n = g.attributes.normal, i;
      for (i = 0; i < p.count; i++) { p.setXYZ(i, p.getX(i) + n.getX(i) * t, p.getY(i) + n.getY(i) * t, p.getZ(i) + n.getZ(i) * t); }
      var o = new T.Mesh(g, OUT); mesh.add(o); return mesh;
    }
    function mesh(geo, mat, x, y, z, ol) { var m = new T.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); if (ol !== 0) { outline(m, ol || 0.05); } return m; }
    function sph(r, mat, x, y, z, sx, sy, sz, ol) { var m = mesh(new T.SphereGeometry(r, 24, 16), mat, x, y, z, ol); m.scale.set(sx || 1, sy || 1, sz || 1); return m; }
    function grp(x, y, z, parent) { var g = new T.Group(); g.position.set(x || 0, y || 0, z || 0); if (parent) { parent.add(g); } return g; }
    /* a rounded tube hanging down from its group's origin */
    function limb(parent, r, len, mat) {
      parent.add(mesh(new T.CylinderGeometry(r, r * 0.92, len, 16, 1, true), mat, 0, -len / 2, 0));
      parent.add(sph(r, mat, 0, 0, 0)); parent.add(sph(r * 0.92, mat, 0, -len, 0));
    }

    var root = grp(0, 0, 0, scene), body = grp(0, 0, 0, root);
    var shadow = new T.Mesh(new T.CircleGeometry(1.15, 32), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3 }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.01; shadow.scale.set(1, 0.45, 1); scene.add(shadow);

    /* legs: hip -> knee -> foot */
    function leg(x) {
      var hip = grp(x, 1.62, 0, body); limb(hip, 0.2, 0.72, M.tr);
      var knee = grp(0, -0.72, 0, hip); limb(knee, 0.185, 0.66, M.tr);
      var shoe = sph(0.22, M.shoe, 0, -0.74, 0.12, 1.05, 0.62, 1.55); knee.add(shoe);
      return { hip: hip, knee: knee };
    }
    var LL = leg(-0.27), LR = leg(0.27);

    /* torso */
    var torso = grp(0, 1.55, 0, body);
    var lathePts = [], prof = [[0.0, 0], [0.66, 0], [0.74, 0.25], [0.76, 0.7], [0.74, 1.05], [0.68, 1.3], [0.48, 1.47], [0.2, 1.53], [0.0, 1.54]];
    for (var i = 0; i < prof.length; i++) { lathePts.push(new T.Vector2(prof[i][0], prof[i][1])); }
    var jacket = mesh(new T.LatheGeometry(lathePts, 28), M.jk, 0, 0, 0, 0.04); jacket.scale.set(1, 1, 0.78); torso.add(jacket);
    var shirt = mesh(new T.ConeGeometry(0.32, 1.05, 3, 1), M.white, 0, 1.02, 0.5, 0); shirt.rotation.set(-0.12, 0, Math.PI); shirt.scale.set(1, 1, 0.25); torso.add(shirt);
    function lapel(sx) { var l = mesh(new T.BoxGeometry(0.16, 1.0, 0.05), M.pink, sx * 0.25, 0.98, 0.56, 0.02); l.rotation.set(-0.15, 0, sx * -0.32); torso.add(l); }
    lapel(-1); lapel(1);
    torso.add(sph(0.045, M.dark, 0, 0.82, 0.61, 1, 1, 1, 0)); torso.add(sph(0.045, M.dark, 0, 0.62, 0.63, 1, 1, 1, 0));
    function bow(sx) { var b = mesh(new T.ConeGeometry(0.13, 0.26, 4), M.pink, sx * 0.13, 1.47, 0.42, 0.02); b.rotation.z = sx * Math.PI / 2; torso.add(b); }
    bow(-1); bow(1); torso.add(sph(0.06, M.gold, 0, 1.47, 0.45));
    var belt = mesh(new T.CylinderGeometry(0.7, 0.7, 0.14, 28, 1, true), M.shoe, 0, 0.1, 0, 0.02); belt.scale.set(1, 1, 0.8); torso.add(belt);
    torso.add(mesh(new T.BoxGeometry(0.2, 0.16, 0.06), M.gold, 0, 0.1, 0.57, 0.015));
    /* sequins */
    var SQ = [], sqm = [];
    for (i = 0; i < 26; i++) {
      var a = -1.3 + Math.random() * 2.6, yy = 0.25 + Math.random() * 1.05, rr = 0.75;
      if (Math.abs(a) < 0.42 && yy > 0.5) { continue; }
      var mm = new T.MeshBasicMaterial({ color: 0xfff6a8 }), s = new T.Mesh(new T.SphereGeometry(0.035, 6, 4), mm);
      s.position.set(Math.sin(a) * rr, yy, Math.cos(a) * rr * 0.78); torso.add(s); SQ.push(s); sqm.push(Math.random() * 6);
    }

    /* arms: shoulder -> elbow -> hand */
    function arm(x) {
      var sh = grp(x, 1.32, 0, torso); limb(sh, 0.17, 0.6, M.jk);
      var el = grp(0, -0.6, 0, sh); limb(el, 0.15, 0.52, M.jk);
      el.add(sph(0.16, M.skin, 0, -0.66, 0)); return { sh: sh, el: el };
    }
    var AL = arm(-0.78), AR = arm(0.78);
    var mic = grp(0, -0.68, 0.02, AR.el);
    mic.add(mesh(new T.CylinderGeometry(0.055, 0.04, 0.5, 12), M.micH, 0, -0.22, 0, 0.015));
    mic.add(sph(0.14, M.mic, 0, -0.5, 0));

    /* head */
    var neck = grp(0, 1.5, 0, torso); neck.add(mesh(new T.CylinderGeometry(0.17, 0.19, 0.3, 14), M.skin, 0, 0.1, 0, 0.025));
    var head = grp(0, 0.2, 0, neck), hc = 0.95;
    head.add(sph(1, M.skin, 0, hc, 0, 0.86, 1.0, 0.84, 0.03));
    head.add(sph(0.18, M.skin, -0.84, hc, -0.02, 0.6, 1, 0.8)); head.add(sph(0.18, M.skin, 0.84, hc, -0.02, 0.6, 1, 0.8));
    head.add(sph(0.12, M.skin, 0, hc - 0.08, 0.86, 1, 0.9, 0.9, 0.02));
    head.add(sph(0.13, M.cheek, -0.46, hc - 0.28, 0.66, 1, 0.7, 0.4, 0)); head.add(sph(0.13, M.cheek, 0.46, hc - 0.28, 0.66, 1, 0.7, 0.4, 0));
    function eye(x) {
      var g = grp(x, hc + 0.14, 0.58, head);
      g.add(sph(0.24, M.white, 0, 0, 0, 1, 1.12, 0.72, 0.03));
      g.add(sph(0.13, M.iris, 0.02, -0.02, 0.15, 1, 1, 0.45, 0)); g.add(sph(0.07, M.dark, 0.02, -0.02, 0.2, 1, 1, 0.45, 0));
      g.add(sph(0.035, M.white, 0.07, 0.05, 0.23, 1, 1, 1, 0)); return g;
    }
    var EL = eye(-0.31), ER = eye(0.31);
    function brow(x) { var b = mesh(new T.BoxGeometry(0.38, 0.1, 0.1), M.brow, x, hc + 0.41, 0.68, 0.015); head.add(b); return b; }
    var BL = brow(-0.31), BR = brow(0.31);
    var mouth = grp(0, hc - 0.42, 0.72, head);
    var mIn = sph(0.26, M.mouth, 0, 0, 0, 1, 0.5, 0.35, 0.02); mouth.add(mIn);
    var teeth = mesh(new T.BoxGeometry(0.34, 0.07, 0.05), M.white, 0, 0.07, 0.07, 0); mouth.add(teeth);
    var tongue = sph(0.12, M.tongue, 0, -0.07, 0.04, 1, 0.4, 0.5, 0); mouth.add(tongue);
    /* hair: cap, sideburns and a big quiff */
    var cap = mesh(new T.SphereGeometry(1.0, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.42), M.hair, 0, hc + 0.02, -0.04, 0.03);
    cap.scale.set(0.9, 1.04, 0.9); cap.rotation.x = -0.32; head.add(cap);
    head.add(sph(0.14, M.hair, -0.8, hc + 0.12, 0.1, 0.5, 1.6, 0.7)); head.add(sph(0.14, M.hair, 0.8, hc + 0.12, 0.1, 0.5, 1.6, 0.7));
    /* a swept-up quiff rolling forward over the forehead */
    var qf = grp(0.08, hc + 0.78, 0.22, head); qf.rotation.set(0.35, 0, -0.12);
    qf.add(sph(0.5, M.hair, 0, 0, 0, 1.55, 0.62, 1.2));
    var roll = mesh(new T.TorusGeometry(0.34, 0.2, 12, 24, Math.PI * 1.3), M.hair, 0.05, 0.12, 0.42, 0); roll.rotation.set(0, Math.PI / 2, 0.5); roll.scale.set(1, 1, 1.6); qf.add(roll);
    qf.add(sph(0.1, M.hair2, -0.1, 0.32, 0.35, 3.2, 0.4, 1.0, 0));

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
        hx: 0, hy: 0, hz: 0, mo: 0.1, mw: 1, eye: 1, bl: 0, br: 0, bly: 0, bry: 0, crouch: 0 };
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

      root.rotation.y = sm("yaw", A.yaw, dt, 8) + spin;
      body.position.y = sm("by", A.by - A.crouch * 0.55, dt, 16); body.rotation.z = sm("broll", A.broll, dt, 12); body.rotation.x = sm("bp", A.bpitch, dt, 8);
      LL.hip.rotation.x = sm("hl", A.hl - A.crouch * 1.1, dt, 18); LR.hip.rotation.x = sm("hr", A.hr - A.crouch * 1.1, dt, 18);
      LL.knee.rotation.x = sm("kl", A.kl + A.crouch * 2.0, dt, 18); LR.knee.rotation.x = sm("kr", A.kr + A.crouch * 2.0, dt, 18);
      AL.sh.rotation.z = sm("alz", A.alz, dt); AL.sh.rotation.x = sm("alx", A.alx, dt); AL.el.rotation.x = sm("elx", A.elx, dt); AL.el.rotation.z = sm("elz", A.elz, dt);
      AR.sh.rotation.z = sm("arz", A.arz, dt); AR.sh.rotation.x = sm("arx", A.arx, dt); AR.el.rotation.x = sm("erx", A.erx, dt); AR.el.rotation.z = sm("erz", A.erz, dt);
      head.rotation.x = sm("hx", A.hx, dt); head.rotation.y = sm("hy", A.hy, dt); head.rotation.z = sm("hz", A.hz, dt);
      var mo = sm("mo", A.mo, dt, 22), mw = sm("mw", A.mw, dt);
      mIn.scale.set(mw, 0.18 + mo * 0.55, 0.35); teeth.visible = mo > 0.3; tongue.visible = mo > 0.45;
      var ey = sm("eye", A.eye, dt, 30); EL.scale.y = ey; ER.scale.y = ey;
      BL.rotation.z = sm("bl", A.bl, dt); BR.rotation.z = sm("br", A.br, dt);
      BL.position.y = hc + 0.41 + sm("bly", A.bly, dt); BR.position.y = hc + 0.41 + sm("bry", A.bry, dt);
      for (var q = 0; q < SQ.length; q++) { var tw = 0.5 + 0.5 * Math.sin(t * 4 + sqm[q]); SQ[q].material.color.setRGB(1, 0.85 + 0.15 * tw, 0.45 + 0.55 * tw); SQ[q].scale.setScalar(0.7 + tw * 0.6); }
      shadow.scale.set(1 - body.position.y * 0.3, 0.45 - body.position.y * 0.1, 1);
      R.render(scene, cam);
    }
    requestAnimationFrame(frame);
    return true;
  }
  window.Dessie3D = { mount: mount };
})();
