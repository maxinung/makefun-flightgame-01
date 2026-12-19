/* SKYPOST AURELIA — physics.js
   A forgiving arcade flight model with real feel: throttle-driven speed,
   bank-to-turn, pitch that trades height for speed, and a gentle stall
   that drops the nose when you get too slow. Keyboard + mouse steering. */
"use strict";

SP.newFlightState = function (route) {
  return {
    pos: new THREE.Vector3(route.start.x, route.start.y, route.start.z),
    heading: route.start.heading,   /* 0 = north (-Z), clockwise from above */
    pitch: 0, bank: 0,
    speed: 40,                      /* world units per second */
    throttle: 0.68,
    fuel: route.fuel, hull: 100,
    score: 0, ringsDone: 0, balloonsGot: 0,
    time: 0, stalled: false, inStorm: false,
    landed: false, dead: false, deathReason: ""
  };
};

/* input snapshot filled by listeners in main.js */
SP.input = {
  keys: {}, mouseX: 0, mouseY: 0, mouseActive: false, wheelDelta: 0
};

SP.stepFlight = function (st, dt, storms) {
  var inp = SP.input, k = inp.keys;

  /* ---- throttle: Shift/R up, F down, or the mouse wheel ---- */
  if (k["ShiftLeft"] || k["ShiftRight"] || k["KeyR"]) st.throttle += dt * 0.55;
  if (k["KeyF"]) st.throttle -= dt * 0.55;
  if (inp.wheelDelta) { st.throttle -= inp.wheelDelta * 0.0009; inp.wheelDelta = 0; }
  st.throttle = SP.clamp(st.throttle, 0, 1);

  /* ---- steering targets from keys, else from mouse position ---- */
  var bankTarget = 0, pitchTarget = 0, keySteer = false;
  if (k["KeyA"] || k["ArrowLeft"])  { bankTarget = -0.95; keySteer = true; }
  if (k["KeyD"] || k["ArrowRight"]) { bankTarget = 0.95;  keySteer = true; }
  if (k["KeyW"] || k["ArrowUp"])    { pitchTarget = 0.42; keySteer = true; }
  if (k["KeyS"] || k["ArrowDown"])  { pitchTarget = -0.46; keySteer = true; }
  if (!keySteer && inp.mouseActive) {
    if (Math.abs(inp.mouseX) > 0.07) bankTarget = SP.clamp(inp.mouseX * 1.25, -1.0, 1.0);
    if (Math.abs(inp.mouseY) > 0.07) pitchTarget = SP.clamp(-inp.mouseY * 0.55, -0.5, 0.45);
  }

  /* control authority grows with airspeed; sluggish when slow */
  var authority = SP.clamp(st.speed / 46, 0.35, 1.25);
  st.bank += (bankTarget - st.bank) * Math.min(1, dt * 3.4 * authority);
  st.pitch += (pitchTarget - st.pitch) * Math.min(1, dt * 2.6 * authority);

  /* banked wings turn the nose; faster flight turns wider */
  st.heading += Math.tan(st.bank) * 9.8 / Math.max(st.speed, 16) * dt * 2.55;

  /* ---- speed: engine thrust vs drag, gravity along the flight path ---- */
  var thrustSpeed = 16 + st.throttle * 50;          /* 16..66 u/s */
  st.speed += (thrustSpeed - st.speed) * dt * 0.45;
  st.speed -= Math.sin(st.pitch) * 21 * dt;         /* climb bleeds, dive gains */
  st.speed = SP.clamp(st.speed, 9, 86);

  /* ---- stall: too slow and the nose drops until speed returns ---- */
  st.stalled = st.speed < 25 && !st.landed;
  if (st.stalled) {
    st.pitch += (-0.52 - st.pitch) * Math.min(1, dt * 2.2);
    st.bank += Math.sin(st.time * 7) * dt * 0.55;   /* wing rock */
  }

  /* ---- integrate position along the nose ---- */
  var cp = Math.cos(st.pitch);
  var vx = Math.sin(st.heading) * cp * st.speed;
  var vy = Math.sin(st.pitch) * st.speed;
  var vz = -Math.cos(st.heading) * cp * st.speed;
  if (st.stalled) vy -= (25 - st.speed) * 0.55;     /* sink */
  st.pos.x += vx * dt;
  st.pos.y += vy * dt;
  st.pos.z += vz * dt;
  st.verticalSpeed = vy;

  /* soft ceiling + world edge: nudge the nose back toward the islands */
  if (st.pos.y > 265) st.pos.y = 265;
  var edge = Math.sqrt(st.pos.x * st.pos.x + st.pos.z * st.pos.z);
  st.outOfBounds = edge > 980;

  /* ---- fuel burn follows throttle ---- */
  st.fuel -= dt * (0.32 + st.throttle * 1.05);
  st.time += dt;

  /* ---- storm cells: turbulence, drag and slow hull wear ---- */
  st.inStorm = false;
  for (var i = 0; i < storms.length; i++) {
    var s = storms[i];
    var dx = st.pos.x - s.x, dz = st.pos.z - s.z;
    if (dx * dx + dz * dz < s.radius * s.radius && st.pos.y < 150) {
      st.inStorm = true;
      st.bank += Math.sin(st.time * 11 + i * 2) * dt * 1.5;
      st.pitch += Math.cos(st.time * 9.3 + i) * dt * 0.85;
      st.pos.y += Math.sin(st.time * 13) * dt * 7;
      st.speed -= dt * 2.4;
      st.hull -= dt * 2.6;
    }
  }
};

/* heading of the nose as a unit vector (for camera + ring checks) */
SP.forwardOf = function (st) {
  var cp = Math.cos(st.pitch);
  return new THREE.Vector3(
    Math.sin(st.heading) * cp, Math.sin(st.pitch), -Math.cos(st.heading) * cp);
};
