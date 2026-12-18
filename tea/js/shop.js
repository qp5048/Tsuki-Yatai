import { bag, addTeaToBag, icon, esc, toast, openBag } from './common.js';
import { TEAS, FAMILIES, teaById, familyById, fmtPrice, steepPlan } from './data.js';
import { THREE, webglAvailable, loadModel, addPaperEdge, createStage, dragToTurn, tween, canvasTexture, reduced } from './stage.js';

const PAPERS = { puer: 'scrap--puer', news: 'scrap--news', ticket: 'scrap--ticket', stain: 'scrap--stain', kraft: 'scrap--kraft', roast: 'scrap--roast' };
const TEARS = ['tear-a', 'tear-b', 'tear-c'];
const familyLabel = (f) => (f.id === 'red' ? 'Red (black) tea' : f.id === 'dark' ? 'Dark tea, pu’er' : `${f.name} tea`);
const lum = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);

// ---------------------------------------------------------------
// Catalogue: filters, search, sort, a packet pulled forward
// ---------------------------------------------------------------
const list = document.querySelector('[data-catalogue]');
const chips = document.querySelector('[data-chips]');
const search = document.querySelector('[data-search]');
const sort = document.querySelector('[data-sort]');
const count = document.querySelector('[data-count]');

const state = { type: 'all', q: '', sort: 'shelf', open: null };
{
  const p = new URLSearchParams(location.search);
  if (FAMILIES.some((f) => f.id === p.get('type'))) state.type = p.get('type');
  if (teaById(p.get('tea'))) state.open = p.get('tea');
}

chips.innerHTML = [{ id: 'all', name: 'All', zh: '' }, ...FAMILIES].map((f) => `
  <li><button class="chip" type="button" data-type="${f.id}" aria-pressed="${state.type === f.id}">
    ${f.zh ? `<span class="zh" lang="zh" aria-hidden="true">${f.zh}</span>` : ''}${f.name}
  </button></li>`).join('');

chips.addEventListener('click', (e) => {
  const b = e.target.closest('[data-type]');
  if (!b) return;
  state.type = b.dataset.type;
  state.open = null;
  syncUrl(true);
  render();
});
search.addEventListener('input', () => { state.q = search.value.trim().toLowerCase(); render(); });
sort.addEventListener('change', () => { state.sort = sort.value; render(); });

function visibleTeas() {
  let teas = TEAS.filter((t) => state.type === 'all' || t.family === state.type);
  if (state.q) {
    teas = teas.filter((t) => [t.name, t.zh, t.region, t.notes, t.garden, familyById(t.family).name].join(' ').toLowerCase().includes(state.q));
  }
  const from = (t) => t.sizes[0].price;
  if (state.sort === 'low') teas = [...teas].sort((a, b) => from(a) - from(b));
  if (state.sort === 'high') teas = [...teas].sort((a, b) => from(b) - from(a));
  if (state.sort === 'light') teas = [...teas].sort((a, b) => lum(b.liquor[1]) - lum(a.liquor[1]));
  return teas;
}

function packet(t, i) {
  const f = familyById(t.family);
  const quick = t.sizes.find((s) => s.id === '50') || t.sizes[0];
  return `
    <article class="packet scrap ${PAPERS[t.paper]} ${TEARS[i % 3]}">
      <div class="packet__top">
        <span class="packet__zh" lang="zh">${t.zh}</span>
        <span class="packet__cup" style="--liq:${t.liquor[1]}" title="Colour of the cup"></span>
      </div>
      <h3 class="packet__name"><button class="packet__open" type="button" data-open="${t.id}" aria-expanded="false">${esc(t.name)}</button></h3>
      <p class="packet__meta"><span>${familyLabel(f)} &middot; ${esc(t.region)}</span><span>${esc(t.notes)}</span></p>
      <div class="packet__foot">
        <p class="packet__price">from ${fmtPrice(t.sizes[0].price)}<small>${t.sizes[0].label}</small></p>
        <button class="stub stub--small ${t.paper === 'roast' ? 'stub--puer' : 'stub--roast'}" type="button" data-quick="${t.id}:${quick.id}" aria-label="Add ${esc(t.name)}, ${quick.label}, to bag">${icon('plus')} ${quick.label}</button>
      </div>
    </article>`;
}

