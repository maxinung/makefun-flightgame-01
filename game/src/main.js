/* SKYPOST AURELIA — main.js
   Game glue: title / flying / result states, route setup, ring and
   balloon pickups, terrain collision and the Port Aurelia landing,
   chase camera, input listeners and the render loop.
   A ?pose=cover|title|storm|result query freezes a scenic moment
   (used for the store screenshots; the render is the real game). */
"use strict";

(function () {
  var view = SP.initScene(document.getElementById("gl"));
  var scene = view.scene, camera = view.camera;
  SP.buildTerrain(scene);
  var planeParts = SP.buildPlane();
  var plane = planeParts.group;
  scene.add(plane);
  SP.hud.init();

  var mode = "title";              /* title | flying | result */
  var routeIndex = 0;
  var st = null;                   /* flight state */
  var rings = [], balloons = [], storms = [];
  var nextRing = 0;
  var camPos = new THREE.Vector3(60, 110, 330);
  var camLook = new THREE.Vector3();
  var shake = 0, hitCooldown = 0, stallBeepAt = 0;
  var titleAngle = 0.6;
  var elapsed = 0;

  var params = new URLSearchParams(window.location.search);
  var pose = params.get("pose");

  /* ---------- route setup / teardown ---------- */
  function clearRoute() {
    rings.forEach(function (r) { scene.remove(r.group); });
    balloons.forEach(function (b) { scene.remove(b.group); });
    storms.forEach(function (s) { scene.remove(s.group); });
    rings = []; balloons = []; storms = [];
  }

  function setupRoute(idx) {
    clearRoute();
    routeIndex = idx;
    var route = SP.ROUTES[idx];
    st = SP.newFlightState(route);
    nextRing = 0;
    route.rings.forEach(function (centre, i) {
      var ring = SP.makeRing(scene, centre, i);
      var next = route.rings[i + 1] || [SP.RUNWAY.x, SP.RUNWAY.y + 30, SP.RUNWAY.z0];
      ring.group.lookAt(next[0], next[1], next[2]);
      rings.push(ring);
    });
    route.balloons.forEach(function (pos) { balloons.push(SP.makeBalloon(scene, pos)); });
    route.storms.forEach(function (s, i) {
      storms.push(SP.makeStorm(scene, s[0], s[1], s[2], 900 + idx * 17 + i * 31));
    });
    placePlane();
    snapCamera();
  }

  function startRoute(idx) {
    SP.audio.unlock();
    SP.audio.click();
    setupRoute(idx);
    mode = "flying";
    SP.screens.clear();
    SP.hud.show();
    SP.hud.toast(SP.ROUTES[idx].name + " — thread the golden rings!", 3);
  }

  function showTitle() {
    mode = "title";
    setupRoute(0);
    /* scenic autopilot circle for the backdrop */
    st.pos.set(90, 92, 210);
    st.heading = -0.4; st.bank = -0.34; st.pitch = 0.02; st.speed = 34;
    st.score = 0; st.ringsDone = 0;
    SP.hud.hide();
    SP.screens.showTitle(startRoute);
  }

  function finish(won, headline, message) {
    mode = "result";
    var bonus = 0;
    if (won) {
      bonus = Math.round(st.fuel * 20 + st.hull * 15 +
        Math.max(0, 1800 - st.time * 6));
      st.score += bonus;
      SP.audio.win();
    } else {
      SP.audio.lose();
    }
    var stars = 0;
    if (won) {
      stars = 1 + (st.hull > 55 ? 1 : 0) +
        ((st.hull > 80 && (st.balloonsGot >= 1 || st.fuel > 32)) ? 1 : 0);
    }
    SP.hud.hide();
    SP.screens.showResult({
      won: won, headline: headline, message: message, stars: stars,
      score: st.score, rings: st.ringsDone, ringsTotal: rings.length,
      balloons: st.balloonsGot, time: st.time, hull: st.hull, fuel: st.fuel
    }, showTitle);
  }

  /* ---------- plane + camera placement ---------- */
  function placePlane() {
    plane.position.copy(st.pos);
    plane.rotation.order = "YXZ";
    plane.rotation.y = -st.heading;
    plane.rotation.x = st.pitch;
    plane.rotation.z = -st.bank;
  }

  function chaseGoal() {
    var fwdH = new THREE.Vector3(Math.sin(st.heading), 0, -Math.cos(st.heading));
    var right = new THREE.Vector3(fwdH.z * -1, 0, fwdH.x); /* starboard */
    var pos = st.pos.clone()
      .addScaledVector(fwdH, -17.5)
      .addScaledVector(right, 4.6)
      .add(new THREE.Vector3(0, 5.4 - st.pitch * 4, 0));
    var look = st.pos.clone()
      .addScaledVector(SP.forwardOf(st), 15)
      .add(new THREE.Vector3(0, 1.1, 0));
    return { pos: pos, look: look };
  }

  function snapCamera() {
    var goal = chaseGoal();
    camPos.copy(goal.pos);
    camLook.copy(goal.look);
    camera.position.copy(camPos);
    camera.lookAt(camLook);
  }

  /* ---------- gameplay checks ---------- */
  function checkPickups() {
    if (nextRing < rings.length) {
      var ring = rings[nextRing];
      if (st.pos.distanceTo(ring.centre) < 10.5) {
        ring.done = true;
        ring.beacon.visible = false;
        ring.gold.color.set(0x35b558);
        ring.gold.emissive.set(0x1d7a38);
        ring.rim.material.color.set(0xc9f2c9);
        st.ringsDone++;
        nextRing++;
        var gained = 500 + Math.round(st.speed * 4);
        st.score += gained;
        SP.audio.ring(st.ringsDone);
        if (nextRing >= rings.length) {
          SP.hud.toast("All rings threaded — land at Port Aurelia!", 3.4);
        } else {
          SP.hud.toast("Ring " + st.ringsDone + "/" + rings.length + "  +" + gained, 2);
        }
      }
    }
    balloons.forEach(function (b) {
      if (!b.taken && st.pos.distanceTo(b.centre) < 12) {
        b.taken = true;
        b.group.visible = false;
        st.balloonsGot++;
        st.score += 750;
        st.fuel = Math.min(110, st.fuel + 9);
        SP.audio.balloon();
        SP.hud.toast("Parcel balloon! +750 · fuel +9", 2.4);
      }
    });
  }

  function checkGround(dt) {
    hitCooldown = Math.max(0, hitCooldown - dt);
    var ground = Math.max(0, SP.heightAt(st.pos.x, st.pos.z));
    var clearance = st.pos.y - ground;
    if (clearance > 3.5) return;

    var R = SP.RUNWAY;
    var overStrip = Math.abs(st.pos.x - R.x) < R.halfWidth + 2 &&
      st.pos.z < R.z0 + 6 && st.pos.z > R.z1 - 6 && ground > 8;
    var aligned = Math.abs(Math.cos(st.heading)) > 0.84;
    var gentle = st.verticalSpeed > -15 && Math.abs(st.bank) < 0.38 &&
      st.pitch > -0.2 && st.speed < 50;

    if (overStrip && aligned && gentle) {
      if (nextRing >= rings.length) {
        st.landed = true;
        st.pos.y = R.y + 3.5;
        placePlane();
        finish(true, "Touchdown at Port Aurelia!",
          "The mail sacks are on the dock and the kettle is on. " +
          "Another route flown the Aurelia way.");
        return;
      }
      if (hitCooldown <= 0) {
        SP.hud.toast("Thread all the rings first, pilot!", 2.6);
        hitCooldown = 1.2;
      }
      st.pos.y = ground + 6.5;
      st.pitch = Math.max(st.pitch, 0.24);
      st.speed = Math.max(st.speed, 40);
      return;
    }

    /* anything else is a crunch: damage scales with how hard you arrive */
    var severity = SP.clamp(
      (-st.verticalSpeed - 6) * 2.4 + Math.max(0, st.speed - 44) * 0.9 +
      (overStrip ? 0 : 9), 6, 78);
    st.hull -= severity;
    shake = Math.min(1.4, severity / 34);
    SP.audio.thud(severity > 34);
    if (st.hull <= 0 || severity >= 72) {
      st.hull = Math.max(0, st.hull);
      finish(false, "Down in the archipelago",
        ground <= 0.1 ? "A very wet arrival. The mail is drying on a beach somewhere."
                      : "The biplane is in a tree, but the pilot is fine and the mail survived.");
      return;
    }
    SP.hud.toast(ground <= 0.1 ? "You clipped the sea! Hull -" + Math.round(severity)
                               : "You clipped the island! Hull -" + Math.round(severity), 2.4);
    st.pos.y = ground + 7;
    st.pitch = Math.max(st.pitch, 0.26);
    st.bank *= 0.4;
    st.speed = Math.max(30, st.speed * 0.74);
    hitCooldown = 1;
  }

  function currentTarget() {
    if (nextRing < rings.length) {
      return { pos: rings[nextRing].centre, label: "Ring " + (nextRing + 1) + " of " + rings.length,
               short: "Next ring" };
    }
    return { pos: new THREE.Vector3(SP.RUNWAY.x, SP.RUNWAY.y + 8, SP.RUNWAY.z0 - 40),
             label: "Port Aurelia runway", short: "Runway" };
  }

  /* ---------- frozen scenic poses for screenshots ---------- */
  function applyPose(name) {
    if (name === "title") {
      showTitle();
      st.pos.set(150, 90, 300);
      st.heading = 0.5; st.bank = -0.3; st.pitch = 0.04; st.speed = 42;
      placePlane();
      /* front-left quarter view, plane right of frame beside the card */
      var fwd = SP.forwardOf(st);
      var right = new THREE.Vector3(-fwd.z, 0, fwd.x);
      camPos.copy(st.pos).addScaledVector(fwd, 21).addScaledVector(right, -13)
        .add(new THREE.Vector3(0, 5.5, 0));
      camLook.copy(st.pos).addScaledVector(right, 15).add(new THREE.Vector3(0, 0.5, 0));
      camera.position.copy(camPos);
      camera.lookAt(camLook);
      return;
    }
    if (name === "result") {
      setupRoute(1);
      mode = "result";
      st.pos.set(0, SP.RUNWAY.y + 3.5, -588);
      st.heading = 0.04; st.bank = 0; st.pitch = 0.01; st.speed = 0;
      st.score = 8450; st.ringsDone = rings.length; nextRing = rings.length;
      st.balloonsGot = 2; st.time = 168; st.hull = 88; st.fuel = 41;
      rings.forEach(function (r) { r.done = true; r.beacon.visible = false; });
      placePlane();
      camPos.set(-26, SP.RUNWAY.y + 16, -534);
      camLook.set(16, SP.RUNWAY.y + 4, -594);
      camera.position.copy(camPos);
      camera.lookAt(camLook);
      SP.hud.hide();
      SP.screens.showResult({
        won: true, headline: "Touchdown at Port Aurelia!", stars: 3,
        message: "The mail sacks are on the dock and the kettle is on. " +
                 "Another route flown the Aurelia way.",
        score: 8450, rings: rings.length, ringsTotal: rings.length,
        balloons: 2, time: 168, hull: 88, fuel: 41
      }, showTitle);
      return;
    }
    /* cover + storm share the flying HUD */
    setupRoute(name === "storm" ? 1 : 0);
    mode = "flying";
    SP.screens.clear();
    SP.hud.show();
    if (name === "cover") {
      st.pos.set(66, 84, 128);
      st.heading = -0.45; st.bank = -0.22; st.pitch = 0.03;
      st.speed = 47; st.throttle = 0.74; st.fuel = 86; st.hull = 100;
      st.score = 1980; st.ringsDone = 2; nextRing = 2;
      [0, 1].forEach(function (i) {
        rings[i].done = true; rings[i].beacon.visible = false;
        rings[i].gold.color.set(0x35b558); rings[i].gold.emissive.set(0x1d7a38);
      });
      SP.hud.toast("Ring 2/6  +688", 9999);
    } else { /* storm: bearing down on the cell over the strait */
      st.pos.set(215, 86, 215);
      st.heading = Math.atan2(130 - 215, -(120 - 215));
      st.bank = 0.24; st.pitch = -0.02;
      st.speed = 44; st.throttle = 0.7; st.fuel = 74; st.hull = 93;
      st.score = 2680; st.ringsDone = 2; nextRing = 2;
      rings[0].done = rings[1].done = true;
      rings[0].beacon.visible = rings[1].beacon.visible = false;
      SP.hud.warn("⚠ STORM CELL — TURBULENCE");
    }
    placePlane();
    snapCamera();
    SP.hud.update(st, rings, nextRing, currentTarget());
  }

  /* ---------- input ---------- */
  window.addEventListener("keydown", function (e) {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].indexOf(e.code) >= 0) {
      e.preventDefault();
    }
    SP.input.keys[e.code] = true;
    SP.audio.unlock();
    if (e.code === "KeyM") SP.audio.setMuted(!SP.audio.isMuted());
    if (mode !== "flying" && ["Digit1", "Digit2", "Digit3"].indexOf(e.code) >= 0) {
      startRoute(parseInt(e.code.slice(-1), 10) - 1);
    }
    if (e.code === "Escape" && mode === "flying") showTitle();
  });
  window.addEventListener("keyup", function (e) { SP.input.keys[e.code] = false; });
  window.addEventListener("mousemove", function (e) {
    SP.input.mouseX = (e.clientX / window.innerWidth) * 2 - 1;
    SP.input.mouseY = (e.clientY / window.innerHeight) * 2 - 1;
    SP.input.mouseActive = true;
  });
  window.addEventListener("wheel", function (e) {
    SP.input.wheelDelta += e.deltaY;
  }, { passive: true });
  window.addEventListener("pointerdown", function () { SP.audio.unlock(); });

  /* ---------- per-frame animation of the living world ---------- */
  function animateWorld(dt) {
    view.updateClouds(elapsed);
    storms.forEach(function (s) {
      SP.updateStorm(s, dt, elapsed);
      if (pose === "storm") {           /* keep the bolt lit for the shot */
        s.boltMat.opacity = 0.98;
        s.bolt.position.set(16, 0, 44);
        s.flash.intensity = 9000;
      }
    });
    rings.forEach(function (ring, i) {
      ring.group.position.y = ring.baseY + Math.sin(elapsed * 1.3 + i * 1.7) * 1.1;
      ring.torus.rotation.z = elapsed * 0.5 + i;
      if (i === nextRing && !ring.done) {
        var pulse = 1 + Math.sin(elapsed * 4.2) * 0.045;
        ring.group.scale.setScalar(pulse);
        ring.beacon.material.opacity = 0.3 + Math.sin(elapsed * 4.2) * 0.1;
        ring.gold.emissiveIntensity = 0.85;
      } else {
        ring.group.scale.setScalar(1);
        ring.beacon.material.opacity = 0.12;
        ring.gold.emissiveIntensity = ring.done ? 0.25 : 0.45;
      }
    });
    balloons.forEach(function (b, i) {
      if (b.taken) return;
      b.group.position.y = b.baseY + Math.sin(elapsed * 0.7 + i * 2.4) * 2.4;
      b.group.rotation.y = elapsed * 0.12 + i;
      b.centre.y = b.group.position.y - 4;
    });
    /* prop blur + scarf flutter follow the throttle */
    var thr = st ? st.throttle : 0.6;
    planeParts.prop.rotation.z -= dt * (7 + thr * 62);
    planeParts.blurDisc.material.opacity = 0.35 + thr * 0.6;
    planeParts.blurDisc.rotation.z += dt * 2.2;
    planeParts.scarfTail.rotation.x = 1.22 + Math.sin(elapsed * 9.5) * 0.16;
    planeParts.scarfTail.rotation.z = Math.sin(elapsed * 7.3) * 0.22;
    /* keep the shadow camera centred on the action */
    view.sun.position.copy(st.pos).add(new THREE.Vector3(420, 520, -560));
    view.sun.target.position.copy(st.pos);
  }

  /* ---------- main loop ---------- */
  var last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    elapsed += dt;
    if (!st) return;

    if (pose) {
      animateWorld(dt);
      if (mode === "flying") SP.hud.update(st, rings, nextRing, currentTarget());
      view.renderer.render(scene, camera);
      return;
    }

    if (mode === "title") {
      /* gentle autopilot circle behind the title card */
      st.heading += dt * 0.14;
      st.bank += (-0.34 - st.bank) * dt * 2;
      st.pos.addScaledVector(SP.forwardOf(st), st.speed * dt);
      st.pos.y = 92 + Math.sin(elapsed * 0.5) * 4;
      placePlane();
      titleAngle += dt * 0.07;
      var orbit = new THREE.Vector3(
        st.pos.x + Math.sin(titleAngle) * 30,
        st.pos.y + 7.5,
        st.pos.z + Math.cos(titleAngle) * 30);
      camPos.lerp(orbit, Math.min(1, dt * 2.2));
      camLook.lerp(st.pos.clone().add(new THREE.Vector3(-9, 0.5, 0)), Math.min(1, dt * 3));
      camera.position.copy(camPos);
      camera.lookAt(camLook);
    } else if (mode === "flying") {
      var steps = dt > 0.034 ? 2 : 1;
      for (var s = 0; s < steps && mode === "flying"; s++) {
        SP.stepFlight(st, dt / steps, storms);
        checkPickups();
        checkGround(dt / steps);
      }
      if (mode === "flying") {
        if (st.fuel <= 0) {
          st.fuel = 0;
          finish(false, "Out of fuel",
            "The engine coughs, sighs, and stops. A fishing boat tows you home.");
        } else if (st.hull <= 0) {
          finish(false, "The hull gave up",
            "Too much storm and scenery. The mail, as ever, survived.");
        }
      }
      placePlane();
      var goal = chaseGoal();
      camPos.lerp(goal.pos, Math.min(1, dt * 3.6));
      camLook.lerp(goal.look, Math.min(1, dt * 5));
      camera.position.copy(camPos);
      if (shake > 0.01 || st.inStorm) {
        var amp = shake * 0.9 + (st.inStorm ? 0.34 : 0);
        camera.position.x += (Math.random() - 0.5) * amp;
        camera.position.y += (Math.random() - 0.5) * amp;
        shake *= Math.pow(0.02, dt);
      }
      camera.lookAt(camLook);

      /* warnings, most urgent first */
      var warning = "";
      if (st.stalled) warning = "⚠ STALL — nose down, add throttle!";
      else if (st.inStorm) warning = "⚠ STORM CELL — TURBULENCE";
      else if (st.fuel < 18) warning = "⚠ LOW FUEL";
      else if (st.hull < 30) warning = "⚠ HULL CRITICAL";
      else if (st.outOfBounds) warning = "⚠ TURN BACK — open ocean ahead";
      SP.hud.warn(warning);
      if (st.stalled && elapsed > stallBeepAt) {
        SP.audio.stallWarn();
        stallBeepAt = elapsed + 1.1;
      }
      SP.hud.update(st, rings, nextRing, currentTarget());
    } else { /* result: slow drift around the parked plane */
      titleAngle += dt * 0.05;
      if (!st.landed) { /* keep the wreck scene calm, camera still */
        camera.position.copy(camPos);
        camera.lookAt(camLook);
      }
    }

    SP.audio.engineUpdate(st.throttle, st.speed, mode === "flying" || mode === "title");
    animateWorld(dt);
    view.renderer.render(scene, camera);
  }

  if (pose) applyPose(pose);
  else showTitle();
  requestAnimationFrame(frame);
})();
