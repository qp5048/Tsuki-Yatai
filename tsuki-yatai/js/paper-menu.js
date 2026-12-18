// =========================================================
// The menu arrives as a crumpled wad of paper. Scrolling through the
// fold smooths it out flat; at the end the real menu, printed on the
// same creased sheet, takes over from the 3D paper.
// =========================================================

import * as THREE from "three";
import { createCrumple } from "./crumple.js";
import { DEVICE } from "./stage3d.js";

const PAPER = "#e8e2d2";
const PAPER_BACK = "#d9d2c0";

// The sheet as a canvas: newsprint, a hint of each facet, and every crease
// as a pressed line with a highlight beside it. Used by the 3D paper and,
// unchanged, as the background of the printed menu, so the creases match.
export function paperTexture(crumple, { width = 1000 } = {}) {
  const W = width, H = Math.round(width * (crumple.height / crumple.width));
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d");
  const px = (x) => (x / crumple.width + 0.5) * W;
  const py = (y) => (0.5 - y / crumple.height) * H;

  g.fillStyle = PAPER;
  g.fillRect(0, 0, W, H);
  // facets: a slightly different grey each, as pressed paper catches light
  crumple.polygons.forEach((poly, i) => {
    if (poly.length < 3) return;
    const s = crumple.facetShade[i];
    g.fillStyle = s > 0.5 ? `rgba(255,252,240,${(s - 0.5) * 0.16})` : `rgba(60,48,36,${(0.5 - s) * 0.1})`;
    g.beginPath();
    poly.forEach(([x, y], k) => (k ? g.lineTo(px(x), py(y)) : g.moveTo(px(x), py(y))));
    g.closePath();
    g.fill();
  });
  // newsprint fibre
  const rnd = mulberry(5);
  for (let i = 0; i < W * H * 0.004; i++) {
    g.fillStyle = `rgba(70,58,44,${rnd() * 0.08})`;
    g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 2.5, 1);
  }
  // creases
  g.lineCap = "round";
  for (const [x0, y0, x1, y1] of crumple.creases) {
    g.strokeStyle = "rgba(255,253,246,.4)";
    g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(px(x0) + 1, py(y0) + 1); g.lineTo(px(x1) + 1, py(y1) + 1); g.stroke();
    g.strokeStyle = "rgba(68,56,44,.2)";
    g.lineWidth = 1;
    g.beginPath(); g.moveTo(px(x0), py(y0)); g.lineTo(px(x1), py(y1)); g.stroke();
  }
  return c;
}

const VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vView;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vView = mv.xyz;
    gl_Position = projectionMatrix * mv;
  }`;

// Facets shaded by one hard light from the top left; at uShade = 0 the
// paper shows its texture exactly, so it can hand over to the HTML sheet.
const FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uBack;
  uniform vec3 uLight;
  uniform float uShade;
  varying vec2 vUv;
  varying vec3 vView;
  void main() {
    vec3 n = normalize(cross(dFdx(vView), dFdy(vView)));
    vec3 base = gl_FrontFacing ? texture2D(uMap, vUv).rgb : uBack;
    // soft light from above, as in a photo of paper on a table: facing up is
    // bright, every fold that leans away falls off gently
    float lit = 0.5 + 0.56 * max(dot(n, uLight), 0.0) - 0.08 * (1.0 - n.z);
    gl_FragColor = vec4(base * mix(1.0, lit, uShade), 1.0);
    #include <colorspace_fragment>
  }`;