function detail(t, i) {
  const f = familyById(t.family);
  const b = t.brew;
  const plan = steepPlan(t);
  return `
    <article class="detail scrap ${PAPERS[t.paper]} ${TEARS[i % 3]}" aria-labelledby="d-${t.id}">
      <button class="stub stub--small detail__close ${t.paper === 'roast' ? 'stub--puer' : 'stub--roast'}" type="button" data-close aria-label="Put ${esc(t.name)} back on the shelf">${icon('x')}</button>
      <div>
        <h3 class="detail__title" id="d-${t.id}" tabindex="-1"><span class="zh" lang="zh">${t.zh}</span>${esc(t.name)}</h3>
        <dl class="detail__facts">
          <dt>Colour</dt><dd>${familyLabel(f)}</dd>
          <dt>Region</dt><dd>${esc(t.region)}</dd>
          <dt>Garden</dt><dd>${esc(t.garden)}</dd>
          <dt>Harvest</dt><dd>${esc(t.harvest)}</dd>
        </dl>
      </div>
      <div>
        <p class="detail__notes">${esc(t.notes)}</p>
        <table class="brewcard">
          <caption class="visually-hidden">Brewing card for ${esc(t.name)}</caption>
          <thead><tr><th scope="col">Leaf per 100&nbsp;ml</th><th scope="col">Water</th><th scope="col">Steeps</th><th scope="col">Holds</th></tr></thead>
          <tbody><tr><td>${b.grams}&nbsp;g</td><td>${b.temp}&nbsp;&deg;C</td><td>${plan.map((x, i) => (i === plan.length - 1 ? `${x}&nbsp;s` : x)).join(', ')}</td><td>${plan.length}&nbsp;pots</td></tr></tbody>
        </table>
        <p style="margin-top:14px"><a class="fist-link" href="brew.html?tea=${t.id}"><svg class="fist" aria-hidden="true"><use href="#fist"/></svg>Try it on the brewing table</a></p>
      </div>
      <form class="detail__buy" data-buy="${t.id}">
        <fieldset class="punch">
          <legend>Weight</legend>
          ${t.sizes.map((s, k) => `<label><input type="radio" name="size" value="${s.id}" ${k === Math.min(1, t.sizes.length - 1) ? 'checked' : ''}>${s.label}</label>`).join('')}
        </fieldset>
        <p class="detail__price" data-price></p>
        <div class="actions">
          <button class="stub stub--seal" type="submit">Add to bag <span class="stub__tail">${icon('arrow')}</span></button>
        </div>
      </form>
    </article>`;
}

