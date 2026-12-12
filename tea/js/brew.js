import { icon, esc } from './common.js';
import { TEAS, teaById, strength, leafAfter, nextIdealSecs, liquorColour, verdict, steepPlan } from './data.js';
import { webglAvailable, createStage, reduced } from './stage.js';
import { loadPour } from './pour-data.js';
import { createPour } from './pour.js';

const $ = (s) => document.querySelector(s);
const DEBUG = new URLSearchParams(location.search).has('debug'); // read before syncUrl rewrites the address
const teasEl = $('[data-teas]');
const tempIn = $('[data-temp]');
const tempOut = $('[data-temp-out]');
const tempHint = $('[data-temp-hint]');
const pourWaterBtn = $('[data-pour-water]');
const pourCupBtns = document.querySelectorAll('[data-pour-cup]');
const stagePour = $('.stage-pour');
const step2 = $('[data-step2]');
const step3 = $('[data-step3]');
const strip = $('[data-strip]');
const axis = $('[data-axis]');
const aim = $('[data-aim]');
const secsEl = $('[data-secs]');
const phaseEl = $('[data-phase]');
const live = $('[data-live]');
const result = $('[data-result]');
const infusionsEl = $('[data-infusions]');

// ---------------------------------------------------------------
// Session state
// ---------------------------------------------------------------
const s = {
  tea: teaById(new URLSearchParams(location.search).get('tea')) || teaById('da-hong-pao'),
  temp: 95,
  left: 1,          // flavour still in the leaf
  phase: 'empty',   // empty | pouring | steeping | serving | served
  start: 0,
  secs: 0,
  log: [],
};
{
  const t = Number(new URLSearchParams(location.search).get('temp'));
  s.temp = t >= 60 && t <= 100 ? t : s.tea.brew.temp;
}

teasEl.innerHTML = TEAS.map((t) => `<button type="button" data-tea="${t.id}" aria-pressed="false"><span class="zh" lang="zh" aria-hidden="true">${t.zh}</span>${esc(t.name.replace(/ (19|20)\d\d$/, ''))}</button>`).join('');
$('[data-guide]').innerHTML = TEAS.map((t) => {
  const b = t.brew;
  const plan = steepPlan(t);
  return `<tr><td><span class="zh" lang="zh">${t.zh}</span>${esc(t.name)}</td><td data-label="Leaf">${b.grams} g</td><td data-label="Water">${b.temp} &deg;C</td><td data-label="First steeps">${plan.slice(0, 3).join(', ')} s</td><td data-label="Infusions">${plan.length}</td><td><a href="?tea=${t.id}" data-try="${t.id}">Brew it</a></td></tr>`;
}).join('');

function say(msg) { live.textContent = msg; }

function chartSpan() { return Math.max(30, Math.min(120, Math.ceil((s.tea.brew.secs * 3) / 10) * 10)); }

