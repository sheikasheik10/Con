// "Scroll to build" — a procedural building that assembles with scroll progress.
// Stages: survey/blueprint → foundation → structure → envelope → handover.
import * as THREE from '/vendor/three/three.module.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (p, a, b) => clamp((p - a) / (b - a));
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const backOut = (t) => { const c = 1.4; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

export const STAGES = [0, 0.12, 0.22, 0.6, 0.86]; // stage start points

export function createBuildScene(canvas, { mobile = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x0d0d0c, 36, 80);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);

  // ---------- lights ----------
  scene.add(new THREE.HemisphereLight(0xf4f0e8, 0x1b1a17, 1.1));
  const sun = new THREE.DirectionalLight(0xfff0de, 2.6);
  sun.position.set(14, 22, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 16, bottom: -6, near: 1, far: 60 });
  sun.shadow.bias = -0.0006;
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0xff5a1f, 1.1);
  rim.position.set(-16, 8, -12);
  scene.add(rim);

  // ---------- palette ----------
  const C = {
    accent: 0xff5a1f, bone: 0xe8e3d8, concrete: 0xb7b2a8, column: 0x8f8a80, footing: 0x5f5b55,
    ground: 0x121211, glass: 0x1a2227, fin: 0xe6e1d6, warm: 0xffb27a,
  };
  const mat = {
    concrete: new THREE.MeshStandardMaterial({ color: C.concrete, roughness: 0.9 }),
    column: new THREE.MeshStandardMaterial({ color: C.column, roughness: 0.85 }),
    footing: new THREE.MeshStandardMaterial({ color: C.footing, roughness: 1 }),
    fin: new THREE.MeshStandardMaterial({ color: C.fin, roughness: 0.6, metalness: 0.1 }),
    crane: new THREE.MeshStandardMaterial({ color: C.accent, roughness: 0.55, metalness: 0.2 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x23231f, roughness: 0.7 }),
  };

  // ---------- ground & site ----------
  // shadow-only ground keeps the page background flat (no lit floor / colour falloff)
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ color: 0x000000, opacity: 0.55 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const grid = new THREE.GridHelper(60, 60, 0x3b3a35, 0x24231f);
  grid.position.y = 0.003;
  grid.material.transparent = true;
  grid.material.opacity = 0.7;
  scene.add(grid);

  // site boundary (dashed orange)
  const W = 6, D = 4, FH = 1.1, N = 7, SLAB = 0.16, BASE = 0.5;
  const bPts = [[-5.5, -4], [5.5, -4], [5.5, 4], [-5.5, 4], [-5.5, -4]].map(([x, z]) => new THREE.Vector3(x, 0.01, z));
  const boundary = new THREE.Line(new THREE.BufferGeometry().setFromPoints(bPts),
    new THREE.LineDashedMaterial({ color: C.accent, dashSize: 0.35, gapSize: 0.25, transparent: true, opacity: 0 }));
  boundary.computeLineDistances();
  scene.add(boundary);

  // survey scan line sweeping the site
  const scan = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 8), new THREE.MeshBasicMaterial({ color: C.accent, transparent: true, opacity: 0 }));
  scan.rotation.x = -Math.PI / 2;
  scan.position.y = 0.02;
  scene.add(scan);
  const scanWall = new THREE.Mesh(new THREE.PlaneGeometry(8, 10), new THREE.MeshBasicMaterial({ color: C.accent, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
  scanWall.rotation.y = Math.PI / 2;
  scanWall.position.y = 5;
  scene.add(scanWall);

  const building = new THREE.Group();
  scene.add(building);

  // ---------- blueprint ghost ----------
  const ghostMat = new THREE.LineBasicMaterial({ color: C.accent, transparent: true, opacity: 0 });
  const ghost = new THREE.Group();
  const ghostFloor = new THREE.EdgesGeometry(new THREE.BoxGeometry(W, FH, D));
  for (let i = 0; i < N; i++) {
    const l = new THREE.LineSegments(ghostFloor, ghostMat);
    l.position.y = BASE + i * FH + FH / 2;
    ghost.add(l);
  }
  const ghostRoof = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(2.2, 0.8, 1.6)), ghostMat);
  ghostRoof.position.set(1, BASE + N * FH + 0.4, 0);
  ghost.add(ghostRoof);
  building.add(ghost);

  // ---------- foundation ----------
  const footGeo = new THREE.BoxGeometry(W + 1.2, BASE, D + 1.2);
  footGeo.translate(0, BASE / 2, 0);
  const foundation = new THREE.Mesh(footGeo, mat.footing);
  foundation.castShadow = foundation.receiveShadow = true;
  foundation.scale.y = 0.001;
  foundation.visible = false;
  building.add(foundation);

  // piles under foundation (visible as they drive in)
  const piles = [];
  const pileGeo = new THREE.CylinderGeometry(0.12, 0.12, 1.4, 10);
  pileGeo.translate(0, 0.7, 0);
  for (const x of [-3.2, -1.1, 1.1, 3.2]) for (const z of [-2.2, 0, 2.2]) {
    const m = new THREE.Mesh(pileGeo, mat.column);
    m.position.set(x, 0, z);
    m.castShadow = true;
    m.visible = false;
    building.add(m);
    piles.push(m);
  }

  // ---------- floors ----------
  const colGeo = new THREE.BoxGeometry(0.22, FH - SLAB, 0.22);
  colGeo.translate(0, (FH - SLAB) / 2, 0);
  const slabGeo = new THREE.BoxGeometry(W + 0.3, SLAB, D + 0.3);
  const glassH = FH - SLAB - 0.02;
  const glassGeo = new THREE.BoxGeometry(W - 0.12, glassH, D - 0.12);
  glassGeo.translate(0, glassH / 2, 0);
  const lightGeo = new THREE.BoxGeometry(W - 0.5, glassH - 0.12, D - 0.5);
  lightGeo.translate(0, glassH / 2, 0);
  const finGeo = new THREE.BoxGeometry(0.05, glassH, 0.16);
  finGeo.translate(0, glassH / 2, 0);

  const xs = [-2.75, -0.92, 0.92, 2.75];
  const zs = [-1.75, 0, 1.75];

  // fin layout (shared across floors)
  const finSpots = [];
  for (let x = -W / 2 + 0.25; x <= W / 2 - 0.2; x += 0.5) { finSpots.push([x, D / 2 - 0.02, 0]); finSpots.push([x, -D / 2 + 0.02, 0]); }
  for (let z = -D / 2 + 0.5; z <= D / 2 - 0.4; z += 0.5) { finSpots.push([W / 2 - 0.02, z, Math.PI / 2]); finSpots.push([-W / 2 + 0.02, z, Math.PI / 2]); }

  const litPattern = [0.95, 0.8, 1, 0.55, 0.9, 1, 0.75];
  const floors = [];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < N; i++) {
    const y0 = BASE + i * FH;
    const f = { columns: [], y0 };
    for (const x of xs) for (const z of zs) {
      const c = new THREE.Mesh(colGeo, mat.column);
      c.position.set(x, y0, z);
      c.castShadow = true;
      c.visible = false;
      building.add(c);
      f.columns.push(c);
    }
    const slab = new THREE.Mesh(slabGeo, mat.concrete);
    slab.castShadow = slab.receiveShadow = true;
    slab.visible = false;
    f.slabY = y0 + FH - SLAB / 2;
    building.add(slab);
    f.slab = slab;

    const glass = new THREE.Mesh(glassGeo, new THREE.MeshStandardMaterial({
      color: C.glass, roughness: 0.12, metalness: 0.85, transparent: true, opacity: 0.78, envMapIntensity: 1,
    }));
    glass.position.y = y0;
    glass.visible = false;
    building.add(glass);
    f.glass = glass;

    const light = new THREE.Mesh(lightGeo, new THREE.MeshBasicMaterial({ color: C.warm, transparent: true, opacity: 0, depthWrite: false }));
    light.position.y = y0;
    light.renderOrder = -1;
    building.add(light);
    f.light = light;
    f.lit = litPattern[i % litPattern.length];

    const fins = new THREE.InstancedMesh(finGeo, mat.fin, finSpots.length);
    finSpots.forEach(([x, z, r], k) => {
      dummy.position.set(x, 0, z);
      dummy.rotation.set(0, r, 0);
      dummy.updateMatrix();
      fins.setMatrixAt(k, dummy.matrix);
    });
    fins.position.y = y0;
    fins.castShadow = true;
    fins.visible = false;
    building.add(fins);
    f.fins = fins;
    floors.push(f);
  }

  // ---------- roof ----------
  const roof = new THREE.Group();
  const roofTop = BASE + N * FH;
  const parapetGeo = new THREE.BoxGeometry(W + 0.3, 0.3, D + 0.3);
  parapetGeo.translate(0, 0.15, 0);
  const parapet = new THREE.Mesh(parapetGeo, mat.concrete);
  parapet.castShadow = true;
  roof.add(parapet);
  const plantGeo = new THREE.BoxGeometry(2.2, 0.8, 1.6);
  plantGeo.translate(0, 0.4, 0);
  const plant = new THREE.Mesh(plantGeo, mat.dark);
  plant.position.set(1, 0.3, 0);
  plant.castShadow = true;
  roof.add(plant);
  const mastGeo = new THREE.CylinderGeometry(0.03, 0.03, 1.6, 6);
  mastGeo.translate(0, 0.8, 0);
  const antenna = new THREE.Mesh(mastGeo, mat.crane);
  antenna.position.set(-1.8, 0.3, -1);
  roof.add(antenna);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), new THREE.MeshBasicMaterial({ color: C.accent }));
  beacon.position.set(-1.8, 1.95, -1);
  roof.add(beacon);
  roof.position.y = roofTop;
  roof.scale.set(1, 0.001, 1);
  roof.visible = false;
  building.add(roof);

  // ---------- tower crane ----------
  const crane = new THREE.Group();
  const craneH = roofTop + 3.2;
  crane.position.set(W / 2 + 2.4, 0, -D / 2 - 1.4);
  const post = new THREE.BoxGeometry(0.07, craneH, 0.07);
  post.translate(0, craneH / 2, 0);
  const s = 0.22;
  for (const [x, z] of [[-s, -s], [s, -s], [s, s], [-s, s]]) {
    const m = new THREE.Mesh(post, mat.crane);
    m.position.set(x, 0, z);
    m.castShadow = true;
    crane.add(m);
  }
  // lattice bracing
  const brace = [];
  for (let y = 0; y < craneH - 0.3; y += 0.5) {
    for (const [a, b] of [[[-s, -s], [s, -s]], [[s, -s], [s, s]], [[s, s], [-s, s]], [[-s, s], [-s, -s]]]) {
      brace.push(new THREE.Vector3(a[0], y, a[1]), new THREE.Vector3(b[0], y + 0.5, b[1]));
    }
  }
  crane.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(brace), new THREE.LineBasicMaterial({ color: C.accent })));
  const craneBase = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.4, 1.4), mat.dark);
  craneBase.position.y = 0.2;
  crane.add(craneBase);

  const slew = new THREE.Group();
  slew.position.y = craneH;
  crane.add(slew);
  const jibLen = 9, cjLen = 3.2;
  const jib = new THREE.Mesh(new THREE.BoxGeometry(jibLen, 0.32, 0.32), mat.crane);
  jib.position.x = -jibLen / 2;
  jib.castShadow = true;
  slew.add(jib);
  const cjib = new THREE.Mesh(new THREE.BoxGeometry(cjLen, 0.26, 0.4), mat.crane);
  cjib.position.x = cjLen / 2;
  slew.add(cjib);
  const weight = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.7), mat.footing);
  weight.position.set(cjLen - 0.5, -0.35, 0);
  weight.castShadow = true;
  slew.add(weight);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.55, 0.6), mat.fin);
  cab.position.set(0.2, -0.35, 0.45);
  slew.add(cab);
  const apex = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.6, 0.2), mat.crane);
  apex.position.y = 0.8;
  slew.add(apex);
  const ties = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 1.6, 0), new THREE.Vector3(-jibLen * 0.75, 0.16, 0),
    new THREE.Vector3(0, 1.6, 0), new THREE.Vector3(cjLen, 0.13, 0),
  ]), new THREE.LineBasicMaterial({ color: C.bone }));
  slew.add(ties);
  const trolley = new THREE.Group();
  slew.add(trolley);
  const cableGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -1, 0)]);
  const cable = new THREE.Line(cableGeo, new THREE.LineBasicMaterial({ color: C.bone }));
  trolley.add(cable);
  const hook = new THREE.Group();
  const hookBlock = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.22), mat.dark);
  hook.add(hookBlock);
  const load = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.14, 0.9), mat.concrete);
  load.position.y = -0.5;
  load.castShadow = true;
  hook.add(load);
  trolley.add(hook);
  scene.add(crane);

  // ---------- state ----------
  let target = 0, current = 0;
  let mouseX = 0, mouseY = 0, mx = 0, my = 0;
  let width = 1, height = 1, running = false, raf = 0, t0 = performance.now();

  function apply(p) {
    // survey
    const survey = seg(p, 0.0, 0.12);
    ghostMat.opacity = 0.75 * easeOut(seg(p, 0.0, 0.08)) * (1 - 0.8 * seg(p, 0.7, 0.95));
    boundary.material.opacity = 0.9 * easeOut(seg(p, 0.0, 0.06)) * (1 - seg(p, 0.86, 0.95));
    const sweep = seg(p, 0.02, 0.13);
    scan.position.x = scanWall.position.x = -6 + 12 * easeInOut(sweep);
    const sOn = sweep > 0 && sweep < 1 ? Math.sin(sweep * Math.PI) : 0;
    scan.material.opacity = sOn;
    scanWall.material.opacity = 0.12 * sOn;
    grid.material.opacity = 0.35 + 0.45 * (1 - survey * 0.4);

    // piles + foundation
    const pileT = seg(p, 0.1, 0.16);
    piles.forEach((m, k) => {
      const t = easeOut(seg(pileT, k / piles.length * 0.5, k / piles.length * 0.5 + 0.5));
      m.visible = t > 0 && p < 0.2;
      m.position.y = -1.4 * t + (1 - t) * 1.5;
    });
    const fT = easeOut(seg(p, 0.13, 0.21));
    foundation.visible = fT > 0;
    foundation.scale.y = Math.max(0.001, fT);

    // structure
    const span = 0.38 / N;
    let floorsDone = 0;
    floors.forEach((f, i) => {
      const a = 0.22 + i * span;
      const ct = seg(p, a, a + span * 0.9);
      f.columns.forEach((c, k) => {
        const t = easeOut(seg(ct, (k % 4) * 0.08, (k % 4) * 0.08 + 0.7));
        c.visible = t > 0;
        c.scale.y = Math.max(0.001, t);
      });
      const st = seg(p, a + span * 0.55, a + span * 1.25);
      f.slab.visible = st > 0;
      const e = backOut(st);
      f.slab.position.y = f.slabY + (1 - easeOut(st)) * 2.4;
      f.slab.scale.set(0.85 + 0.15 * clamp(e, 0, 1.2), 1, 0.85 + 0.15 * clamp(e, 0, 1.2));
      if (st >= 1) floorsDone++;

      // envelope
      const ea = 0.6 + i * (0.22 / N);
      const et = easeOut(seg(p, ea, ea + 0.06));
      f.glass.visible = et > 0;
      f.glass.scale.y = Math.max(0.001, et);
      const ft = easeOut(seg(p, ea + 0.015, ea + 0.07));
      f.fins.visible = ft > 0;
      f.fins.scale.set(1, Math.max(0.001, ft), 1);

      // lights on at handover
      const la = 0.87 + i * 0.012;
      const lt = easeOut(seg(p, la, la + 0.05));
      f.light.material.opacity = 0.95 * f.lit * lt;
      f.glass.material.opacity = 0.8 - 0.5 * lt;
    });

    const rt = backOut(seg(p, 0.6, 0.66));
    roof.visible = rt > 0;
    roof.scale.y = Math.max(0.001, rt);
    beacon.material.color.setHex(p > 0.9 ? C.accent : 0x553322);

    // crane: rises with site, works, then is dismantled at handover
    const cIn = easeOut(seg(p, 0.08, 0.18));
    const cOut = easeInOut(seg(p, 0.84, 0.94));
    crane.position.y = -craneH * (1 - cIn) - craneH * cOut;
    crane.visible = cIn > 0 && cOut < 1;
    const work = seg(p, 0.18, 0.84);
    slew.rotation.y = -0.4 + Math.sin(work * Math.PI * 5) * 0.7 + work * 0.6;
    const tr = 3 + Math.sin(work * Math.PI * 7) * 2.6;
    trolley.position.x = -tr;
    const drop = 1.8 + (1 + Math.sin(work * Math.PI * 9)) * 1.6;
    cableGeo.attributes.position.setY(1, -drop);
    cableGeo.attributes.position.needsUpdate = true;
    hook.position.y = -drop - 0.14;
    load.visible = work > 0 && work < 0.98;

    return { floorsDone };
  }

  function placeCamera(p, time) {
    const narrow = width / height < 0.9;
    const radius = narrow ? 44 : 33;
    const ang = -0.95 + p * 1.25 + mx * 0.12 + Math.sin(time * 0.00012) * 0.03;
    const elev = 7 + p * 4 + my * 1.2;
    const ty = 4 + p * 0.8;
    camera.position.set(Math.sin(ang) * radius, elev, Math.cos(ang) * radius);
    camera.lookAt(0, ty, 0);
  }

  function resize() {
    const r = canvas.getBoundingClientRect();
    width = Math.max(1, r.width); height = Math.max(1, r.height);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // shift the scene to the right on wide screens so the UI column stays clear
    if (width > 860) camera.setViewOffset(width, height, -width * 0.16, 0, width, height);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }

  let lastInfo = { floorsDone: 0 };
  function frame(time) {
    raf = requestAnimationFrame(frame);
    current += (target - current) * 0.12;
    if (Math.abs(target - current) < 0.0002) current = target;
    mx += (mouseX - mx) * 0.05; my += (mouseY - my) * 0.05;
    lastInfo = apply(current);
    // idle life
    beacon.visible = current < 0.9 || Math.floor((time - t0) / 600) % 2 === 0;
    hook.rotation.y = Math.sin(time * 0.001) * 0.15;
    placeCamera(current, time);
    renderer.render(scene, camera);
  }

  function onMouse(e) {
    mouseX = (e.clientX / window.innerWidth) * 2 - 1;
    mouseY = (e.clientY / window.innerHeight) * 2 - 1;
  }
  window.addEventListener('pointermove', onMouse, { passive: true });

  resize();
  apply(0);
  placeCamera(0, 0);
  renderer.render(scene, camera);

  return {
    setProgress(p) { target = clamp(p); },
    get progress() { return current; },
    get info() { return lastInfo; },
    resize,
    start() { if (!running) { running = true; raf = requestAnimationFrame(frame); } },
    stop() { running = false; cancelAnimationFrame(raf); },
  };
}
