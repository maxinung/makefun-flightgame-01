/* SKYPOST AURELIA — terrain.js
   The Aurelia archipelago: a heightfield of lush low-poly islands with
   sandy beaches and brown cliffs, blob trees, foam rings, and the
   Port Aurelia runway strip you must land on to finish a route. */
"use strict";

/* island table: centre, radius, peak height, shape seed.
   Port Aurelia (index 0) is flattened into a plateau for the runway. */
SP.ISLANDS = [
  { x: 0,    z: -600, r: 165, h: 30, seed: 11, name: "Port Aurelia", port: true },
  { x: -330, z: -430, r: 120, h: 44, seed: 23, name: "Kestrel Isle" },
  { x: 300,  z: -360, r: 105, h: 38, seed: 37, name: "Palm Cay" },
  { x: -140, z: -170, r: 92,  h: 34, seed: 41, name: "Mango Rock" },
  { x: 210,  z: -90,  r: 118, h: 48, seed: 53, name: "Verdant Peak" },
  { x: -420, z: 60,   r: 130, h: 40, seed: 67, name: "Westreach" },
  { x: 40,   z: 130,  r: 96,  h: 30, seed: 71, name: "Turtle Atoll" },
  { x: 430,  z: 190,  r: 122, h: 42, seed: 83, name: "Sunrise Isle" },
  { x: -210, z: 380,  r: 112, h: 36, seed: 97, name: "South Garden" },
  { x: 250,  z: 460,  r: 100, h: 33, seed: 103, name: "Coral Point" },
  { x: -560, z: -210, r: 96,  h: 36, seed: 113, name: "Far Lantern" },
  { x: 580,  z: -120, r: 90,  h: 31, seed: 127, name: "East Watch" },
  { x: -60,  z: 640,  r: 120, h: 39, seed: 131, name: "Home Field" },
  { x: 620,  z: 430,  r: 84,  h: 28, seed: 139, name: "Little Pearl" },
  { x: -640, z: 330,  r: 88,  h: 30, seed: 149, name: "Dusk Rock" }
];

/* runway strip on Port Aurelia, running north (-Z), touchdown zone marked */
SP.RUNWAY = { x: 0, z0: -505, z1: -695, halfWidth: 13, y: 15.2 };

/* smooth value noise from a hash, for lumpy island silhouettes */
function hashNoise(x, z, seed) {
  var xi = Math.floor(x), zi = Math.floor(z);
  var xf = x - xi, zf = z - zi;
  function h(a, b) {
    var n = Math.sin(a * 127.1 + b * 311.7 + seed * 74.7) * 43758.5453;
    return n - Math.floor(n);
  }
  var u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  return SP.lerp(SP.lerp(h(xi, zi), h(xi + 1, zi), u),
                 SP.lerp(h(xi, zi + 1), h(xi + 1, zi + 1), u), v);
}

/* ground height anywhere on the map (sea floor is negative) */
SP.heightAt = function (x, z) {
  var best = -7;
  for (var i = 0; i < SP.ISLANDS.length; i++) {
    var isl = SP.ISLANDS[i];
    var dx = x - isl.x, dz = z - isl.z;
    var d = Math.sqrt(dx * dx + dz * dz) / isl.r;
    if (d > 1.45) continue;
    /* wobbly coastline */
    var wob = 0.82 + 0.36 * hashNoise(x * 0.011, z * 0.011, isl.seed);
    var t = SP.clamp(1 - d / wob, 0, 1);
    var dome = Math.pow(t, 1.35);
    var lump = 0.72 + 0.55 * hashNoise(x * 0.02, z * 0.02, isl.seed + 5);
    var h = isl.h * dome * lump - 6 * (1 - t);
    if (isl.port) {
      /* flatten the middle into the airfield plateau, keep green hills
         around the edges so the port still reads as an island */
      var flat = SP.smooth(0.95, 0.45, d);
      h = SP.lerp(h, SP.RUNWAY.y - 0.4, flat * 0.92);
      /* carve the strip itself perfectly level */
      var inStrip = SP.smooth(SP.RUNWAY.halfWidth + 26, SP.RUNWAY.halfWidth + 4,
                              Math.abs(x - SP.RUNWAY.x)) *
                    SP.smooth(60, 18, Math.max(SP.RUNWAY.z1 - 30 - z, z - (SP.RUNWAY.z0 + 30)));
      h = SP.lerp(h, SP.RUNWAY.y - 0.4, SP.clamp(inStrip, 0, 1));
    }
    if (h > best) best = h;
  }
  return best;
};

