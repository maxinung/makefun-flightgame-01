/* SKYPOST AURELIA — scene.js
   Renderer, gradient sky dome with a warm sun, lights, sparkling sea,
   fluffy instanced clouds, snowy far mountains and the storm cells.
   Everything is procedural; no external assets. */
"use strict";
var SP = window.SP = window.SP || {};

/* tiny deterministic random so the archipelago looks the same every load */
SP.rng = function (seed) {
  var s = seed >>> 0;
  return function () {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
};
SP.clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
SP.lerp = function (a, b, t) { return a + (b - a) * t; };
SP.smooth = function (a, b, v) {
  var t = SP.clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

SP.initScene = function (canvas) {
  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;

  var scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xcfe9f7, 520, 2700);
  var camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.5, 5200);

  /* ---- gradient sky dome + golden sun glow (own shader) ---- */
  var sky = new THREE.Mesh(
    new THREE.SphereGeometry(3400, 24, 14),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        sunDir: { value: new THREE.Vector3(0.55, 0.42, -0.72).normalize() }
      },
      vertexShader:
        "varying vec3 vDir;" +
        "void main(){ vDir = normalize(position);" +
        " gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader:
        "varying vec3 vDir; uniform vec3 sunDir;" +
        "void main(){" +
        " float h = clamp(vDir.y, -0.08, 1.0);" +
        " vec3 horizon = vec3(0.99, 0.90, 0.74);" +
        " vec3 mid     = vec3(0.55, 0.80, 0.97);" +
        " vec3 zenith  = vec3(0.16, 0.48, 0.90);" +
        " vec3 col = mix(horizon, mid, smoothstep(0.0, 0.24, h));" +
        " col = mix(col, zenith, smoothstep(0.22, 0.78, h));" +
        " float s = max(dot(normalize(vDir), sunDir), 0.0);" +
        " col += vec3(1.0, 0.72, 0.34) * pow(s, 160.0) * 1.15;" +  /* sun disc */
        " col += vec3(1.0, 0.80, 0.48) * pow(s, 7.0) * 0.30;" +    /* warm halo */
        " gl_FragColor = vec4(col, 1.0); }"
    })
  );
  scene.add(sky);

  /* ---- lights: warm sun + sky/ground hemisphere bounce ---- */
  var sun = new THREE.DirectionalLight(0xffe2b0, 3.1);
  sun.position.set(420, 520, -560);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -190; sun.shadow.camera.right = 190;
  sun.shadow.camera.top = 190; sun.shadow.camera.bottom = -190;
  sun.shadow.camera.near = 40; sun.shadow.camera.far = 1600;
  sun.shadow.bias = -0.0006;
  scene.add(sun); scene.add(sun.target);
  scene.add(new THREE.HemisphereLight(0xbfe3ff, 0x5d8a52, 1.05));
  var fill = new THREE.DirectionalLight(0xa8d4ff, 0.5);
  fill.position.set(-380, 240, 420);
  scene.add(fill);

  /* ---- turquoise sea with a sun-glitter specular path ---- */
  var sea = new THREE.Mesh(
    new THREE.CircleGeometry(3200, 48),
    new THREE.MeshPhongMaterial({
      color: 0x1493b8, specular: 0x8fc8de, shininess: 340,
      transparent: true, opacity: 0.96
    })
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = 0;
  sea.receiveShadow = true;
  scene.add(sea);

  /* a second, lighter shallow-water disc gives the lagoon tint near shore */
  var lagoon = new THREE.Mesh(
    new THREE.CircleGeometry(1050, 40),
    new THREE.MeshPhongMaterial({
      color: 0x2fc4c9, specular: 0xe8fbff, shininess: 240,
      transparent: true, opacity: 0.16, depthWrite: false
    })
  );
  lagoon.rotation.x = -Math.PI / 2;
  lagoon.position.y = 0.22;
  scene.add(lagoon);

  /* ---- fluffy clouds: one InstancedMesh of squashed spheres ---- */
  var rand = SP.rng(20261219);
  var puffGeo = new THREE.SphereGeometry(1, 14, 10);
  var puffMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 1, metalness: 0,
    emissive: 0xc3d5e6, emissiveIntensity: 0.66,
    transparent: true, opacity: 0.96
  });
  var clouds = [];
  var puffCount = 0;
  for (var c = 0; c < 46; c++) {
    var cx = (rand() - 0.5) * 2600, cz = (rand() - 0.5) * 2600;
    if (Math.abs(cx) < 260 && Math.abs(cz) < 260) cx += 420; /* keep spawn clear */
    var cy = 155 + rand() * 125, base = 15 + rand() * 22;
    var puffs = [];
    var n = 7 + Math.floor(rand() * 6);
    for (var p = 0; p < n; p++) {
      puffs.push({
        x: (rand() - 0.5) * base * 2.7,
        y: (rand() - 0.5) * base * 0.95 + (p === 0 ? base * 0.34 : 0),
        z: (rand() - 0.5) * base * 1.5,
        s: base * (0.5 + rand() * 0.72)
      });
    }
    clouds.push({ x: cx, y: cy, z: cz, puffs: puffs, drift: 1.2 + rand() * 2.2 });
    puffCount += puffs.length;
  }
  var cloudMesh = new THREE.InstancedMesh(puffGeo, puffMat, puffCount);
  cloudMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  cloudMesh.frustumCulled = false;
  scene.add(cloudMesh);

  var dummy = new THREE.Object3D();
  function updateClouds(t) {
    var i = 0;
    for (var c = 0; c < clouds.length; c++) {
      var cl = clouds[c];
      var ox = ((cl.x + t * cl.drift + 1500) % 3000) - 1500;
      for (var p = 0; p < cl.puffs.length; p++) {
        var pf = cl.puffs[p];
        dummy.position.set(ox + pf.x, cl.y + pf.y, cl.z + pf.z);
        dummy.scale.set(pf.s * 1.28, pf.s * 0.82, pf.s);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        cloudMesh.setMatrixAt(i++, dummy.matrix);
      }
    }
    cloudMesh.instanceMatrix.needsUpdate = true;
  }
  updateClouds(0);

  /* ---- snowy mountain ring far beyond the playable sea ---- */
  var rockMat = new THREE.MeshStandardMaterial({ color: 0x55779e, roughness: 1, flatShading: true });
  var snowMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, flatShading: true,
    emissive: 0x5a6d82, emissiveIntensity: 0.25 });
  for (var m = 0; m < 26; m++) {
    var ang = (m / 26) * Math.PI * 2 + rand() * 0.16;
    var dist = 1520 + rand() * 560;
    var mh = 190 + rand() * 215, mr = 300 + rand() * 260;
    var peak = new THREE.Mesh(new THREE.ConeGeometry(mr, mh, 6), rockMat);
    peak.position.set(Math.cos(ang) * dist, mh / 2 - 14, Math.sin(ang) * dist);
    peak.rotation.y = rand() * Math.PI;
    scene.add(peak);
    var capH = mh * 0.36;
    var cap = new THREE.Mesh(new THREE.ConeGeometry(mr * 0.37, capH, 6), snowMat);
    cap.position.set(peak.position.x, mh - 14 - capH / 2 + 2, peak.position.z);
    cap.rotation.y = peak.rotation.y;
    scene.add(cap);
  }

  window.addEventListener("resize", function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  return {
    renderer: renderer, scene: scene, camera: camera, sun: sun,
    updateClouds: updateClouds
  };
};