function paintControls() {
  teasEl.querySelectorAll('[data-tea]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tea === s.tea.id)));
  tempIn.value = s.temp;
  tempOut.textContent = `${s.temp} °C`;
  const diff = s.temp - s.tea.brew.temp;
  tempHint.textContent = diff === 0 ? `Right for ${s.tea.name}.` : `${s.tea.name} likes ${s.tea.brew.temp} °C${s.tea.delicate && diff >= 8 ? ': this will scald it.' : '.'}`;
  const busy = s.phase === 'pouring' || s.phase === 'serving';
  const canWater = (s.phase === 'empty') && !busy;
  pourWaterBtn.disabled = !canWater;
  tempIn.disabled = !canWater;
  teasEl.querySelectorAll('button').forEach((b) => { b.disabled = busy || s.phase === 'steeping'; });
  step2.classList.toggle('is-off', !canWater);
  step3.classList.toggle('is-off', s.phase !== 'steeping');
  pourCupBtns.forEach((b) => { b.disabled = s.phase !== 'steeping'; });
  stagePour.hidden = s.phase !== 'steeping';
  paintStrip();
  const next = s.log.length ? nextIdealSecs(s.tea, s.temp, s.left) : s.tea.brew.secs;
  aim.textContent = next == null
    ? 'This leaf is nearly spent. Start fresh for a full cup.'
    : `Aim for about ${next} s${s.log.length ? ` for infusion ${s.log.length + 1}` : ''} at ${s.temp} °C.`;
  $('[data-buy-link]').href = `shop.html?tea=${s.tea.id}`;
}

function paintStrip() {
  const span = chartSpan();
  const n = 30;
  strip.innerHTML = Array.from({ length: n }, (_, i) => {
    const t = ((i + 0.5) / n) * span;
    const past = s.phase === 'steeping' ? t <= s.secs : true;
    return `<span style="background:${liquorColour(s.tea, strength(s.tea, s.temp, t, s.left, s.log.length > 0))};opacity:${past ? 1 : 0.35}"></span>`;
  }).join('');
  axis.innerHTML = [0, span / 2, span].map((v) => `<span>${Math.round(v)} s</span>`).join('');
}

function syncUrl(push) {
  const url = `${location.pathname}?tea=${s.tea.id}&temp=${s.temp}`;
  history[push ? 'pushState' : 'replaceState']({ tea: s.tea.id, temp: s.temp }, '', url);
}

function chooseTea(id, push = true) {
  const t = teaById(id);
  if (!t || s.phase === 'steeping' || s.phase === 'pouring' || s.phase === 'serving') return;
  s.tea = t;
  s.temp = t.brew.temp;
  freshLeaf(false);
  syncUrl(push);
  say(`${t.name} in the pot. Water at ${t.brew.temp} degrees suits it.`);
}

function freshLeaf(announce = true) {
  s.left = 1;
  s.log = [];
  s.phase = 'empty';
  s.secs = 0;
  result.hidden = true;
  infusionsEl.innerHTML = '';
  secsEl.textContent = '0 s';
  phaseEl.textContent = 'Pot is empty';
  scene?.steam(false);
  scene?.reset();
  paintControls();
  if (announce) say('Fresh leaf in the pot.');
}

teasEl.addEventListener('click', (e) => { const b = e.target.closest('[data-tea]'); if (b) chooseTea(b.dataset.tea); });
$('[data-guide]').addEventListener('click', (e) => {
  const a = e.target.closest('[data-try]');
  if (!a) return;
  e.preventDefault();
  if (s.phase === 'steeping') return;
  chooseTea(a.dataset.try);
  $('.table').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
});
tempIn.addEventListener('input', () => { s.temp = Number(tempIn.value); paintControls(); });
tempIn.addEventListener('change', () => syncUrl(false));
addEventListener('popstate', () => {
  const p = new URLSearchParams(location.search);
  if (teaById(p.get('tea')) && s.phase !== 'steeping') {
    s.tea = teaById(p.get('tea'));
    const t = Number(p.get('temp'));
    s.temp = t >= 60 && t <= 100 ? t : s.tea.brew.temp;
    freshLeaf(false);
  }
});

// ---------------------------------------------------------------
// Water onto the leaf, then tea into the cup
// ---------------------------------------------------------------
let timer = 0;
pourWaterBtn.addEventListener('click', () => {
  if (s.phase !== 'empty') return;
  say(`Water at ${s.temp} degrees is on the leaf.`);
  showStage();
  scene?.steam(true);
  s.phase = 'steeping';
  s.start = performance.now();
  s.secs = 0;
  phaseEl.textContent = 'Steeping';
  paintControls();
  say('Steeping. Pour into the cup when you are ready.');
  stagePour.focus({ preventScroll: true });
  clearInterval(timer);
  timer = setInterval(() => {
    s.secs = Math.min(600, (performance.now() - s.start) / 1000);
    secsEl.textContent = `${Math.floor(s.secs)} s`;
    paintStrip();
  }, 250);
});

pourCupBtns.forEach((b) => b.addEventListener('click', pourIntoCup));
async function pourIntoCup() {
  if (s.phase !== 'steeping') return;
  clearInterval(timer);
  s.secs = (performance.now() - s.start) / 1000;
  const secs = Math.max(1, Math.round(s.secs));
  const st = strength(s.tea, s.temp, secs, s.left, s.log.length > 0);
  const colour = liquorColour(s.tea, st);
  s.phase = 'serving';
  secsEl.textContent = `${secs} s`;
  phaseEl.textContent = 'Pouring the tea';
  paintControls();
  scene?.steam(false);
  scene?.setColour(colour);
  await scene?.play();
  const v = verdict(s.tea, s.temp, st);
  s.log.push({ secs, temp: s.temp, st, colour, word: v.word });
  s.left = leafAfter(s.tea, s.left, st);
  s.phase = 'served';
  phaseEl.textContent = 'In the cup';
  showResult(v, secs, st, colour);
  paintControls();
}

// on phones the controls sit below the table: bring the pour into view
function showStage() {
  const r = host.getBoundingClientRect();
  if (r.top < 0 || r.bottom > innerHeight) host.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
}

function ordinal(n) { return n + (['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : n % 10] || 'th'); }

function showResult(v, secs, st, colour) {
  result.hidden = false;
  $('[data-result-cup]').style.setProperty('--liq', colour);
  $('[data-result-word]').innerHTML = `${esc(v.word)} <span>${s.log.length > 1 ? `&middot; ${ordinal(s.log.length)} pot` : ''}</span>`;
  $('[data-result-note]').textContent = v.note;
  $('[data-result-data]').textContent = `${s.tea.name} · ${s.temp} °C · ${secs} s · strength ${st.toFixed(2)} of an ideal 1.00`;
  infusionsEl.innerHTML = s.log.map((l, i) => `<li><i style="--liq:${l.colour}"></i>${ordinal(i + 1)} &middot; ${l.temp}&deg; &middot; ${l.secs} s &middot; ${l.word}</li>`).join('');
  say(`${v.word}. ${v.note}`);
  $('[data-again]').disabled = nextIdealSecs(s.tea, s.temp, s.left) == null;
  $('[data-again]').focus({ preventScroll: true });
  result.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest' });
}

$('[data-again]').addEventListener('click', async () => {
  if (s.phase !== 'served') return;
  s.phase = 'serving';
  paintControls();
  await scene?.drain();
  s.phase = 'empty';
  secsEl.textContent = '0 s';
  phaseEl.textContent = 'Ready for water';
  paintControls();
  say(`Cup finished. The leaf is ready for infusion ${s.log.length + 1}.`);
  pourWaterBtn.focus({ preventScroll: true });
});
$('[data-fresh]').addEventListener('click', () => { if (s.phase === 'served' || s.phase === 'empty') { freshLeaf(); pourWaterBtn.focus({ preventScroll: true }); } });

// ---------------------------------------------------------------
// 3D table: the teapot pours into the cup (pre-computed, js/pour.js)
// ---------------------------------------------------------------
let scene = null;
const host = $('[data-brew-stage]');
paintControls();
syncUrl(false);

if (webglAvailable()) {
  buildTable().then((sc) => { scene = sc; }).catch((e) => {
    console.error(e);
    host.classList.remove('cutout--loading');
    host.insertAdjacentHTML('beforeend', '<p class="cutout__fallback" style="color:var(--on-roast)">The teapot and cup could not be loaded. The brewing still works: watch the colour strip and the result.</p>');
  });
} else {
  host.classList.remove('cutout--loading');
  host.insertAdjacentHTML('beforeend', '<p class="cutout__fallback" style="color:var(--on-roast)">This browser cannot draw 3D. The brewing still works: watch the colour strip and the result.</p>');
}

async function buildTable() {
  const stage = createStage(host, { fov: 24, camera: [0.2, 3.2, 3.9], target: [-0.4, 0.64, 0], fit: [2.0, 1.55], label: 'A cloisonné teapot pouring into a porcelain cup on the brewing table' });
  const sc = await createPour(stage, { pour: await loadPour() });
  stage.scene.add(sc.group);
  sc.setColour(liquorColour(s.tea, 1));
  if (s.phase === 'steeping') sc.steam(true);
  if (DEBUG) window.__brewScene = sc;
  host.classList.remove('cutout--loading');
  stage.render();
  return sc;
}
