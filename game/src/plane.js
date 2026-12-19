/* SKYPOST AURELIA — plane.js
   The courier biplane, modelled from primitives: glossy orange fuselage
   with a round engine cowling, twin wings on struts with rigging wires,
   spinning prop with a translucent blur disc, big wheel spats, cream
   stripes and a scarfed pilot. Nose points down -Z. */
"use strict";

SP.buildPlane = function () {
  var orange = new THREE.MeshPhysicalMaterial({
    color: 0xff8a14, roughness: 0.22, metalness: 0.05,
    clearcoat: 0.85, clearcoatRoughness: 0.25 });
  var orangeDeep = new THREE.MeshPhysicalMaterial({
    color: 0xe06800, roughness: 0.28, metalness: 0.05,
    clearcoat: 0.8, clearcoatRoughness: 0.3 });
  var cream = new THREE.MeshPhysicalMaterial({
    color: 0xfff3da, roughness: 0.32, metalness: 0.02, clearcoat: 0.6 });
  var darkMetal = new THREE.MeshStandardMaterial({ color: 0x333a42, roughness: 0.45, metalness: 0.75 });
  var steel = new THREE.MeshStandardMaterial({ color: 0xb9c4cc, roughness: 0.28, metalness: 0.9 });
  var leather = new THREE.MeshStandardMaterial({ color: 0x7a4a26, roughness: 0.85 });
  var tyre = new THREE.MeshStandardMaterial({ color: 0x23262a, roughness: 0.95 });

  var plane = new THREE.Group();
  function add(mesh, x, y, z) {
    mesh.position.set(x || 0, y || 0, z || 0);
    mesh.castShadow = true;
    plane.add(mesh);
    return mesh;
  }
  /* a strut/rod stretched between two points */
  function rod(a, b, r, mat, parent) {
    var dir = new THREE.Vector3().subVectors(b, a);
    var len = dir.length();
    var m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 7), mat || orangeDeep);
    m.position.copy(a).addScaledVector(dir, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    m.castShadow = true;
    (parent || plane).add(m);
    return m;
  }
  var V = function (x, y, z) { return new THREE.Vector3(x, y, z); };

  /* ---------- fuselage: lathed, plump at the front, tapering aft ---------- */
  var profile = [
    [0.02, -4.55], [0.85, -4.5], [1.28, -4.15], [1.42, -3.4], [1.38, -2.2],
    [1.30, -0.9], [1.18, 0.4], [1.02, 1.6], [0.80, 2.7], [0.55, 3.7],
    [0.34, 4.5], [0.10, 5.05]
  ].map(function (p) { return new THREE.Vector2(p[0], p[1]); });
  var fuselage = new THREE.Mesh(new THREE.LatheGeometry(profile, 26), orange);
  fuselage.rotation.x = Math.PI / 2;   /* lathe axis Y -> body axis Z, nose -Z */
  fuselage.scale.set(0.94, 1, 1.06);
  add(fuselage, 0, 0, 0);

  /* cream cheatline rings behind the cockpit, like painted stripes */
  [0.95, 1.45].forEach(function (z, i) {
    var ring = new THREE.Mesh(new THREE.TorusGeometry(1.13 - i * 0.09, 0.13, 10, 30), cream);
    ring.scale.set(0.94, 1.06, 1);
    add(ring, 0, 0, z);
  });

  /* ---------- round engine cowling + radial engine face ---------- */
  var cowl = new THREE.Mesh(new THREE.SphereGeometry(1.52, 26, 18), orangeDeep);
  cowl.scale.set(0.98, 1.02, 0.78);
  add(cowl, 0, 0.02, -4.05);
  var cowlLip = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.17, 12, 32), cream);
  add(cowlLip, 0, 0.02, -4.98);
  var engineFace = new THREE.Mesh(new THREE.CircleGeometry(1.1, 26),
    new THREE.MeshStandardMaterial({ color: 0x1d2126, roughness: 0.7, metalness: 0.4 }));
  engineFace.rotation.y = Math.PI;
  add(engineFace, 0, 0.02, -5.02);
  for (var cyl = 0; cyl < 9; cyl++) {           /* radial cylinders */
    var ca = (cyl / 9) * Math.PI * 2;
    var jug = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.62, 0.34), darkMetal);
    jug.position.set(Math.cos(ca) * 0.72, 0.02 + Math.sin(ca) * 0.72, -5.08);
    jug.rotation.z = ca - Math.PI / 2;
    jug.castShadow = true;
    plane.add(jug);
  }
  /* exhaust stub curving out of the cowling's right cheek */
  var exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 1.1, 8), darkMetal);
  exhaust.rotation.set(0.9, 0, -0.7);
  add(exhaust, 1.28, -0.72, -3.7);

  /* ---------- propeller: two blades + translucent blur disc ---------- */
  var prop = new THREE.Group();
  prop.position.set(0, 0.02, -5.42);
  var bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.21, 0.25);
  bladeShape.quadraticCurveTo(-0.34, 1.5, -0.16, 2.62);
  bladeShape.quadraticCurveTo(0, 2.86, 0.17, 2.62);
  bladeShape.quadraticCurveTo(0.32, 1.4, 0.21, 0.25);
  bladeShape.closePath();
  var bladeGeo = new THREE.ExtrudeGeometry(bladeShape,
    { depth: 0.11, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 1 });
  var bladeMat = new THREE.MeshPhysicalMaterial({
    color: 0x8a4d1d, roughness: 0.3, clearcoat: 0.7 });
  [0, Math.PI].forEach(function (rz) {
    var blade = new THREE.Mesh(bladeGeo, bladeMat);
    blade.rotation.z = rz;
    blade.rotation.y = 0.42;                    /* pitch bite */
    blade.castShadow = true;
    prop.add(blade);
    var tip = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.52, 0.2), cream);
    tip.position.set(Math.sin(rz) * -2.48, Math.cos(rz) * 2.48, 0.05);
    tip.rotation.z = rz; tip.rotation.y = 0.42;
    prop.add(tip);
  });
  var spinner = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.05, 18), steel);
  spinner.rotation.x = -Math.PI / 2;
  spinner.position.z = -0.32;
  spinner.castShadow = true;
  prop.add(spinner);
  plane.add(prop);

  /* blur disc: procedural radial-streak alpha texture on a circle */
  var discCanvas = document.createElement("canvas");
  discCanvas.width = discCanvas.height = 256;
  var dctx = discCanvas.getContext("2d");
  var grad = dctx.createRadialGradient(128, 128, 18, 128, 128, 128);
  grad.addColorStop(0, "rgba(210,225,235,0.05)");
  grad.addColorStop(0.55, "rgba(200,218,232,0.20)");
  grad.addColorStop(0.88, "rgba(235,242,248,0.42)");
  grad.addColorStop(0.97, "rgba(255,214,120,0.55)");
  grad.addColorStop(1, "rgba(255,214,120,0)");
  dctx.fillStyle = grad;
  dctx.fillRect(0, 0, 256, 256);
  dctx.globalCompositeOperation = "destination-out";
  for (var s = 0; s < 46; s++) {                /* carve faint streak gaps */
    dctx.beginPath();
    var sa = Math.random() * Math.PI * 2;
    dctx.arc(128, 128, 40 + Math.random() * 84, sa, sa + 0.1 + Math.random() * 0.35);
    dctx.lineWidth = 3 + Math.random() * 7;
    dctx.strokeStyle = "rgba(0,0,0,0.55)";
    dctx.stroke();
  }
  var blurDisc = new THREE.Mesh(
    new THREE.CircleGeometry(2.95, 40),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(discCanvas), transparent: true,
      side: THREE.DoubleSide, depthWrite: false, opacity: 0.9
    }));
  blurDisc.position.set(0, 0.02, -5.36);
  plane.add(blurDisc);

  /* ---------- wings: rounded planform, extruded with a soft bevel ---------- */
  function wing(span, chord, thick, mat) {
    var r = chord / 2, hx = span / 2 - r;
    var shape = new THREE.Shape();
    shape.moveTo(-hx, -r);
    shape.lineTo(hx, -r);
    shape.absarc(hx, 0, r, -Math.PI / 2, Math.PI / 2, false);
    shape.lineTo(-hx, r);
    shape.absarc(-hx, 0, r, Math.PI / 2, Math.PI * 1.5, false);
    var geo = new THREE.ExtrudeGeometry(shape, {
      depth: thick, bevelEnabled: true, bevelThickness: 0.09,
      bevelSize: 0.09, bevelSegments: 2, curveSegments: 18
    });
    geo.rotateX(-Math.PI / 2);                  /* planform flat, thickness up */
    var m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    return m;
  }
  var upperWing = wing(12.6, 2.25, 0.3, orange);
  add(upperWing, 0, 2.42, -1.55);
  var lowerWing = wing(10.7, 2.0, 0.28, orange);
  add(lowerWing, 0, -0.92, -1.35);

  /* cream sunburst stripes on both wings, near the tips */
  [-1, 1].forEach(function (side) {
    [4.35, 5.15].forEach(function (off, i) {
      var stripe = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.1, 2.05), cream);
      add(stripe, side * off, 2.82, -1.55);
      var stripeLo = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 1.82), cream);
      if (i === 0) add(stripeLo, side * 3.95, -0.52, -1.35);
    });
    /* interplane N-struts */
    var xOut = side * 4.35, xIn = side * 1.75;
    [xIn, xOut].forEach(function (sx) {
      rod(V(sx, -0.72, -2.18), V(sx + side * 0.14, 2.34, -2.32), 0.085);
      rod(V(sx, -0.72, -0.52), V(sx + side * 0.14, 2.34, -0.78), 0.085);
    });
    rod(V(xIn, -0.72, -0.52), V(xOut + side * 0.14, 2.34, -2.32), 0.06);
    /* cabane struts: fuselage shoulders up to the top wing */
    rod(V(side * 0.82, 0.92, -2.5), V(side * 1.5, 2.36, -2.34), 0.08);
    rod(V(side * 0.86, 0.98, -0.75), V(side * 1.5, 2.36, -0.8), 0.08);
  });

  /* rigging wires between the strut bays */
  var wirePts = [];
  [-1, 1].forEach(function (side) {
    var a = side * 1.89, b = side * 4.49;
    wirePts.push(V(a, 2.3, -2.3), V(b, -0.68, -2.18));
    wirePts.push(V(a, -0.68, -2.18), V(b, 2.3, -2.3));
    wirePts.push(V(a, 2.3, -0.8), V(b, -0.68, -0.52));
    wirePts.push(V(a, -0.68, -0.52), V(b, 2.3, -0.8));
  });
  var wires = new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(wirePts),
    new THREE.LineBasicMaterial({ color: 0x4a3421, transparent: true, opacity: 0.75 }));
  plane.add(wires);

  /* ---------- cockpit, windshield, pilot with a fluttering scarf ---------- */
  var cockpitRim = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.16, 10, 24), leather);
  cockpitRim.rotation.x = Math.PI / 2;
  cockpitRim.scale.set(0.92, 1.35, 1);
  add(cockpitRim, 0, 1.18, 0.15);
  var cockpitWell = new THREE.Mesh(new THREE.CircleGeometry(0.78, 22),
    new THREE.MeshStandardMaterial({ color: 0x2a1c10, roughness: 1 }));
  cockpitWell.rotation.x = -Math.PI / 2;
  cockpitWell.scale.set(0.92, 1.35, 1);
  add(cockpitWell, 0, 1.1, 0.15);
  var windshield = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.85),
    new THREE.MeshPhysicalMaterial({ color: 0xcfeefc, roughness: 0.05, metalness: 0,
      transparent: true, opacity: 0.42, side: THREE.DoubleSide }));
  windshield.rotation.x = -0.42;
  add(windshield, 0, 1.62, -0.98);
  var headrest = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), leather);
  headrest.scale.set(0.8, 1, 1.5);
  add(headrest, 0, 1.28, 1.15);

  var pilot = new THREE.Group();
  var torso = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0x1f7d96, roughness: 0.8 }));
  torso.scale.set(1, 1.15, 0.85);
  torso.position.y = 0.1; torso.castShadow = true;
  pilot.add(torso);
  var head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 18, 14),
    new THREE.MeshStandardMaterial({ color: 0xf2b98a, roughness: 0.65 }));
  head.position.y = 0.98; head.castShadow = true;
  pilot.add(head);
  var cap = new THREE.Mesh(new THREE.SphereGeometry(0.5, 18, 12, 0, Math.PI * 2, 0, 1.85), leather);
  cap.position.y = 1.06; cap.rotation.x = -0.18;
  pilot.add(cap);
  var goggleBand = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.09, 8, 20), darkMetal);
  goggleBand.rotation.x = Math.PI / 2 - 0.22;
  goggleBand.position.set(0, 1.12, -0.05);
  pilot.add(goggleBand);
  var scarfMat = new THREE.MeshStandardMaterial({ color: 0xfff3da, roughness: 0.9,
    side: THREE.DoubleSide });
  var scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.15, 8, 18), scarfMat);
  scarfRing.rotation.x = Math.PI / 2;
  scarfRing.position.y = 0.62;
  pilot.add(scarfRing);
  var scarfTail = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 1.7, 1, 6), scarfMat);
  scarfTail.position.set(0.18, 0.55, 0.95);
  scarfTail.rotation.x = 1.25;
  pilot.add(scarfTail);
  pilot.position.set(0, 1.12, 0.28);
  plane.add(pilot);

  /* mail sacks strapped behind the cockpit — this is a post plane */
  var sackMat = new THREE.MeshStandardMaterial({ color: 0xc9a86a, roughness: 0.95 });
  [-0.55, 0.55].forEach(function (sx) {
    var sack = new THREE.Mesh(new THREE.SphereGeometry(0.52, 12, 10), sackMat);
    sack.scale.set(0.85, 0.8, 1.25);
    add(sack, sx, 0.72, 1.85);
  });

  /* ---------- tail feathers with cream rudder flash ---------- */
  var tailplane = wing(4.5, 1.45, 0.18, orange);
  add(tailplane, 0, 0.32, 4.35);
  var finShape = new THREE.Shape();
  finShape.moveTo(-0.75, 0);
  finShape.quadraticCurveTo(-0.7, 1.35, 0.25, 1.62);
  finShape.quadraticCurveTo(0.95, 1.7, 0.98, 0.9);
  finShape.lineTo(0.95, 0);
  finShape.closePath();
  var fin = new THREE.Mesh(new THREE.ExtrudeGeometry(finShape,
    { depth: 0.16, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 1 }),
    orange);
  fin.rotation.y = Math.PI / 2;
  fin.position.set(0.08, 0.3, 4.15);
  fin.castShadow = true;
  plane.add(fin);
  var rudderFlash = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.95, 0.34), cream);
  add(rudderFlash, 0, 1.0, 4.82);

  /* ---------- landing gear: legs, axle, wheels in big orange spats ---------- */
  [-1, 1].forEach(function (side) {
    var axleEnd = V(side * 1.72, -2.62, -2.5);
    rod(V(side * 0.72, -1.05, -3.15), axleEnd, 0.11, orangeDeep);
    rod(V(side * 0.72, -1.05, -1.8), axleEnd, 0.11, orangeDeep);
    rod(V(side * 0.3, -1.28, -2.5), axleEnd, 0.08, orangeDeep);

    var wheel = new THREE.Group();
    var tyreMesh = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.3, 12, 24), tyre);
    tyreMesh.rotation.y = Math.PI / 2;
    tyreMesh.castShadow = true;
    wheel.add(tyreMesh);
    var hub = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.5, 14), steel);
    hub.rotation.z = Math.PI / 2;
    wheel.add(hub);
    wheel.position.copy(axleEnd);
    plane.add(wheel);

    /* spat: a teardrop shell swallowing the top of the wheel */
    var spat = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), orange);
    spat.scale.set(0.42, 0.86, 1.55);
    spat.position.set(side * 1.72, -2.18, -2.42);
    spat.rotation.x = 0.1;
    spat.castShadow = true;
    plane.add(spat);
    var spatFlash = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10), cream);
    spatFlash.scale.set(0.16, 0.62, 1.15);
    spatFlash.position.set(side * 2.1, -2.05, -2.2);
    plane.add(spatFlash);
  });
  rod(V(-1.72, -2.62, -2.5), V(1.72, -2.62, -2.5), 0.09, darkMetal);
  /* tail skid wheel */
  rod(V(0, -0.3, 4.5), V(0, -1.05, 4.72), 0.07, orangeDeep);
  var tailWheel = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.16, 10, 18), tyre);
  tailWheel.rotation.y = Math.PI / 2;
  add(tailWheel, 0, -1.12, 4.76);

  plane.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
  blurDisc.castShadow = false;
  windshield.castShadow = false;

  return { group: plane, prop: prop, blurDisc: blurDisc, scarfTail: scarfTail };
};
