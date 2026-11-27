// Procedural, scroll-driven 3D turbofan for the "Performance" section.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const canvas = document.querySelector('.perf-canvas');
if (canvas) init();

function init() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 0, 9.5);

  // lights for crisp highlights on top of the env map
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(4, 5, 6); scene.add(key);
  const rim = new THREE.DirectionalLight(0xffd2c8, 1.4); rim.position.set(-6, -2, -4); scene.add(rim);

  /* ---------------- materials ---------------- */
  const titanium = new THREE.MeshStandardMaterial({ color: 0xc4c8ce, metalness: 1, roughness: 0.26 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x2a2b2e, metalness: 0.9, roughness: 0.38 });
  const cowl = new THREE.MeshStandardMaterial({ color: 0xf1f1f1, metalness: 0.15, roughness: 0.32, side: THREE.DoubleSide });
  const cowlInner = new THREE.MeshStandardMaterial({ color: 0x8d9096, metalness: 0.85, roughness: 0.35, side: THREE.DoubleSide });
  const red = new THREE.MeshStandardMaterial({ color: 0xfb290e, metalness: 0.3, roughness: 0.35 });
  const spinnerMat = new THREE.MeshStandardMaterial({ color: 0x1b1b1d, metalness: 0.6, roughness: 0.22, side: THREE.DoubleSide });

  const engine = new THREE.Group();
  scene.add(engine);

  /* ---------------- nacelle (lathe, axis = z) ---------------- */
  const outerPts = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24; // 0 = rear, 1 = intake lip
    const z = -1.9 + t * 2.3;
    const r = 1.78 + Math.sin(t * Math.PI * 0.85) * 0.12;
    outerPts.push(new THREE.Vector2(r, z));
  }
  // lip curl
  for (let i = 1; i <= 10; i++) {
    const a = (i / 10) * Math.PI;
    outerPts.push(new THREE.Vector2(1.72 + Math.cos(a) * 0.1 + 0.0, 0.4 + Math.sin(a) * 0.1));
  }
  const outerGeo = new THREE.LatheGeometry(outerPts, 128);
  outerGeo.rotateX(Math.PI / 2);
  const nacelleOuter = new THREE.Mesh(outerGeo, cowl);

  const innerPts = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    innerPts.push(new THREE.Vector2(1.62 - Math.sin(t * Math.PI) * 0.06, 0.4 - t * 2.3));
  }
  const innerGeo = new THREE.LatheGeometry(innerPts, 128);
  innerGeo.rotateX(Math.PI / 2);
  const nacelleInner = new THREE.Mesh(innerGeo, cowlInner);

  const redRing = new THREE.Mesh(new THREE.TorusGeometry(1.86, 0.018, 12, 160), red);
  redRing.position.z = -0.7;

  const nacelle = new THREE.Group();
  nacelle.add(nacelleOuter, nacelleInner, redRing);
  // after rotateX the lathe runs z: -1.9 (rear) → +0.5 (intake lip, facing camera)
  engine.add(nacelle);

  /* ---------------- fan ---------------- */
  const fan = new THREE.Group();
  engine.add(fan);

  const BLADES = 22;
  const r0 = 0.38, r1 = 1.58;
  const bladeGeo = new THREE.BoxGeometry(1, 1, 1, 10, 40, 1);
  const pos = bladeGeo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const t = v.y + 0.5; // 0 root → 1 tip
    const chord = THREE.MathUtils.lerp(0.42, 0.3, t);
    const thick = THREE.MathUtils.lerp(0.05, 0.016, t) * (1 - Math.abs(v.x) * 1.4);
    let x = v.x * chord;
    let z = v.z * thick;
    // camber
    z += (0.25 - v.x * v.x) * 0.12 * (1 - t * 0.5);
    // twist about radial axis
    const twist = THREE.MathUtils.lerp(1.05, 0.32, t);
    const cx = x * Math.cos(twist) - z * Math.sin(twist);
    const cz = x * Math.sin(twist) + z * Math.cos(twist);
    // sweep
    const sweep = t * t * 0.18;
    pos.setXYZ(i, cx + sweep, r0 + t * (r1 - r0), cz);
  }
  bladeGeo.computeVertexNormals();

  const blades = [];
  for (let i = 0; i < BLADES; i++) {
    const pivot = new THREE.Group();
    pivot.rotation.z = (i / BLADES) * Math.PI * 2;
    const m = new THREE.Mesh(bladeGeo, titanium);
    pivot.add(m);
    fan.add(pivot);
    blades.push({ pivot, mesh: m, phase: Math.random() });
  }
  fan.position.z = 0.1;

  // hub disk
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.34, 64), darkMetal);
  hub.rotation.x = Math.PI / 2;
  fan.add(hub);

  // spinner cone
  const spPts = [];
  for (let i = 0; i <= 30; i++) {
    const t = i / 30;
    spPts.push(new THREE.Vector2(Math.max(0.0001, Math.sin((1 - t) * Math.PI / 2) * 0.44), t * 0.95));
  }
  const spGeo = new THREE.LatheGeometry(spPts, 64);
  spGeo.rotateX(Math.PI / 2);
  const spinner = new THREE.Mesh(spGeo, spinnerMat);
  spinner.position.z = 0.17;
  // spiral marking (classic white swirl) as thin red stripe
  const swirlCurve = new THREE.CatmullRomCurve3(Array.from({ length: 40 }, (_, i) => {
    const t = i / 39;
    const r = Math.sin((1 - t) * Math.PI / 2) * 0.445;
    const a = t * Math.PI * 1.4;
    return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, t * 0.95);
  }));
  const swirl = new THREE.Mesh(new THREE.TubeGeometry(swirlCurve, 80, 0.012, 6), red);
  spinner.add(swirl);
  const spinnerGroup = new THREE.Group();
  spinnerGroup.add(spinner);
  fan.add(spinnerGroup);

  /* ---------------- core: stator vanes + shaft ---------------- */
  const core = new THREE.Group();
  engine.add(core);
  const vaneGeo = new THREE.BoxGeometry(0.02, 1.1, 0.22);
  for (let i = 0; i < 36; i++) {
    const p = new THREE.Group();
    p.rotation.z = (i / 36) * Math.PI * 2;
    const vMesh = new THREE.Mesh(vaneGeo, darkMetal);
    vMesh.position.y = 1.02; vMesh.rotation.y = 0.35;
    p.add(vMesh); core.add(p);
  }
  core.position.z = -0.55;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.3, 2.2, 48, 1, true), darkMetal);
  shaft.rotation.x = Math.PI / 2; shaft.position.z = -1.6;
  core.add(shaft);
  const exhaust = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.9, 48), titanium);
  exhaust.rotation.x = -Math.PI / 2; exhaust.position.z = -3.1;
  core.add(exhaust);

  /* ---------------- sizing ---------------- */
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // keep engine fully visible on narrow screens
    camera.position.z = w / h < 1 ? 9.5 / Math.max(w / h, 0.55) * 0.85 : 9.5;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  /* ---------------- interaction ---------------- */
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener('mousemove', (e) => { mouse.tx = e.clientX / innerWidth - 0.5; mouse.ty = e.clientY / innerHeight - 0.5; });

  let visible = false;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { rootMargin: '200px' }).observe(canvas);

  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const seg = (p, a, b) => THREE.MathUtils.clamp((p - a) / (b - a), 0, 1);
  const lerp = THREE.MathUtils.lerp;

  let p = 0, spin = 0, last = performance.now();
  canvas.classList.add('is-ready');

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    if (!visible) return;

    const target = (window.__perf && window.__perf.progress) || 0;
    p += (target - p) * Math.min(1, dt * 6); // smoothed progress
    mouse.x += (mouse.tx - mouse.x) * dt * 3;
    mouse.y += (mouse.ty - mouse.y) * dt * 3;

    // phases
    const intro = ease(seg(p, 0, 0.18));      // grow in
    const turn = ease(seg(p, 0.1, 0.4));      // rotate to 3/4
    const explode = ease(seg(p, 0.42, 0.62)) * (1 - ease(seg(p, 0.78, 0.95)));
    const side = ease(seg(p, 0.7, 1));        // final side profile

    // fan speed ramps with scroll + scroll velocity kick
    const vel = Math.abs((window.__perf && window.__perf.velocity) || 0);
    const speed = 0.6 + p * 14 + Math.min(vel * 0.6, 8);
    spin += speed * dt;
    fan.rotation.z = -spin;

    const s = lerp(0.62, 1, intro);
    engine.scale.setScalar(s);
    engine.rotation.y = lerp(0, -0.85, turn) + lerp(0, -0.55, side) + mouse.x * 0.25;
    engine.rotation.x = lerp(0.05, 0.22, turn) - lerp(0, 0.12, side) + mouse.y * 0.15;
    engine.position.y = lerp(-0.2, 0, intro);
    engine.position.x = lerp(0, 0.25, side);

    // exploded view
    nacelle.position.z = lerp(0, -2.4, explode);
    spinnerGroup.position.z = lerp(0, 1.3, explode);
    core.position.z = -0.55 + lerp(0, -1.6, explode);
    blades.forEach((b, i) => {
      b.mesh.position.y = explode * (0.35 + Math.sin(i * 1.7) * 0.08);
      b.mesh.position.z = explode * Math.sin(i * 0.9 + b.phase) * 0.35;
    });
    redRing.material.emissive.setRGB(explode * 0.5, explode * 0.06, 0);

    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
}
