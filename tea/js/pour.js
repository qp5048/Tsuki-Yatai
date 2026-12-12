// The teapot, the cup and the poured tea as one group, driven by the
// pre-computed pour (js/pour-data.js): setTime(t) shows the pour at t seconds.
import { THREE, loadModel, addPaperEdge, tween, linear, easeInOut, reduced } from './stage.js';
import { createFluid } from './fluid.js';
import { radiusAt } from './cup-profile.js';

export async function createPour(stage, { pour }) {
  const { meta, duration } = pour;
  const { cup: c } = meta;
  const [ax, az] = c.axis;

  const [pot, cup] = await Promise.all([
    loadModel('teapot', 0.95),
    // the model's own tea is replaced by the surface below
    loadModel('cup', 0.74, (n) => /Line00[78]|Tea/.test(n.name)),
  ]);
  addPaperEdge(pot, 0.016);
  addPaperEdge(cup, 0.012);
  outerEdgeOnly(cup, ax, az);

  const group = new THREE.Group();
  const tilt = new THREE.Group();
  pot.rotation.y = Math.PI;
  tilt.add(pot);
  group.add(tilt, cup);

  // ---- tea surface: a disc that follows the inside of the cup ----
  const ripple = { uImpact: { value: new THREE.Vector3() }, uPhase: { value: 0 }, uCentre: { value: new THREE.Vector3(ax, 1, az) } };
  // tea seen from above is dark: mostly what it reflects, little of its own colour
  const surfMat = new THREE.MeshPhysicalMaterial({ color: '#2a0d03', emissive: '#3a1805', roughness: 0.02, metalness: 0, envMapIntensity: 0.45, specularIntensity: 1, transparent: true, depthWrite: true });
  surfMat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, ripple);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vDisc;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDisc = (modelMatrix * vec4(position, 1.0)).xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vDisc;\nuniform vec3 uImpact, uCentre;\nuniform float uPhase;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        // deeper in the middle, lighter where the tea thins against the wall
        float rim = smoothstep(0.55, 1.0, length(vDisc - uCentre.xz) / uCentre.y);
        diffuseColor.rgb *= mix(0.7, 1.5, rim);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= mix(0.6, 1.6, rim);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          // rings running out from where the stream hits
          vec2 d = vDisc - uImpact.xy;
          float r = length(d) + 1e-4;
          float k = uImpact.z * exp(-r * 14.0) * cos(r * 150.0 - uPhase);
          vec3 tilt = vec3(d.x / r, 0.0, d.y / r) * k * 0.35;
          normal = normalize(normal + (viewMatrix * vec4(tilt, 0.0)).xyz);
        }`);
  };
  const surf = new THREE.Mesh(new THREE.CircleGeometry(1, 72).rotateX(-Math.PI / 2), surfMat);
  surf.renderOrder = 1;
  group.add(surf);

  // ---- liquid ----
  const fluid = createFluid(stage, { slots: meta.slots, radius: meta.radius });
  const buf = new Float32Array(meta.slots * 3);
  const pivot = [0, 0, 0];

  // ---- steam over the lid and spout while the leaf steeps ----
  const steamTex = (() => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const g = cv.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,250,240,0.9)');
    grd.addColorStop(1, 'rgba(255,250,240,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const puffs = Array.from({ length: 8 }, (_, i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamTex, transparent: true, depthWrite: false, opacity: 0 }));
    s.userData = { phase: i / 8, x: (i % 2 ? 0.05 : -0.04) + (i % 3) * 0.015, from: i % 3 === 0 ? meta.teapot.spout : [0, 0.5, 0] };
    s.visible = false;
    tilt.add(s);
    return s;
  });
  let stopSteam = null;
  function steam(on) {
    if (stopSteam) { stopSteam(); stopSteam = null; }
    puffs.forEach((p) => { p.visible = on && !reduced; });
    if (!on || reduced) { stage.render(); return; }
    const start = performance.now();
    stopSteam = stage.tick((now) => {
      const sec = (now - start) / 1000;
      for (const p of puffs) {
        const u = (sec / 2.6 + p.userData.phase) % 1;
        const [fx, fy, fz] = p.userData.from;
        p.position.set(fx + p.userData.x * 0.5 + Math.sin(u * 6 + p.userData.phase * 9) * 0.02, fy + 0.02 + u * 0.26, fz);
        p.scale.set(0.035 + u * 0.07, 0.06 + u * 0.12, 1);
        p.material.opacity = 0.16 * Math.sin(Math.PI * u) * Math.min(1, sec);
      }
      stage.render();
    });
  }

  // ---- the pour at time t ----
  let level = c.floorY;
  function showLevel(y, t) {
    level = y;
    surf.visible = y > c.floorY + 0.003;
    surf.position.set(ax, y, az);
    surf.scale.setScalar(Math.max(0.001, radiusAt(c.profile, y) - 0.004));
    ripple.uCentre.value.y = surf.scale.x;
    const [ix, iz, is] = pour.impactAt(t);
    ripple.uImpact.value.set(ix, iz, is);
    ripple.uPhase.value = t * 26;
  }
  function setTime(t) {
    t = Math.min(duration, Math.max(0, t));
    tilt.position.fromArray(pour.pivotAt(t, pivot));
    tilt.rotation.z = pour.angleAt(t);
    showLevel(pour.levelAt(t), t);
    group.updateMatrixWorld(true);
    fluid.setParticles(buf, pour.positionsAt(t, buf), group.matrixWorld);
  }

  function setColour(hex) {
    fluid.setColour(hex);
    // a cupful looks deeper than the stream: the same tea, darker
    const col = new THREE.Color(hex);
    // the liquor colour is the colour of a cupful (as on the result card), so the
    // surface shows about that; pale tea stays clear enough to hint at the porcelain
    const lum = 0.2126 * col.r + 0.7152 * col.g + 0.0722 * col.b;
    // a liquid has no matte shading of its own: its colour is light that went through it,
    // so it is emitted flat and only the reflections on top respond to the lights
    surfMat.opacity = Math.min(0.97, Math.max(0.72, 1.1 - lum));
    surfMat.color.setRGB(col.r * 0.08, col.g * 0.08, col.b * 0.08);
    surfMat.emissive.setRGB(col.r * 0.78, col.g * 0.78, col.b * 0.78);
    stage.render();
  }

  setTime(0);
  stage.render();

  return {
    group,
    duration,
    setTime,
    setColour,
    play(ms = duration * 1000) { return tween(stage, ms, (p) => setTime(p * duration), linear); },
    async drain(ms = 900) {
      fluid.setParticles(buf, 0, group.matrixWorld);
      const from = level;
      await tween(stage, ms, (p) => showLevel(from + (c.floorY - from) * p, 0), easeInOut);
      setTime(0);
    },
    reset() { setTime(0); },
    steam,
    get fluidMode() { return fluid.mode; },
  };
}

// The paper edge is an inflated back-face hull; inside a cup the far side of the
// inner wall is a back face too, so its hull would hang across the opening and
// hide the tea. Keep only triangles facing away from the cup's axis or down.
function outerEdgeOnly(cup, ax, az) {
  cup.updateMatrixWorld(true);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), m = new THREE.Vector3();
  cup.traverse((edge) => {
    if (!edge.userData.isEdge || !/Cup_0/.test(edge.parent.name)) return;
    const g = edge.geometry, pos = g.attributes.position;
    const idx = g.index ? g.index.array : Array.from({ length: pos.count }, (_, i) => i);
    const keep = [];
    for (let i = 0; i < idx.length; i += 3) {
      a.fromBufferAttribute(pos, idx[i]).applyMatrix4(edge.matrixWorld);
      b.fromBufferAttribute(pos, idx[i + 1]).applyMatrix4(edge.matrixWorld);
      c.fromBufferAttribute(pos, idx[i + 2]).applyMatrix4(edge.matrixWorld);
      n.subVectors(c, b).cross(m.subVectors(a, b)).normalize();
      m.copy(a).add(b).add(c).divideScalar(3);
      const out = n.x * (m.x - ax) + n.z * (m.z - az);
      if (out > 0 || n.y < -0.5) keep.push(idx[i], idx[i + 1], idx[i + 2]);
    }
    const trimmed = g.clone();
    trimmed.setIndex(keep);
    edge.geometry = trimmed;
  });
}