function render() {
  const teas = visibleTeas();
  chips.querySelectorAll('[data-type]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.type === state.type)));
  count.textContent = `${teas.length} tea${teas.length === 1 ? '' : 's'}`;
  if (!teas.length) {
    list.innerHTML = `<li class="empty-note scrap scrap--news"><strong>Nothing on this shelf</strong>No tea matches &ldquo;${esc(search.value)}&rdquo;. <button class="stub stub--small" type="button" data-clear style="margin-top:12px">Clear the search</button></li>`;
    return;
  }
  list.innerHTML = teas.map((t, i) => `<li class="${state.open === t.id ? 'is-open' : ''}" data-id="${t.id}">${state.open === t.id ? detail(t, i) : packet(t, i)}</li>`).join('');
  list.querySelectorAll('[data-buy]').forEach(paintBuy);
}

function paintBuy(form) {
  const t = teaById(form.dataset.buy);
  const s = t.sizes.find((x) => x.id === form.size.value);
  form.querySelector('[data-price]').textContent = fmtPrice(s.price);
}

list.addEventListener('click', (e) => {
  const open = e.target.closest('[data-open]');
  const quick = e.target.closest('[data-quick]');
  const close = e.target.closest('[data-close]');
  if (e.target.closest('[data-clear]')) { search.value = ''; state.q = ''; render(); search.focus(); return; }
  if (quick) {
    const [id, size] = quick.dataset.quick.split(':');
    addTeaToBag(id, size);
    return;
  }
  if (open) {
    state.open = open.dataset.open;
    syncUrl(true);
    render();
    const h = document.getElementById(`d-${state.open}`);
    h?.focus({ preventScroll: true });
    h?.closest('li').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest' });
    return;
  }
  if (close) {
    const id = state.open;
    state.open = null;
    syncUrl(true);
    render();
    list.querySelector(`[data-open="${id}"]`)?.focus();
  }
});
list.addEventListener('change', (e) => { const f = e.target.closest('[data-buy]'); if (f) paintBuy(f); });
list.addEventListener('submit', (e) => {
  const f = e.target.closest('[data-buy]');
  if (!f) return;
  e.preventDefault();
  addTeaToBag(f.dataset.buy, f.size.value);
});
list.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && state.open) list.querySelector('[data-close]')?.click();
});

function syncUrl(push) {
  const p = new URLSearchParams();
  if (state.type !== 'all') p.set('type', state.type);
  if (state.open) p.set('tea', state.open);
  const url = `${location.pathname}${p.toString() ? '?' + p : ''}${location.hash}`;
  history[push ? 'pushState' : 'replaceState']({ type: state.type, open: state.open }, '', url);
}
addEventListener('popstate', () => {
  const p = new URLSearchParams(location.search);
  state.type = FAMILIES.some((f) => f.id === p.get('type')) ? p.get('type') : 'all';
  state.open = teaById(p.get('tea')) ? p.get('tea') : null;
  render();
});

render();
if (state.open) requestAnimationFrame(() => document.querySelector('.is-open')?.scrollIntoView({ block: 'center' }));

// ---------------------------------------------------------------
// Gift box: four compartments, a sliding lid, a printed band
// ---------------------------------------------------------------
const BOX_PRICE = 48;
const looseTeas = TEAS.filter((t) => t.family !== 'dark');
const CHOICES = [
  ...looseTeas.map((t) => ({ id: `tin:${t.id}`, kind: 'tin', tea: t, name: `${t.name} tin`, short: t.name, zh: t.zh, detail: '25 g tin', price: t.sizes[0].price + 12 })),
  { id: 'cake:shou', kind: 'cake', tea: teaById('shou-puer'), name: 'Small shou pu’er cake', short: 'Shou cake', zh: '熟普', detail: '100 g', price: 78 },
  { id: 'cake:sheng', kind: 'cake', tea: teaById('sheng-puer'), name: 'Small sheng pu’er cake', short: 'Sheng cake', zh: '生普', detail: '100 g', price: 96 },
  { id: 'sachets', kind: 'sachets', name: 'Dian Hong travel sachets', short: 'Sachets', zh: '滇红', detail: '6 sachets', price: 36 },
  { id: 'cup', kind: 'cup', name: 'Porcelain cup and saucer', short: 'Cup', zh: '杯', detail: 'white glaze', price: 68 },
];
const choiceById = (id) => CHOICES.find((c) => c.id === id);

const slots = [null, null, null, null];
let lidClosed = false;
const slotsEl = document.querySelector('[data-slots]');
const choicesEl = document.querySelector('[data-choices]');
const nameInput = document.querySelector('[data-band-name]');
const totalEl = document.querySelector('[data-gift-total]');
const addBtn = document.querySelector('[data-gift-add]');
const lidBtn = document.querySelector('[data-lid]');
const bandCanvas = document.querySelector('[data-band]');