SP.buildTerrain = function (scene) {
  var SIZE = 1900, SEG = 168;
  var geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  var posAttr = geo.attributes.position;
  var colors = new Float32Array(posAttr.count * 3);
  var cSand = new THREE.Color(0xf2d492), cGrassA = new THREE.Color(0x58b34c),
      cGrassB = new THREE.Color(0x2e8b3e), cLush = new THREE.Color(0x7cc24e),
      cCliff = new THREE.Color(0x9a6a44), cRock = new THREE.Color(0x7d7468),
      cSeaBed = new THREE.Color(0x2e8fa8), tmp = new THREE.Color();

  for (var i = 0; i < posAttr.count; i++) {
    var x = posAttr.getX(i), z = posAttr.getZ(i);
    var h = SP.heightAt(x, z);
    posAttr.setY(i, h);
  }
  geo.computeVertexNormals();
  var nrm = geo.attributes.normal;
  for (var j = 0; j < posAttr.count; j++) {
    var vx = posAttr.getX(j), vy = posAttr.getY(j), vz = posAttr.getZ(j);
    var slope = 1 - nrm.getY(j);
    var n = hashNoise(vx * 0.05, vz * 0.05, 7);
    if (vy < 0.4) tmp.copy(cSeaBed).lerp(cSand, SP.smooth(-4, 0.4, vy));
    else if (vy < 2.6) tmp.copy(cSand);
    else {
      tmp.copy(cGrassA).lerp(cGrassB, n).lerp(cLush, SP.smooth(16, 34, vy) * 0.5);
      tmp.lerp(cSand, SP.smooth(4.2, 2.4, vy) * 0.65);
    }
    if (slope > 0.30) tmp.lerp(cCliff, SP.smooth(0.30, 0.55, slope));
    if (vy > 36 && slope > 0.2) tmp.lerp(cRock, 0.45);
    colors[j * 3] = tmp.r; colors[j * 3 + 1] = tmp.g; colors[j * 3 + 2] = tmp.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  var land = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.95, metalness: 0, flatShading: true
  }));
  land.receiveShadow = true;
  scene.add(land);

  /* foam collars where the sea meets each beach */
  var foamMat = new THREE.MeshBasicMaterial({
    color: 0xffffff, transparent: true, opacity: 0.34, depthWrite: false
  });
  SP.ISLANDS.forEach(function (isl) {
    var foam = new THREE.Mesh(
      new THREE.RingGeometry(isl.r * 0.86, isl.r * 1.02, 42), foamMat);
    foam.rotation.x = -Math.PI / 2;
    foam.position.set(isl.x, 0.32, isl.z);
    scene.add(foam);
  });

  SP.scatterTrees(scene);
  SP.buildPort(scene);
};