/* ---- one storm cell: dark boiling cloud, rain shaft, lightning ---- */
SP.makeStorm = function (scene, x, z, radius, seed) {
  var rand = SP.rng(seed);
  var group = new THREE.Group();
  group.position.set(x, 0, z);

  var darkMat = new THREE.MeshStandardMaterial({
    color: 0x64748c, roughness: 1,
    emissive: 0x2e3c50, emissiveIntensity: 0.62
  });
  var darkMat2 = new THREE.MeshStandardMaterial({
    color: 0x8494ab, roughness: 1,
    emissive: 0x36465c, emissiveIntensity: 0.62
  });
  for (var i = 0; i < 22; i++) {
    var s = radius * (0.28 + rand() * 0.38);
    var puff = new THREE.Mesh(new THREE.SphereGeometry(s, 16, 12), i % 2 ? darkMat : darkMat2);
    var a = rand() * Math.PI * 2, d = rand() * radius * 0.88;
    puff.position.set(Math.cos(a) * d, 110 + rand() * 44, Math.sin(a) * d);
    puff.scale.set(1.3, 0.58, 1.12);
    puff.rotation.set(rand(), rand() * 3, rand());
    group.add(puff);
  }

  /* rain: falling streak points inside a cylinder under the cloud */
  var drops = 900;
  var pos = new Float32Array(drops * 3);
  for (var k = 0; k < drops; k++) {
    var ra = rand() * Math.PI * 2, rd = Math.sqrt(rand()) * radius * 0.92;
    pos[k * 3] = Math.cos(ra) * rd;
    pos[k * 3 + 1] = rand() * 112;
    pos[k * 3 + 2] = Math.sin(ra) * rd;
  }
  var rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  var dropCanvas = document.createElement("canvas");
  dropCanvas.width = 8; dropCanvas.height = 32;
  var dctx = dropCanvas.getContext("2d");
  var dgrad = dctx.createLinearGradient(0, 0, 0, 32);
  dgrad.addColorStop(0, "rgba(210,232,250,0)");
  dgrad.addColorStop(0.5, "rgba(210,232,250,0.95)");
  dgrad.addColorStop(1, "rgba(210,232,250,0)");
  dctx.fillStyle = dgrad;
  dctx.fillRect(3, 0, 2, 32);
  var rain = new THREE.Points(rainGeo, new THREE.PointsMaterial({
    color: 0xd6e9f7, size: 3.4, transparent: true, opacity: 0.6,
    map: new THREE.CanvasTexture(dropCanvas),
    sizeAttenuation: true, depthWrite: false
  }));
  group.add(rain);

  /* translucent grey shaft so the cell reads from far away */
  var shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.94, radius * 1.02, 112, 20, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x5a6c80, transparent: true, opacity: 0.13,
      side: THREE.DoubleSide, depthWrite: false
    })
  );
  shaft.position.y = 56;
  group.add(shaft);

  /* lightning bolt: jagged glowing segments, flashed on a timer */
  var boltPts = [];
  var bx = 0, bz = 0;
  for (var b = 0; b <= 7; b++) {
    boltPts.push(new THREE.Vector3(bx, 112 - b * 16, bz));
    bx += (rand() - 0.5) * 15; bz += (rand() - 0.5) * 15;
  }
  var boltMat = new THREE.MeshBasicMaterial({
    color: 0xfff6c9, transparent: true, opacity: 0 });
  var bolt = new THREE.Group();
  for (var seg = 0; seg < boltPts.length - 1; seg++) {
    var a = boltPts[seg], c = boltPts[seg + 1];
    var dir = new THREE.Vector3().subVectors(c, a);
    var tube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.3, dir.length(), 5), boltMat);
    tube.position.copy(a).addScaledVector(dir, 0.5);
    tube.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    bolt.add(tube);
  }
  group.add(bolt);
  var flash = new THREE.PointLight(0xcfe0ff, 0, radius * 7, 1.6);
  flash.position.y = 84;
  group.add(flash);

  scene.add(group);
  return {
    group: group, x: x, z: z, radius: radius, rain: rain,
    bolt: bolt, boltMat: boltMat, flash: flash,
    nextStrike: 1 + rand() * 4, strikeT: 0, rand: rand
  };
};