choicesEl.insertAdjacentHTML('beforeend', `
  <div class="choices__group"><p>Loose leaf in a tin</p><ul class="choices__list">${CHOICES.filter((c) => c.kind === 'tin').map(choiceButton).join('')}</ul></div>
  <div class="choices__group"><p>Pressed, sachets, porcelain</p><ul class="choices__list">${CHOICES.filter((c) => c.kind !== 'tin').map(choiceButton).join('')}</ul></div>`);
function choiceButton(c) {
  return `<li><button type="button" data-choice="${c.id}"><span class="zh" lang="zh" aria-hidden="true">${c.zh}</span>${esc(c.short)} <span class="num">${fmtPrice(c.price)}</span></button></li>`;
}

choicesEl.addEventListener('click', (e) => {
  const b = e.target.closest('[data-choice]');
  if (!b) return;
  const i = slots.indexOf(null);
  if (i < 0) return;
  slots[i] = b.dataset.choice;
  if (lidClosed) setLid(false);
  paintGift();
  box?.place(i, choiceById(slots[i]));
});
slotsEl.addEventListener('click', (e) => {
  const b = e.target.closest('[data-remove]');
  if (!b) return;
  const i = Number(b.dataset.remove);
  slots[i] = null;
  paintGift();
  box?.remove(i);
  slotsEl.querySelectorAll('.slot')[i]?.focus();
});
nameInput.addEventListener('input', () => { drawBand(); });
lidBtn.addEventListener('click', () => setLid(!lidClosed));
addBtn.addEventListener('click', () => {
  const chosen = slots.filter(Boolean).map(choiceById);
  const name = nameInput.value.trim();
  bag.add({
    key: `box:${slots.join('+')}:${name}`,
    name: 'Gift box of four',
    zh: '礼盒',
    detail: `${chosen.map((c) => c.short).join(', ')}${name ? `; band: ${name}` : ''}`,
    price: giftTotal(),
  });
  toast('The gift box is in your bag.', 'Open bag', openBag);
});

function giftTotal() { return BOX_PRICE + slots.filter(Boolean).reduce((a, id) => a + choiceById(id).price, 0); }

function paintGift() {
  slotsEl.innerHTML = slots.map((id, i) => {
    const c = id && choiceById(id);
    return c
      ? `<li class="slot is-filled" tabindex="-1"><span><span class="zh" lang="zh">${c.zh}</span>${esc(c.short)}</span><button type="button" data-remove="${i}" aria-label="Take ${esc(c.name)} out">${icon('x')}</button></li>`
      : `<li class="slot" tabindex="-1">Compartment ${i + 1}<br>empty</li>`;
  }).join('');
  const full = !slots.includes(null);
  choicesEl.querySelectorAll('[data-choice]').forEach((b) => { b.disabled = full; });
  totalEl.textContent = fmtPrice(giftTotal());
  addBtn.disabled = !full;
  addBtn.title = full ? '' : 'Fill all four compartments first';
  lidBtn.disabled = !slots.some(Boolean);
  drawBand();
}

function setLid(closed) {
  lidClosed = closed;
  lidBtn.textContent = closed ? 'Open the lid' : 'Close the lid';
  box?.lid(closed);
}

