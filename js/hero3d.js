// The hero's house: a model exported from Roe, shown as a white model with its edges drawn,
// turning slowly. Drag to turn it; the buttons switch between the white model and its materials.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const box = document.getElementById('heroModel');
const canvas = document.getElementById('hero3d');
if (box && canvas) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 2000);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xfff1b0, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(-6, 10, 7); scene.add(sun);
  const fill = new THREE.DirectionalLight(0xffffff, .6); fill.position.set(8, 4, -6); scene.add(fill);

  const turn = new THREE.Group(); scene.add(turn);
  const clay = new THREE.MeshStandardMaterial({ color: 0xfbfaf8, roughness: .92, metalness: 0, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const edgeMat = new THREE.LineBasicMaterial({ color: 0x1d1a12, transparent: true, opacity: .6 });
  const orig = new Map(), edges = [];
  let look = 'clay';

  const size = () => {
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  addEventListener('resize', size); size();

  const setLook = (l) => {
    look = l;
    orig.forEach((m, mesh) => { mesh.material = l === 'clay' ? clay : m; });
    edges.forEach((e) => { e.visible = l === 'clay'; });
    document.querySelectorAll('[data-hero-look]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.heroLook === l)));
  };
  document.querySelectorAll('[data-hero-look]').forEach((b) => b.addEventListener('click', () => setLook(b.dataset.heroLook)));

  const loadModel = async (url) => fetch(url + '.txt').then((r) => r.text()).then((b) => new GLTFLoader().parseAsync(Uint8Array.from(atob(b.trim()), (c) => c.charCodeAt(0)).buffer, ''));
  loadModel(box.dataset.model).then((gltf) => {
    const root = gltf.scene;
    root.traverse((o) => {
      if (!o.isMesh) return;
      orig.set(o, o.material);
      const g = new THREE.EdgesGeometry(o.geometry, 28);
      const l = new THREE.LineSegments(g, edgeMat); o.add(l); edges.push(l);
    });
    const b = new THREE.Box3().setFromObject(root), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3());
    root.position.sub(c);
    turn.add(root);
    const r = Math.max(s.x, s.y, s.z);
    camera.position.set(r * 1.25, r * .7, r * 1.35); camera.lookAt(0, -s.y * .08, 0);
    setLook('clay');
    box.classList.add('ready');
  }).catch(() => box.classList.add('failed'));

  // drag to turn; it keeps turning slowly on its own
  let angle = -.5, vel = still ? 0 : .0018, tilt = 0, ttilt = 0, drag = null;
  box.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, a: angle }; box.setPointerCapture(e.pointerId); box.classList.add('dragging'); });
  box.addEventListener('pointermove', (e) => {
    if (drag) { angle = drag.a + (e.clientX - drag.x) * .008; return; }
    if (e.pointerType === 'mouse') { const r = box.getBoundingClientRect(); ttilt = ((e.clientY - r.top) / r.height - .5) * .25; }
  });
  const end = () => { drag = null; box.classList.remove('dragging'); };
  box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
  box.addEventListener('pointerleave', () => { ttilt = 0; });

  // scrolling gives the house a spin
  let lastY = scrollY;
  addEventListener('scroll', () => { if (!still) angle += (scrollY - lastY) * .004; lastY = scrollY; }, { passive: true });
  let visible = true;
  if ('IntersectionObserver' in window) new IntersectionObserver((es) => { visible = es[0].isIntersecting; }).observe(box);
  const frame = () => {
    requestAnimationFrame(frame);
    if (!visible) return;
    if (!drag) angle += vel;
    tilt += (ttilt - tilt) * .06;
    turn.rotation.set(tilt, angle, 0);
    renderer.render(scene, camera);
  };
  frame();
}
