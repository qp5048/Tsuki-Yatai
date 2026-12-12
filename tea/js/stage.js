// Three.js plumbing shared by the 3D cut-outs: loading, a paper edge
// around each model, on-demand rendering and small tweens.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export { THREE };
export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch { return false; }
}

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const cache = new Map();

// Loads a model, centres it on the floor and scales its largest side to `size`.
// `drop(mesh)` removes parts before measuring (the cup file holds two cups).
export async function loadModel(name, size = 1, drop = null) {
  if (!cache.has(name)) cache.set(name, loader.loadAsync(`assets/models/${name}.glb`));
  const gltf = await cache.get(name);
  const inner = gltf.scene.clone(true);
  const gone = [];
  inner.traverse((n) => { if (n.isMesh) { n.material = n.material.clone(); if (drop && drop(n)) gone.push(n); } });
  gone.forEach((n) => n.removeFromParent());
  inner.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(inner);
  const dims = box.getSize(new THREE.Vector3());
  const k = size / Math.max(dims.x, dims.y, dims.z);
  inner.scale.setScalar(k);
  inner.position.set(-(box.min.x + dims.x / 2) * k, -box.min.y * k, -(box.min.z + dims.z / 2) * k);
  const root = new THREE.Group();
  root.add(inner);
  root.userData.size = dims.clone().multiplyScalar(k);
  root.userData.scale = k;
  root.userData.offset = inner.position.clone();
  return root;
}

// Converts a point from the model's original coordinates to root space.
export function modelPoint(root, x, y, z) {
  return new THREE.Vector3(x, y, z).multiplyScalar(root.userData.scale).add(root.userData.offset);
}

// The cut-out edge: an inverted hull pushed out along view-space normals,
// so the model reads as a photo clipped from paper with a scissor border.
const edgeMaterials = new Map();
function edgeMaterial(width, colour) {
  const key = width + colour;
  if (!edgeMaterials.has(key)) {
    const m = new THREE.MeshBasicMaterial({ color: colour, side: THREE.BackSide });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uEdge = { value: width };
      shader.vertexShader = 'uniform float uEdge;\n' + shader.vertexShader.replace(
        '#include <project_vertex>',
        `vec4 mvPosition = modelViewMatrix * vec4( transformed, 1.0 );
         mvPosition.xyz += normalize( normalMatrix * normal ) * uEdge;
         gl_Position = projectionMatrix * mvPosition;`
      );
    };
    edgeMaterials.set(key, m);
  }
  return edgeMaterials.get(key);
}

export function addPaperEdge(root, width = 0.014, colour = '#f4ead6', skip = () => false) {
  const meshes = [];
  root.traverse((n) => { if (n.isMesh && !n.userData.isEdge && !skip(n)) meshes.push(n); });
  for (const mesh of meshes) {
    const edge = new THREE.Mesh(mesh.geometry, edgeMaterial(width, colour));
    edge.userData.isEdge = true;
    edge.renderOrder = -1;
    mesh.add(edge);
  }
}