// the band: four panels, front / right / back / left, in the box's proportions
const BOX = { w: 2.0, h: 0.62, d: 1.44, wall: 0.06 };
const CUSHION = 0.09; // height of the silk pads in the compartments
const PANELS = [BOX.w, BOX.d, BOX.w, BOX.d];
function drawBand() {
  const g = bandCanvas.getContext('2d');
  const W = bandCanvas.width, H = bandCanvas.height;
  const total = PANELS.reduce((a, b) => a + b);
  const xs = [0];
  PANELS.forEach((p) => xs.push(xs[xs.length - 1] + (p / total) * W));
  g.fillStyle = '#ede3cd'; g.fillRect(0, 0, W, H);
  // paper grain
  for (let i = 0; i < 1400; i++) {
    g.fillStyle = `rgba(61,38,24,${Math.random() * 0.06})`;
    g.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 3, 1);
  }
  g.strokeStyle = '#a6321f'; g.lineWidth = 4;
  g.strokeRect(9, 9, W - 18, H - 18);
  g.lineWidth = 1.5; g.strokeRect(17, 17, W - 34, H - 34);
  // folds
  g.setLineDash([8, 8]); g.strokeStyle = 'rgba(31,21,14,.4)'; g.lineWidth = 2;
  xs.slice(1, -1).forEach((x) => { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); });
  g.setLineDash([]);
  const name = nameInput.value.trim();
  const chosen = slots.filter(Boolean).map(choiceById);
  // front: seal, house name, who it is for
  const fx = xs[0], fw = xs[1] - xs[0];
  g.fillStyle = '#a6321f'; g.fillRect(fx + 34, 26, 118, 118);
  g.fillStyle = '#f8ecd8'; g.font = '900 50px "Noto Serif SC", serif'; g.textAlign = 'center';
  g.fillText('汇', fx + 93, 80); g.fillText('记', fx + 93, 134);
  g.textAlign = 'left'; g.fillStyle = '#1f150e';
  g.font = '100px "League Gothic", sans-serif';
  g.fillText('HUI JI', fx + 176, 104);
  g.font = '700 25px "Courier Prime", monospace';
  g.fillText(name ? `FOR ${name.toUpperCase()}` : 'A BOX OF FOUR', fx + 178, 140, fw - 200);
  // right: the contents
  const rx = xs[1];
  g.font = '700 20px "Courier Prime", monospace';
  g.fillText('INSIDE', rx + 30, 46);
  g.font = '400 20px "Courier Prime", monospace';
  for (let i = 0; i < 4; i++) {
    const c = chosen[i];
    g.fillText(`${i + 1}. ${c ? c.short : '\u2014'}`, rx + 30, 74 + i * 22, xs[2] - rx - 50);
  }
  // back: address
  const bx = xs[2];
  g.font = '72px "League Gothic", sans-serif'; g.fillStyle = '#a6321f';
  g.fillText('PACKED BY HAND', bx + 40, 96);
  g.font = '700 22px "Courier Prime", monospace'; g.fillStyle = '#1f150e';
  g.fillText('LANE 41 \u00b7 SHANGHAI \u00b7 SINCE 1989', bx + 42, 134);
  // left: what it is
  const lx = xs[3];
  g.font = '900 76px "Noto Serif SC", serif'; g.fillStyle = '#a6321f'; g.textAlign = 'center';
  g.fillText('礼盒', lx + (W - lx) / 2, 114);
  g.textAlign = 'left';
  if (box) box.bandChanged();
}

// --- 3D box ---
let box = null;
const giftHost = document.querySelector('[data-gift-stage]');
paintGift();
document.fonts.ready.then(drawBand);

if (webglAvailable()) {
  buildBox().then((b) => { box = b; drawBand(); slots.forEach((id, i) => id && box.place(i, choiceById(id), true)); })
    .catch((e) => { console.error(e); giftHost.classList.remove('cutout--loading'); giftHost.insertAdjacentHTML('beforeend', '<p class="cutout__fallback">The box could not be drawn. You can still fill it below.</p>'); });
} else {
  giftHost.classList.remove('cutout--loading');
  giftHost.insertAdjacentHTML('beforeend', '<p class="cutout__fallback">This browser cannot draw 3D. The band above still shows what we will print.</p>');
}

function woodTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#a8713f'; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 2) {
    const wob = Math.sin(y * 0.045) * 6 + Math.sin(y * 0.013) * 14;
    g.fillStyle = `rgba(${Math.random() < 0.5 ? '70,38,16' : '196,140,86'},${0.05 + Math.random() * 0.12})`;
    g.fillRect(0, y + wob * 0.05, 512, 1 + Math.random() * 2);
  }
  for (let k = 0; k < 7; k++) {
    g.strokeStyle = 'rgba(64,32,12,.25)'; g.lineWidth = 1.5;
    g.beginPath();
    const y0 = Math.random() * 512;
    for (let x = 0; x <= 512; x += 16) g.lineTo(x, y0 + Math.sin(x * 0.02 + k) * 10);
    g.stroke();
  }
  const t = canvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function labelCanvas(item) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  const paper = { puer: '#ede3cd', news: '#d3cdbf', ticket: '#dcc193', stain: '#c99a63', kraft: '#b88a5a', roast: '#3d2618' }[item.tea?.paper || 'puer'];
  const dark = item.tea?.paper === 'roast';
  g.fillStyle = paper; g.fillRect(0, 0, 512, 256);
  g.fillStyle = '#a6321f'; g.fillRect(0, 22, 512, 6); g.fillRect(0, 228, 512, 6);
  // the label repeats twice around the tin
  for (const ox of [0, 256]) {
    g.fillStyle = dark ? '#f8ecd8' : '#a6321f';
    g.font = '900 64px "Noto Serif SC", serif'; g.textAlign = 'center';
    const zh = item.zh || '茶';
    [...zh.slice(0, 2)].forEach((ch, i) => g.fillText(ch, ox + 128, 110 + i * 68));
    g.fillStyle = dark ? '#d9c4a0' : '#1f150e';
    g.font = '700 18px "Courier Prime", monospace';
    g.fillText((item.short || '').toUpperCase().slice(0, 18), ox + 128, 214);
  }
  return canvasTexture(c);
}

function cakeTexture(item) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#ede3cd'; g.fillRect(0, 0, 512, 512);
  g.strokeStyle = '#a6321f'; g.lineWidth = 6;
  g.beginPath(); g.arc(256, 256, 236, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 2; g.beginPath(); g.arc(256, 256, 214, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#a6321f'; g.textAlign = 'center';
  g.font = '900 30px "Noto Serif SC", serif';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    g.save(); g.translate(256 + Math.cos(a) * 176, 256 + Math.sin(a) * 176); g.rotate(a + Math.PI / 2); g.fillText('茶', 0, 10); g.restore();
  }
  g.font = '900 150px "Noto Serif SC", serif';
  g.fillText(item.zh.slice(0, 1), 256, 300);
  return canvasTexture(c);
}