/* instanced blob trees + pines over every green slope */
SP.scatterTrees = function (scene) {
  var rand = SP.rng(777);
  var spots = [];
  SP.ISLANDS.forEach(function (isl) {
    var want = Math.floor(isl.r * 0.85);
    for (var i = 0; i < want * 3 && spots.length < 2400; i++) {
      var a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * isl.r * 0.92;
      var x = isl.x + Math.cos(a) * d, z = isl.z + Math.sin(a) * d;
      var h = SP.heightAt(x, z);
      if (h < 3 || h > isl.h * 0.86) continue;
      if (isl.port && Math.abs(x - SP.RUNWAY.x) < 34 &&
          z < SP.RUNWAY.z0 + 46 && z > SP.RUNWAY.z1 - 46) continue; /* keep strip clear */
      var slope = Math.abs(SP.heightAt(x + 3, z) - h) + Math.abs(SP.heightAt(x, z + 3) - h);
      if (slope > 3.4) continue;
      spots.push({ x: x, y: h, z: z, s: 0.8 + rand() * 0.9, pine: rand() < 0.34, tone: rand() });
      if (spots.filter(function (s) { return s.isl === isl; }).length > want) break;
      spots[spots.length - 1].isl = isl;
    }
  });

  var trunk = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.32, 0.5, 2.6, 6),
    new THREE.MeshStandardMaterial({ color: 0x7a4a28, roughness: 1 }), spots.length);
  var blob = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(2.5, 1),
    new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), spots.length);
  var pine = new THREE.InstancedMesh(
    new THREE.ConeGeometry(2.1, 6.4, 7),
    new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), spots.length);
  trunk.castShadow = blob.castShadow = pine.castShadow = true;

  var dummy = new THREE.Object3D();
  var cA = new THREE.Color(0x2f9e44), cB = new THREE.Color(0x74c94e),
      cPine = new THREE.Color(0x1f7a4d), col = new THREE.Color();
  var bi = 0, pi = 0;
  spots.forEach(function (s, idx) {
    dummy.rotation.set(0, s.tone * 6.28, 0);
    dummy.position.set(s.x, s.y + 1.2 * s.s, s.z);
    dummy.scale.setScalar(s.s);
    dummy.updateMatrix();
    trunk.setMatrixAt(idx, dummy.matrix);
    if (s.pine) {
      dummy.position.y = s.y + (2.4 + 3.0) * s.s;
      dummy.updateMatrix();
      pine.setMatrixAt(pi, dummy.matrix);
      pine.setColorAt(pi, col.copy(cPine).offsetHSL(0, 0, (s.tone - 0.5) * 0.07));
      pi++;
    } else {
      dummy.position.y = s.y + 4.1 * s.s;
      dummy.scale.set(s.s, s.s * 0.88, s.s);
      dummy.updateMatrix();
      blob.setMatrixAt(bi, dummy.matrix);
      blob.setColorAt(bi, col.copy(cA).lerp(cB, s.tone));
      bi++;
    }
  });
  blob.count = bi; pine.count = pi;
  scene.add(trunk); scene.add(blob); scene.add(pine);
};