SP.updateStorm = function (storm, dt, t) {
  /* rain falls and wraps */
  var arr = storm.rain.geometry.attributes.position.array;
  for (var i = 1; i < arr.length; i += 3) {
    arr[i] -= dt * 95;
    if (arr[i] < 1) arr[i] += 112;
  }
  storm.rain.geometry.attributes.position.needsUpdate = true;
  storm.group.rotation.y = t * 0.016;

  /* lightning: brief double-flash every few seconds */
  storm.nextStrike -= dt;
  if (storm.nextStrike <= 0) {
    storm.strikeT = 0.34;
    storm.nextStrike = 2.2 + storm.rand() * 4.5;
    storm.bolt.position.set((storm.rand() - 0.5) * storm.radius,
      0, (storm.rand() - 0.5) * storm.radius);
    if (SP.audio) SP.audio.thunder();
  }
  if (storm.strikeT > 0) {
    storm.strikeT -= dt;
    var on = (storm.strikeT > 0.24) || (storm.strikeT < 0.16 && storm.strikeT > 0.05);
    storm.boltMat.opacity = on ? 0.98 : 0;
    storm.flash.intensity = on ? 9000 : 0;
  } else {
    storm.boltMat.opacity = 0;
    storm.flash.intensity = 0;
  }
};