// A renderer that only draws when something changed and sleeps off-screen.
// fit: [width, height] of the scene around the target that must stay in frame at any aspect.
export function createStage(host, { fov = 30, camera = [0, 0.6, 3.2], target = [0, 0.4, 0], exposure = 1.05, label = '', fit = null } = {}) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  if (label) canvas.setAttribute('aria-label', label);
  host.prepend(canvas);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = exposure;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.75;
  const key = new THREE.DirectionalLight(0xfff1dc, 1.8);
  key.position.set(-2.5, 4, 3);
  scene.add(key, new THREE.HemisphereLight(0xfff4e4, 0x6b4a2c, 0.6));

  const cam = new THREE.PerspectiveCamera(fov, 1, 0.01, 100);
  cam.position.set(...camera);
  const look = new THREE.Vector3(...target);
  cam.lookAt(look);

  let dirty = true, visible = true, raf = 0, draw = null;
  const tickers = new Set();
  const resizers = new Set();

  function resize() {
    const w = host.clientWidth || 1, h = host.clientHeight || 1;
    renderer.setSize(w, h, false);
    for (const fn of resizers) fn(w, h, renderer.getPixelRatio());
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    if (fit) {
      const v = THREE.MathUtils.degToRad(fov) / 2;
      const hz = Math.atan(Math.tan(v) * cam.aspect);
      const dist = 1.04 * Math.max(fit[1] / 2 / Math.tan(v), fit[0] / 2 / Math.tan(hz));
      const dir = new THREE.Vector3(...camera).sub(look).normalize();
      cam.position.copy(look).addScaledVector(dir, dist);
      cam.lookAt(look);
    }
    dirty = true;
    kick();
  }
  function frame(t) {
    raf = 0;
    for (const fn of tickers) fn(t);
    if (dirty && visible) { if (draw) draw(renderer, scene, cam); else renderer.render(scene, cam); dirty = false; }
    if (tickers.size) kick();
  }
  // animations keep their clock off-screen; only drawing sleeps
  function kick() { if (!raf && (visible || tickers.size)) raf = requestAnimationFrame(frame); }

  new ResizeObserver(resize).observe(host);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) { dirty = true; kick(); } }, { rootMargin: '120px' }).observe(host);
  resize();

  return {
    renderer, scene, camera: cam, canvas, look,
    render() { dirty = true; kick(); },
    // fn(t) runs every frame while registered; return value ignored
    tick(fn) { tickers.add(fn); kick(); return () => tickers.delete(fn); },
    aim(x, y, z) { look.set(x, y, z); cam.lookAt(look); dirty = true; kick(); },
    // replaces the plain scene render (multi-pass effects); returns an undo
    onDraw(fn) { draw = fn; dirty = true; kick(); return () => { if (draw === fn) draw = null; }; },
    // fn(width, height, pixelRatio) now and on every resize, in CSS pixels
    onResize(fn) { resizers.add(fn); fn(host.clientWidth || 1, host.clientHeight || 1, renderer.getPixelRatio()); return () => resizers.delete(fn); },
  };
}

// Promise-based tween. Reduced motion jumps straight to the end.
export function tween(stage, ms, fn, ease = easeOut) {
  return new Promise((resolve) => {
    if (reduced || ms <= 0) { fn(1); stage.render(); resolve(); return; }
    const start = performance.now();
    const stop = stage.tick((now) => {
      const p = Math.min(1, (now - start) / ms);
      fn(ease(p));
      stage.render();
      if (p >= 1) { stop(); resolve(); }
    });
  });
}
export const easeOut = (p) => 1 - Math.pow(1 - p, 3);
export const easeInOut = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
export const linear = (p) => p;
export const wait = (ms) => new Promise((r) => setTimeout(r, reduced ? 0 : ms));

// Drag to turn an object around its vertical axis, with a little inertia.
export function dragToTurn(stage, onTurn) {
  const el = stage.canvas;
  let down = false, lastX = 0, v = 0, stopSpin = null;
  el.addEventListener('pointerdown', (e) => {
    down = true; lastX = e.clientX; v = 0;
    el.setPointerCapture(e.pointerId);
    if (stopSpin) { stopSpin(); stopSpin = null; }
  });
  el.addEventListener('pointermove', (e) => {
    if (!down) return;
    const dx = e.clientX - lastX; lastX = e.clientX;
    v = dx * 0.012;
    onTurn(v);
    stage.render();
  });
  const up = () => {
    if (!down) return;
    down = false;
    if (reduced || Math.abs(v) < 0.002) return;
    stopSpin = stage.tick(() => {
      v *= 0.93;
      onTurn(v);
      stage.render();
      if (Math.abs(v) < 0.0015 && stopSpin) { stopSpin(); stopSpin = null; }
    });
  };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
}

// Paper label drawn on a canvas, reused as a texture.
export function canvasTexture(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