export function setupPaperMenu({ fold, stage, canvas, sheet, reduceMotion }) {
  const crumple = createCrumple({ seed: 11, cells: DEVICE.isMobile ? 260 : 400, segX: DEVICE.isMobile ? 70 : 96, segY: DEVICE.isMobile ? 98 : 134 });
  const art = paperTexture(crumple);
  sheet.style.setProperty("--crease", `url(${art.toDataURL("image/jpeg", 0.86)})`);

  const flatOnly = () => {
    fold.hidden = true;
    sheet.classList.add("is-shown");
    return { progress: () => 1 };
  };
  if (reduceMotion) return flatOnly();

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !DEVICE.isLowEnd, alpha: true });
  } catch (err) {
    console.warn("WebGL is not available, the menu starts flat.", err);
    return flatOnly();
  }
  renderer.setPixelRatio(DEVICE.pixelRatio);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 50);
  const tex = new THREE.CanvasTexture(art);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(crumple.flat.length);
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute("uv", new THREE.BufferAttribute(crumple.uv, 2));
  geometry.setIndex(new THREE.BufferAttribute(crumple.index, 1));
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2);

  const light = new THREE.Vector3();
  const material = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    side: THREE.DoubleSide,
    toneMapped: false,
    uniforms: { uMap: { value: tex }, uBack: { value: new THREE.Color(PAPER_BACK) }, uLight: { value: light }, uShade: { value: 1 } },
  });
  const paper = new THREE.Mesh(geometry, material);
  const holder = new THREE.Group();
  holder.add(paper);
  scene.add(holder);

  // ---- framing: flat, the sheet lines up with the printed menu ----
  let ppu = 1, wadY = 0, flatY = 0, scale = 1;
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // the printed sheet's width on screen, in CSS pixels
    const sheetW = sheet.getBoundingClientRect().width || w;
    const dist = 3;
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    ppu = h / (2 * dist * tan); // pixels per unit at the paper's distance
    scale = sheetW / ppu; // so 1 unit of sheet = the sheet's width
    // flat: the sheet's top edge just under the fixed header, where the printed
    // menu's top will be; crumpled: the wad in the middle
    flatY = (h / 2 - headerH()) / ppu - (crumple.height / 2) * scale;
    wadY = 0.04 * scale;
    camera.position.set(0, 0, dist);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    draw(last);
  }

  // ---- the crumple follows the scroll through the fold ----
  let last = 0;
  const key = new THREE.Vector3(-0.3, 0.4, 0.86).normalize();
  const STEPS = 14; // stop-motion: the paper moves in frames, not smoothly
  function draw(p) {
    last = p;
    const step = Math.round(Math.min(1, p / 0.9) * STEPS);
    const amount = 1 - step / STEPS; // flat a little before the end
    // each frame of the animation lies a touch differently on the table
    const wob = step > 0 && step < STEPS ? Math.sin(step * 12.9898) : 0;
    crumple.positionsAt(amount, positions);
    geometry.attributes.position.needsUpdate = true;
    holder.position.set(wob * 0.006 * scale, flatY + (wadY - flatY) * Math.min(1, amount * 1.6), 0);
    holder.scale.setScalar(scale);
    holder.rotation.set(0, 0, wob * 0.035 * amount);
    material.uniforms.uShade.value = Math.min(1, amount * 3);
    light.copy(key).transformDirection(camera.matrixWorldInverse);
    renderer.render(scene, camera);
    // the printed menu takes over once the paper lies flat
    const shown = p >= 0.97;
    sheet.classList.toggle("is-shown", shown);
    canvas.style.opacity = shown ? "0" : "1";
    // the hint and the button step aside while the paper opens, so they never peek out from under the sheet
    const hint = 1 - Math.min(1, Math.max(0, (p - 0.5) / 0.35));
    fold.querySelectorAll(".menu__catch, .menu__open").forEach((el) => {
      el.style.opacity = hint;
      el.style.visibility = hint < 0.01 ? "hidden" : "";
    });
  }

  // done once the printed menu's top has reached the bottom of the fixed header
  function progress() {
    const r = fold.getBoundingClientRect();
    const run = r.height - innerHeight - headerH();
    return run > 0 ? Math.min(1, Math.max(0, -r.top / run)) : 1;
  }
  let queued = false;
  const onScroll = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; const p = progress(); if (p !== last) draw(p); });
  };
  addEventListener("scroll", onScroll, { passive: true });
  // a tap on the wad opens it too: the page glides to the menu and the paper unfolds on the way
  const opener = fold.querySelector("[data-open-menu]");
  canvas.addEventListener("click", () => opener?.click());
  new ResizeObserver(resize).observe(stage);
  resize();
  draw(progress());
  return { progress };
}

const headerH = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--top-h")) || 0;
function mulberry(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
