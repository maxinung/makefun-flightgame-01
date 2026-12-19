/* SKYPOST AURELIA — rings.js
   The three mail routes, the golden rings you thread in order, and the
   bonus parcel balloons drifting over the archipelago. */
"use strict";

/* Each route: start pose, ordered ring centres (x, y, z), storm cells,
   parcel balloons, fuel allowance. All routes end at Port Aurelia. */
SP.ROUTES = [
  {
    name: "Morning Post", desc: "6 rings · gentle breeze · learn the ropes",
    start: { x: -40, y: 78, z: 560, heading: 0.1 },
    fuel: 100,
    rings: [
      [-10, 82, 400], [60, 88, 240], [30, 80, 60],
      [-70, 86, -110], [-40, 90, -290], [10, 84, -450]
    ],
    storms: [[-270, -270, 62]],
    balloons: [[90, 96, 150], [-120, 98, -200]]
  },
  {
    name: "Trade-Wind Run", desc: "8 rings · two storm cells · tighter fuel",
    start: { x: 420, y: 86, z: 520, heading: -0.5 },
    fuel: 92,
    rings: [
      [330, 92, 360], [180, 84, 230], [250, 96, 60], [90, 82, -60],
      [-90, 92, -150], [-230, 86, -300], [-140, 94, -440], [5, 86, -470]
    ],
    storms: [[130, 120, 70], [-330, -330, 66]],
    balloons: [[270, 104, 150], [-40, 102, -260], [150, 98, -330]]
  },
  {
    name: "Storm Season Special", desc: "10 rings · three storm cells · fly brave",
    start: { x: -520, y: 92, z: 480, heading: 0.65 },
    fuel: 88,
    rings: [
      [-420, 88, 300], [-260, 98, 400], [-90, 84, 300], [80, 96, 380],
      [240, 86, 250], [330, 98, 60], [180, 84, -110], [-30, 94, -210],
      [-210, 86, -360], [-30, 88, -460]
    ],
    storms: [[-180, 130, 74], [150, 90, 70], [-90, -330, 72]],
    balloons: [[-330, 106, 360], [160, 104, 310], [60, 100, -160], [-300, 100, -470]]
  }
];

/* one golden ring: torus + glowing inner rim + a soft beacon pillar */
SP.makeRing = function (scene, centre, index) {
  var group = new THREE.Group();
  group.position.set(centre[0], centre[1], centre[2]);

  var gold = new THREE.MeshPhysicalMaterial({
    color: 0xffb02e, roughness: 0.18, metalness: 0.55,
    emissive: 0xcc7200, emissiveIntensity: 0.55, clearcoat: 0.6 });
  var torus = new THREE.Mesh(new THREE.TorusGeometry(9, 0.85, 14, 44), gold);
  torus.castShadow = true;
  group.add(torus);

  var rim = new THREE.Mesh(new THREE.TorusGeometry(8.1, 0.3, 10, 40),
    new THREE.MeshBasicMaterial({ color: 0xffe9a8 }));
  group.add(rim);

  /* four little pennant flags so the ring reads as a post checkpoint */
  var flagCols = [0xe03a2a, 0x1d8fe0, 0x35b558, 0xfff3da];
  for (var f = 0; f < 4; f++) {
    var a = f * Math.PI / 2 + Math.PI / 4;
    var flag = new THREE.Mesh(new THREE.ConeGeometry(1.05, 2.6, 4),
      new THREE.MeshStandardMaterial({ color: flagCols[f], roughness: 0.7, flatShading: true }));
    flag.position.set(Math.cos(a) * 9.6, Math.sin(a) * 9.6, 0);
    flag.rotation.z = a - Math.PI / 2;
    group.add(flag);
  }

  var beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 1.8, centre[1], 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffb02e, transparent: true, opacity: 0.16,
      side: THREE.DoubleSide, depthWrite: false }));
  beacon.position.y = -centre[1] / 2;
  group.add(beacon);

  scene.add(group);
  return {
    group: group, torus: torus, rim: rim, beacon: beacon, gold: gold,
    centre: new THREE.Vector3(centre[0], centre[1], centre[2]),
    index: index, done: false, baseY: centre[1]
  };
};

/* parcel balloon: striped envelope, basket and a bonus parcel */
SP.makeBalloon = function (scene, pos) {
  var group = new THREE.Group();
  group.position.set(pos[0], pos[1], pos[2]);

  var canvas = document.createElement("canvas");
  canvas.width = 256; canvas.height = 128;
  var ctx = canvas.getContext("2d");
  var stripes = ["#e03a2a", "#fff3da", "#f59e1b", "#fff3da"];
  for (var s = 0; s < 8; s++) {
    ctx.fillStyle = stripes[s % 4];
    ctx.fillRect(s * 32, 0, 32, 128);
  }
  ctx.fillStyle = "rgba(120,40,0,0.25)";
  ctx.fillRect(0, 104, 256, 24);
  var envelope = new THREE.Mesh(new THREE.SphereGeometry(6.4, 24, 18),
    new THREE.MeshPhysicalMaterial({
      map: new THREE.CanvasTexture(canvas), roughness: 0.35, clearcoat: 0.55 }));
  envelope.scale.y = 1.12;
  envelope.castShadow = true;
  group.add(envelope);

  var basket = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.6, 3.2),
    new THREE.MeshStandardMaterial({ color: 0x9a6a38, roughness: 0.95 }));
  basket.position.y = -9.6;
  basket.castShadow = true;
  group.add(basket);
  var parcel = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.7, 2.1),
    new THREE.MeshStandardMaterial({ color: 0xd9b878, roughness: 0.9 }));
  parcel.position.y = -7.4;
  group.add(parcel);
  var ribbon = new THREE.Mesh(new THREE.BoxGeometry(2.24, 1.84, 0.5),
    new THREE.MeshStandardMaterial({ color: 0xe03a2a, roughness: 0.7 }));
  ribbon.position.y = -7.4;
  group.add(ribbon);

  var ropeMat = new THREE.LineBasicMaterial({ color: 0x5a4028 });
  var ropePts = [];
  [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]].forEach(function (c) {
    ropePts.push(new THREE.Vector3(c[0] * 2.2, -5.2, c[1] * 2.2),
                 new THREE.Vector3(c[0], -8.4, c[1]));
  });
  group.add(new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(ropePts), ropeMat));

  scene.add(group);
  return { group: group, baseY: pos[1], taken: false,
           centre: new THREE.Vector3(pos[0], pos[1] - 4, pos[2]) };
};