/* Port Aurelia: asphalt strip, threshold stripes, hangar, tower, windsock */
SP.buildPort = function (scene) {
  var R = SP.RUNWAY;
  var group = new THREE.Group();
  var len = R.z0 - R.z1, midZ = (R.z0 + R.z1) / 2;

  var strip = new THREE.Mesh(
    new THREE.BoxGeometry(R.halfWidth * 2, 0.5, len),
    new THREE.MeshStandardMaterial({ color: 0x3c4652, roughness: 0.92 }));
  strip.position.set(R.x, R.y - 0.25, midZ);
  strip.receiveShadow = true;
  group.add(strip);

  var paintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  var goldMat = new THREE.MeshBasicMaterial({ color: 0xffc93c });
  /* centreline dashes */
  for (var z = R.z0 - 12; z > R.z1 + 10; z -= 22) {
    var dash = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 9), paintMat);
    dash.position.set(R.x, R.y + 0.06, z);
    group.add(dash);
  }
  /* edge lines + touchdown chevrons at the south threshold */
  [-1, 1].forEach(function (side) {
    var edge = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, len - 4), paintMat);
    edge.position.set(R.x + side * (R.halfWidth - 1.2), R.y + 0.06, midZ);
    group.add(edge);
  });
  for (var c = -2; c <= 2; c++) {
    var chev = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 13), goldMat);
    chev.position.set(R.x + c * 4.6, R.y + 0.07, R.z0 - 14);
    group.add(chev);
  }

  /* approach beacons: two rows of glowing amber lamps guiding you in */
  var lampMat = new THREE.MeshStandardMaterial({
    color: 0xffb02e, emissive: 0xff9500, emissiveIntensity: 2.2 });
  var lampGeo = new THREE.SphereGeometry(0.85, 10, 8);
  for (var lz = R.z0 + 58; lz >= R.z1 + 8; lz -= 31) {
    [-1, 1].forEach(function (side) {
      var lamp = new THREE.Mesh(lampGeo, lampMat);
      lamp.position.set(R.x + side * (R.halfWidth + 3.4), R.y + 1.1, lz);
      group.add(lamp);
      var post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.1, 5),
        new THREE.MeshStandardMaterial({ color: 0x555f6a, roughness: 0.8 }));
      post.position.set(lamp.position.x, R.y + 0.55, lz);
      group.add(post);
    });
  }

  /* hangar with a curved orange roof + cream walls */
  var hangar = new THREE.Group();
  var walls = new THREE.Mesh(new THREE.BoxGeometry(30, 11, 22),
    new THREE.MeshStandardMaterial({ color: 0xfff2dc, roughness: 0.85 }));
  walls.position.y = 5.5; walls.castShadow = walls.receiveShadow = true;
  hangar.add(walls);
  var roof = new THREE.Mesh(
    new THREE.CylinderGeometry(12.5, 12.5, 31, 18, 1, false, 0, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0xf07d0a, roughness: 0.4, side: THREE.DoubleSide }));
  roof.rotation.z = Math.PI / 2; roof.rotation.y = Math.PI / 2;
  roof.position.y = 11; roof.castShadow = true;
  hangar.add(roof);
  var door = new THREE.Mesh(new THREE.BoxGeometry(18, 9, 0.6),
    new THREE.MeshStandardMaterial({ color: 0x2e6d96, roughness: 0.6 }));
  door.position.set(0, 4.5, -11.2);
  hangar.add(door);
  hangar.position.set(46, SP.heightAt(46, -585), -585);
  group.add(hangar);

  /* control tower with a glass cab */
  var tower = new THREE.Group();
  var shaft = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4.4, 24, 10),
    new THREE.MeshStandardMaterial({ color: 0xfff2dc, roughness: 0.85 }));
  shaft.position.y = 12; shaft.castShadow = true;
  tower.add(shaft);
  var cab = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 4.6, 5, 10),
    new THREE.MeshPhysicalMaterial({ color: 0x9fd8f2, roughness: 0.08, metalness: 0.1,
      transparent: true, opacity: 0.82 }));
  cab.position.y = 26.5;
  tower.add(cab);
  var capTop = new THREE.Mesh(new THREE.ConeGeometry(6.6, 3.4, 10),
    new THREE.MeshStandardMaterial({ color: 0xf07d0a, roughness: 0.45 }));
  capTop.position.y = 30.6; capTop.castShadow = true;
  tower.add(capTop);
  tower.position.set(-42, SP.heightAt(-42, -548), -548);
  group.add(tower);

  /* little harbour houses with terracotta roofs */
  var rand = SP.rng(4242);
  var wallCols = [0xfff2dc, 0xffe3c2, 0xdff2ff, 0xffe9ec];
  for (var i = 0; i < 14; i++) {
    var hx = (rand() < 0.5 ? -1 : 1) * (38 + rand() * 62);
    var hz = -520 - rand() * 150;
    var hy = SP.heightAt(hx, hz);
    if (hy < 3) continue;
    var house = new THREE.Group();
    var w = 7 + rand() * 5, dpt = 7 + rand() * 5, hgt = 4.5 + rand() * 3;
    var body = new THREE.Mesh(new THREE.BoxGeometry(w, hgt, dpt),
      new THREE.MeshStandardMaterial({ color: wallCols[i % 4], roughness: 0.9 }));
    body.position.y = hgt / 2; body.castShadow = body.receiveShadow = true;
    house.add(body);
    var hroof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, dpt) * 0.78, 3.4, 4),
      new THREE.MeshStandardMaterial({ color: 0xc8542e, roughness: 0.8, flatShading: true }));
    hroof.position.y = hgt + 1.7; hroof.rotation.y = Math.PI / 4;
    hroof.castShadow = true;
    house.add(hroof);
    house.position.set(hx, hy - 0.3, hz);
    house.rotation.y = rand() * 0.8 - 0.4;
    group.add(house);
  }

  scene.add(group);
  return group;
};