async function buildBox() {
  const stage = createStage(giftHost, { fov: 28, camera: [0, 4.1, 3.9], target: [0, 0.1, 0.05], label: 'A wooden gift box with four compartments' });
  const root = new THREE.Group();
  root.rotation.y = -0.35;
  stage.scene.add(root);
  dragToTurn(stage, (dv) => { root.rotation.y += dv; });

  // soft shadows: the box sits on the table, the walls shade what lies inside
  const { renderer, scene } = stage;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene.traverse((n) => {
    if (!n.isDirectionalLight) return;
    n.castShadow = true;
    n.shadow.mapSize.set(2048, 2048);
    n.shadow.bias = -0.0004;
    n.shadow.normalBias = 0.02;
    n.shadow.radius = 6;
    Object.assign(n.shadow.camera, { left: -2.4, right: 2.4, top: 2.4, bottom: -2.4, near: 0.5, far: 12 });
  });
  const table = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.ShadowMaterial({ opacity: 0.38 }));
  table.rotation.x = -Math.PI / 2;
  table.receiveShadow = true;
  scene.add(table);

  const wood = new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.72, color: 0xffffff });
  const darkWood = new THREE.MeshStandardMaterial({ map: wood.map, roughness: 0.8, color: 0xd8b48e });
  // the compartments are padded with red silk
  const silk = new THREE.MeshPhysicalMaterial({ color: 0x8c2418, roughness: 0.42, sheen: 1, sheenRoughness: 0.35, sheenColor: new THREE.Color(0xff9a7a) });
  const add = (w, h, d, x, y, z, m = wood) => { const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; root.add(mesh); return mesh; };
  const { w, h, d, wall } = BOX;
  add(w, wall, d, 0, wall / 2, 0);
  add(w, h, wall, 0, h / 2, d / 2 - wall / 2);
  add(w, h, wall, 0, h / 2, -d / 2 + wall / 2);
  add(wall, h, d - 2 * wall, w / 2 - wall / 2, h / 2, 0);
  add(wall, h, d - 2 * wall, -w / 2 + wall / 2, h / 2, 0);
  add(wall * 0.6, h * 0.82, d - 2 * wall, 0, (h * 0.82) / 2, 0, darkWood);
  add(w - 2 * wall, h * 0.82, wall * 0.6, 0, (h * 0.82) / 2, 0, darkWood);
  const cw = (w - 2 * wall - wall * 0.6) / 2, cd = (d - 2 * wall - wall * 0.6) / 2;
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const pad = new THREE.Mesh(cushionGeometry(cw - 0.01, cd - 0.01, CUSHION), silk);
    pad.position.set(x * (cw / 2 + wall * 0.3), wall, z * (cd / 2 + wall * 0.3));
    pad.receiveShadow = true;
    root.add(pad);
  }

  // when open, the lid stands on the table and leans on the back wall
  const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, 0.07, d + 0.02), wood);
  lidMesh.castShadow = lidMesh.receiveShadow = true;
  const lidPivot = new THREE.Group();
  lidPivot.add(lidMesh);
  root.add(lidPivot);
  const lean = 0.33, half = (d + 0.02) / 2, foot = -d / 2 - h * Math.tan(lean);
  const OPEN = { y: half * Math.cos(lean) + 0.035 * Math.sin(lean) + 0.012, z: foot + half * Math.sin(lean) - 0.035 * Math.cos(lean), rx: -(Math.PI / 2 - lean) };
  const SHUT = { y: h + 0.035, z: 0, rx: 0 };
  const setLidPose = (p) => { lidPivot.position.set(0, p.y, p.z); lidPivot.rotation.x = p.rx; };
  setLidPose(OPEN);
  let lidT = 0;

  // band around the sides
  const bandTex = canvasTexture(bandCanvas);
  const band = new THREE.Mesh(bandGeometry(w + 0.012, d + 0.012, 0.42), new THREE.MeshStandardMaterial({ map: bandTex, roughness: 0.9 }));
  band.position.y = h * 0.52;
  root.add(band);

  const anchors = [[-w / 4, -d / 4], [w / 4, -d / 4], [-w / 4, d / 4], [w / 4, d / 4]];
  const items = [null, null, null, null];

  const cupModel = loadModel('cup', 0.6, (n) => /Line00[78]|Tea/.test(n.name));
  const sachetModel = loadModel('sachet', 0.62);

  async function makeItem(c) {
    if (c.kind === 'tin') {
      const r = 0.23, ht = 0.5;
      const metal = new THREE.MeshStandardMaterial({ color: 0xb08d57, metalness: 0.85, roughness: 0.35 });
      const tin = new THREE.Mesh(new THREE.CylinderGeometry(r, r, ht, 48), [new THREE.MeshStandardMaterial({ map: labelCanvas(c), roughness: 0.75 }), metal, metal]);
      tin.position.y = ht / 2 + wall + CUSHION * 0.6;
      const g = new THREE.Group(); g.add(tin);
      const lidTop = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.01, r + 0.01, 0.06, 48), metal);
      lidTop.position.y = ht + wall + CUSHION * 0.6 + 0.01; g.add(lidTop);
      g.rotation.y = Math.random() * 0.6 - 0.3;
      return g;
    }
    if (c.kind === 'cake') {
      const paper = new THREE.MeshStandardMaterial({ color: 0xede3cd, roughness: 0.95 });
      const cake = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.3, 0.11, 56), [paper, new THREE.MeshStandardMaterial({ map: cakeTexture(c), roughness: 0.95 }), paper]);
      // the cake leans against the compartment wall, its wrapper facing up
      cake.rotation.x = -0.32;
      cake.position.set(0, wall + CUSHION * 0.7 + 0.12, 0.02);
      const g = new THREE.Group(); g.add(cake);
      g.rotation.y = Math.random() * 0.5 - 0.25;
      return g;
    }
    if (c.kind === 'sachets') {
      const base = await sachetModel;
      const g = new THREE.Group();
      // three sachets stand on end and lean forward, fanned like cards, so each one shows over the wall
      for (let k = 0; k < 3; k++) {
        const s = base.clone(true);
        s.position.z = base.userData.size.z / 2; // pivot on the bottom edge
        const stand = new THREE.Group();
        stand.add(s);
        stand.rotation.set(-(Math.PI / 2 - 0.42), (k - 1) * 0.3, 0, 'YXZ');
        stand.position.set((k - 1) * 0.2, wall + CUSHION * 0.5, -0.22 + Math.abs(k - 1) * 0.04);
        g.add(stand);
      }
      return g;
    }
    const cup = (await cupModel).clone(true);
    cup.position.y = wall + CUSHION * 0.6;
    const g = new THREE.Group(); g.add(cup);
    addPaperEdge(g, 0.006, '#f4ead6');
    return g;
  }

  giftHost.classList.remove('cutout--loading');
  stage.render();

  return {
    async place(i, c, instant = false) {
      const obj = await makeItem(c);
      if (slots[i] !== c.id) return; // changed while loading
      if (items[i]) root.remove(items[i]);
      items[i] = obj;
      obj.traverse((n) => { if (n.isMesh && !n.userData.isEdge) n.castShadow = n.receiveShadow = true; });
      obj.position.x = anchors[i][0];
      obj.position.z = anchors[i][1];
      root.add(obj);
      if (instant) { stage.render(); return; }
      obj.position.y = 1.2;
      await tween(stage, 420, (p) => { obj.position.y = 1.2 * (1 - p); });
    },
    async remove(i) {
      const obj = items[i];
      if (!obj) return;
      items[i] = null;
      await tween(stage, 260, (p) => { obj.position.y = p * 1.2; obj.scale.setScalar(1 - p * 0.6); });
      root.remove(obj);
      stage.render();
    },
    lid(closed) {
      const from = lidT, to = closed ? 1 : 0;
      tween(stage, 520, (p) => {
        lidT = from + (to - from) * p;
        setLidPose({ y: OPEN.y + (SHUT.y - OPEN.y) * lidT, z: OPEN.z + (SHUT.z - OPEN.z) * lidT, rx: OPEN.rx + (SHUT.rx - OPEN.rx) * lidT });
      });
    },
    bandChanged() { bandTex.needsUpdate = true; stage.render(); },
  };
}

