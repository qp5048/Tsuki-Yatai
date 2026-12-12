// =========================================================
// 3D stage for the hero bowl: renderer, camera, lights,
// rising steam and a soft contact shadow.
// =========================================================

import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

// ---------- Device tier ----------
const isTouch = window.matchMedia("(pointer: coarse)").matches;
const isMobile = isTouch || window.innerWidth < 760;
const isLowEnd = isMobile && (navigator.hardwareConcurrency || 4) <= 4;

export const DEVICE = {
  isMobile,
  isLowEnd,
  // never above 2, and 1.5 on low-end phones, to keep them cool
  pixelRatio: Math.min(window.devicePixelRatio || 1, isLowEnd ? 1.5 : 2),
};

// =========================================================
// STAGE: renderer + camera + lights + environment
// =========================================================
export function createStage(canvas, { shadows = !isMobile, fov = 30 } = {}) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !isLowEnd,
    alpha: true, // transparent: the CSS background shows through
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(DEVICE.pixelRatio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 100);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;

  // A bare bulb over the stall: one hard warm key light from above, a weak fill
  scene.add(new THREE.HemisphereLight(0xffe2b8, 0x2a1a10, 0.6));

  const key = new THREE.DirectionalLight(0xffdcaa, 2.6);
  key.position.set(-2.5, 5, 3);
  key.castShadow = shadows;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -2.2, right: 2.2, top: 2.2, bottom: -2.2, near: 1, far: 12 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 3;
  scene.add(key);

  const fill = new THREE.PointLight(0xffc890, 5, 12, 2);
  fill.position.set(2.8, 2.2, 3);
  scene.add(fill);

  return { renderer, scene, camera, pmrem };
}

// =========================================================
// STEAM: soft sprites that rise and fade
// =========================================================
export function createSteam(count, baseY, seed = 3) {
  const rand = mulberry32(seed);
  const group = new THREE.Group();
  const texture = cachedTexture("steam", makeSteamTexture);
  const puffs = [];

  for (let i = 0; i < count; i++) {
    const material = new THREE.SpriteMaterial({ map: texture, color: 0xfff1dc, transparent: true, depthWrite: false, opacity: 0 });
    const sprite = new THREE.Sprite(material);
    group.add(sprite);
    puffs.push({
      sprite,
      life: i / count, // staggered so the steam is continuous
      speed: 1 / (3.6 + rand() * 1.8),
      x0: (rand() - 0.5) * 0.9,
      z0: (rand() - 0.5) * 0.6,
      phase: rand() * Math.PI * 2,
      spin: (rand() - 0.5) * 0.6,
    });
  }

  function update(dt, strength = 1) {
    for (const p of puffs) {
      p.life += dt * p.speed;
      if (p.life > 1) {
        p.life -= 1;
        p.x0 = (rand() - 0.5) * 0.9;
        p.z0 = (rand() - 0.5) * 0.6;
      }
      const t = p.life;
      p.sprite.position.set(p.x0 + Math.sin(t * 3 + p.phase) * 0.18 * t, baseY + t * 1.6, p.z0);
      const s = 0.45 + t * 1.3;
      p.sprite.scale.set(s, s * 1.2, 1);
      p.sprite.material.rotation += p.spin * dt;
      p.sprite.material.opacity = Math.pow(Math.sin(Math.PI * t), 1.5) * 0.24 * strength;
    }
  }
  return { group, update };
}

// Soft shadow disc under the bowl (cheap, works everywhere)
export function createContactShadow() {
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 3.4),
    new THREE.MeshBasicMaterial({ map: cachedTexture("shadow", makeShadowTexture), transparent: true, depthWrite: false })
  );
  plane.rotation.x = -Math.PI / 2;
  plane.position.y = 0.001;
  return plane;
}

// =========================================================
// Canvas-painted textures (no image files needed)
// =========================================================
const textureCache = new Map();
function cachedTexture(name, painter) {
  if (!textureCache.has(name)) textureCache.set(name, painter());
  return textureCache.get(name);
}

function canvasTexture(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h, mulberry32(w + h));
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeSteamTexture() {
  return canvasTexture(128, 128, (g, w, h, rnd) => {
    for (let i = 0; i < 6; i++) {
      const x = w * (0.35 + rnd() * 0.3);
      const y = h * (0.35 + rnd() * 0.3);
      const r = w * (0.22 + rnd() * 0.15);
      const grad = g.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, "rgba(255,255,255,0.45)");
      grad.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
    }
  });
}

function makeShadowTexture() {
  return canvasTexture(256, 256, (g, w, h) => {
    const grad = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grad.addColorStop(0, "rgba(0,0,0,0.85)");
    grad.addColorStop(0.45, "rgba(0,0,0,0.45)");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });
}

// Seeded random numbers: the steam looks the same on every visit
export function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
