import './common.js';
import { addTeaToBag, icon } from './common.js';
import { TEAS, FAMILIES, teaById, fmtPrice, strength, liquorColour } from './data.js';
import { THREE, webglAvailable, loadModel, addPaperEdge, createStage, dragToTurn, reduced } from './stage.js';

// ---------------------------------------------------------------
// Tea of the month ticket
// ---------------------------------------------------------------
const form = document.querySelector('[data-month-tea]');
const monthTea = teaById(form.dataset.monthTea);
const sizesBox = form.querySelector('[data-sizes]');
const priceEl = form.querySelector('[data-price]');
sizesBox.insertAdjacentHTML('beforeend', monthTea.sizes.map((s, i) => `
  <label><input type="radio" name="size" value="${s.id}" ${i === 1 ? 'checked' : ''}>${s.label}</label>`).join(''));
const paintPrice = () => {
  const s = monthTea.sizes.find((x) => x.id === form.size.value);
  priceEl.textContent = fmtPrice(s.price);
};
form.addEventListener('change', paintPrice);
form.addEventListener('submit', (e) => { e.preventDefault(); addTeaToBag(monthTea.id, form.size.value); });
paintPrice();

// ---------------------------------------------------------------
// Ring of small 茶 on the puer wrapper
// ---------------------------------------------------------------
const ring = document.querySelector('[data-ring]');
if (ring) {
  ring.innerHTML = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2;
    const x = 100 + Math.cos(a) * 55, y = 103 + Math.sin(a) * 55;
    return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" transform="rotate(${(a * 180 / Math.PI + 90).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})">茶</text>`;
  }).join('');
}

// ---------------------------------------------------------------
// Six colours
// ---------------------------------------------------------------
document.querySelector('[data-colours]').innerHTML = FAMILIES.map((f) => {
  const n = TEAS.filter((t) => t.family === f.id).length;
  const tape = [1, 4].includes(FAMILIES.indexOf(f)) ? '<span class="tape" aria-hidden="true"></span>' : '';
  return `<li>${tape}<a class="colour scrap tear-${['a', 'b', 'c'][FAMILIES.indexOf(f) % 3]}" href="shop.html?type=${f.id}">
    <span class="colour__zh" lang="zh" aria-hidden="true">${f.zh}</span>
    <span class="colour__cup" style="--liq:${f.liquor}" aria-hidden="true"></span>
    <span><span class="colour__name">${f.name}</span><span class="colour__line" style="display:block;margin-top:6px">${f.line}</span></span>
    <span class="colour__more">${n} tea${n === 1 ? '' : 's'} on the shelf ${icon('arrow')}</span>
  </a></li>`;
}).join('');

// ---------------------------------------------------------------
// Colour chart: the real extraction curve, one band per second
// ---------------------------------------------------------------
const chart = document.querySelector('[data-chart]');
{
  const tea = teaById(chart.dataset.chart);
  const strip = chart.querySelector('[data-strip]');
  const secs = 40;
  strip.innerHTML = Array.from({ length: secs }, (_, s) => `<span style="background:${liquorColour(tea, strength(tea, 98, s + 0.5))}"></span>`).join('');
  chart.querySelector('[data-mark]').innerHTML = `<i style="left:${(tea.brew.secs / secs) * 100}%"></i><em style="left:${(tea.brew.secs / secs) * 100}%">Pour at ${tea.brew.secs} s</em>`;
}

// ---------------------------------------------------------------
// 3D cut-outs
// ---------------------------------------------------------------
const potHost = document.querySelector('[data-cutout="teapot"]');
const sachetHost = document.querySelector('[data-cutout="sachet"]');

function fallback(host, text) {
  host.classList.remove('cutout--loading');
  host.insertAdjacentHTML('beforeend', `<p class="cutout__fallback">${text}</p>`);
}

if (!webglAvailable()) {
  fallback(potHost, 'This browser cannot draw 3D, so the cloisonné teapot stays in the cupboard.');
  fallback(sachetHost, '');
} else {
  buildTeapot().catch((e) => { console.error(e); fallback(potHost, 'The teapot could not be loaded.'); });
  buildSachet().catch((e) => { console.error(e); sachetHost.classList.remove('cutout--loading'); });
}

async function buildTeapot() {
  const stage = createStage(potHost, { fov: 26, camera: [0, 1.05, 3.4], target: [0, 0.3, 0], label: 'A cloisonné teapot painted with flowers, turning as the page scrolls' });
  const pot = await loadModel('teapot', 1.25);
  addPaperEdge(pot, 0.022);
  const spin = new THREE.Group();
  spin.add(pot);
  spin.rotation.set(0.08, -0.5, 0);
  stage.scene.add(spin);
  potHost.classList.remove('cutout--loading');

  let drag = 0;
  const fromScroll = () => (reduced ? 0 : scrollY * 0.0042);
  const place = () => {
    spin.rotation.y = -0.5 + drag + fromScroll();
    // a slow lean, as if someone lifted it to pour while you read
    spin.rotation.z = reduced ? 0 : Math.min(0.32, scrollY * 0.00045);
    stage.render();
  };
  dragToTurn(stage, (dv) => { drag += dv; place(); });
  addEventListener('scroll', place, { passive: true });
  place();
}

async function buildSachet() {
  const stage = createStage(sachetHost, { fov: 30, camera: [0, 0.15, 2.6], target: [0, 0.02, 0], label: 'A Hui Ji tea sachet with a printed paper tag' });
  const sachet = await loadModel('sachet', 1.4);
  await document.fonts.ready;
  sachet.traverse((n) => {
    if (n.isMesh && n.material.name === 'dalam') {
      // the tag has no UVs in the file: project them flat from its own outline
      n.geometry = n.geometry.clone();
      const p = n.geometry.attributes.position;
      n.geometry.computeBoundingBox();
      const b = n.geometry.boundingBox;
      const uv = new Float32Array(p.count * 2);
      for (let i = 0; i < p.count; i++) {
        uv[i * 2] = (p.getX(i) - b.min.x) / (b.max.x - b.min.x);
        uv[i * 2 + 1] = (p.getZ(i) - b.min.z) / (b.max.z - b.min.z);
      }
      n.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      n.material = new THREE.MeshStandardMaterial({ map: tagTexture(), roughness: 0.85 });
    }
  });
  const hold = new THREE.Group();
  sachet.rotation.x = -Math.PI / 2;
  sachet.position.y = -0.1;
  hold.add(sachet);
  hold.rotation.set(0.1, 0.5, -0.18);
  stage.scene.add(hold);
  sachetHost.classList.remove('cutout--loading');
  dragToTurn(stage, (dv) => { hold.rotation.y += dv; });
  if (!reduced) {
    stage.tick((t) => { hold.rotation.z = -0.18 + Math.sin(t / 1400) * 0.05; stage.render(); });
  }
  stage.render();
}

// the sachet's tag, printed with the house seal
function tagTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 420;
  const g = c.getContext('2d');
  g.fillStyle = '#3d2618'; g.fillRect(0, 0, 512, 420);
  g.fillStyle = '#a6321f'; g.fillRect(56, 120, 150, 150);
  g.fillStyle = '#f8ecd8';
  g.font = '900 62px "Noto Serif SC", serif';
  g.textAlign = 'center';
  g.fillText('汇', 131, 188); g.fillText('记', 131, 254);
  g.textAlign = 'left';
  g.font = '110px "League Gothic", sans-serif';
  g.fillText('HUI JI', 232, 222);
  g.font = '700 30px "Courier Prime", monospace';
  g.fillStyle = '#d9c4a0';
  g.fillText('DIAN HONG', 236, 266);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}