// a padded silk cushion: a flat sheet that swells in the middle and tucks in at the edges
function cushionGeometry(w, d, height) {
  const geo = new THREE.PlaneGeometry(w, d, 28, 20);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / (w / 2), v = p.getZ(i) / (d / 2);
    const swell = Math.pow(Math.max(0, 1 - u * u), 0.35) * Math.pow(Math.max(0, 1 - v * v), 0.35);
    // a few soft folds in the silk
    const fold = 0.06 * Math.sin(u * 5.3 + v * 2.1) * Math.sin(v * 3.7 - u);
    p.setY(i, height * swell * (1 + fold));
  }
  geo.computeVertexNormals();
  return geo;
}

// a strip that wraps the four sides of the box; u runs around, v up
function bandGeometry(w, d, bh) {
  const pts = [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2], [-w / 2, d / 2]];
  const total = 2 * (w + d);
  const pos = [], uv = [];
  let s = 0;
  for (let i = 0; i < 4; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1];
    const len = Math.hypot(x1 - x0, z1 - z0);
    const u0 = s / total, u1 = (s + len) / total;
    s += len;
    const y0 = -bh / 2, y1 = bh / 2;
    pos.push(x0, y0, z0, x1, y0, z1, x1, y1, z1, x0, y0, z0, x1, y1, z1, x0, y1, z0);
    uv.push(u0, 0, u1, 0, u1, 1, u0, 0, u1, 1, u0, 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}
