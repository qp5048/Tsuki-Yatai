// Shared by every page: icons, the bag (a counter receipt), toasts.
import { teaById, fmtPrice } from './data.js';

// Lucide icons (ISC licence), drawn at one stroke weight.
const ICONS = {
  bag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
  arrow: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  minus: '<path d="M5 12h14"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  rotate: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
};
export const icon = (name, cls = 'icon') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[name]}</svg>`;

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------------------------------------------------------------
// Bag store (localStorage, demo only)
// ---------------------------------------------------------------
const KEY = 'huiji-bag-v1';
const listeners = new Set();
let items = read();

function read() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(v) ? v.filter((i) => i && i.key && i.qty > 0) : [];
  } catch { return []; }
}
function write() {
  try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { /* private mode: the bag lives for this page only */ }
  listeners.forEach((fn) => fn());
}
addEventListener('storage', (e) => { if (e.key === KEY) { items = read(); listeners.forEach((fn) => fn()); } });

export const bag = {
  items: () => items,
  count: () => items.reduce((a, i) => a + i.qty, 0),
  total: () => items.reduce((a, i) => a + i.qty * i.price, 0),
  on: (fn) => listeners.add(fn),
  add(item) {
    const found = items.find((i) => i.key === item.key);
    if (found) found.qty = Math.min(20, found.qty + (item.qty || 1));
    else items.push({ ...item, qty: item.qty || 1 });
    write();
  },
  setQty(key, qty) {
    items = qty > 0 ? items.map((i) => (i.key === key ? { ...i, qty: Math.min(20, qty) } : i)) : items.filter((i) => i.key !== key);
    write();
  },
  clear() { items = []; write(); },
};

export function addTeaToBag(id, sizeId) {
  const tea = teaById(id);
  const size = tea.sizes.find((s) => s.id === sizeId) || tea.sizes[0];
  bag.add({ key: `${tea.id}:${size.id}`, name: tea.name, zh: tea.zh, detail: size.label, price: size.price });
  toast(`${tea.name}, ${size.label} is in your bag.`, 'Open bag', openBag);
  bump();
}

// ---------------------------------------------------------------
// Header counter
// ---------------------------------------------------------------
function paintCount() {
  document.querySelectorAll('[data-bag-count]').forEach((el) => { el.textContent = bag.count(); });
  document.querySelectorAll('[data-bag-open]').forEach((b) => b.setAttribute('aria-label', `Open bag, ${bag.count()} item${bag.count() === 1 ? '' : 's'}`));
}
function bump() {
  document.querySelectorAll('.bag-stub').forEach((b) => { b.classList.remove('is-bumped'); void b.offsetWidth; b.classList.add('is-bumped'); });
}

// ---------------------------------------------------------------
// Bag dialog: a receipt from the counter
// ---------------------------------------------------------------
let dialog;
function buildBag() {
  dialog = document.createElement('dialog');
  dialog.className = 'bag';
  dialog.setAttribute('aria-labelledby', 'bag-title');
  dialog.innerHTML = `
    <div class="bag__paper">
      <div class="bag__head">
        <div>
          <h2 class="bag__title" id="bag-title">Your bag</h2>
          <p class="bag__meta">Hui Ji counter receipt &middot; Lane 41</p>
        </div>
        <button class="bag__close" type="button" data-bag-close aria-label="Close bag">${icon('x')}</button>
      </div>
      <ul class="bag__list" data-bag-list></ul>
      <div class="bag__foot">
        <p class="bag__total"><span>Total</span><span data-bag-total></span></p>
        <p class="bag__note">Demo shop: prices are invented and nothing is charged.</p>
        <button class="stub stub--seal" type="button" data-bag-order>Place order ${'<span class="stub__tail">' + icon('arrow') + '</span>'}</button>
      </div>
    </div>`;
  document.body.append(dialog);
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
    const close = e.target.closest('[data-bag-close]');
    if (close) dialog.close();
    const step = e.target.closest('[data-step]');
    if (step) {
      const it = items.find((i) => i.key === step.dataset.key);
      if (it) bag.setQty(it.key, it.qty + Number(step.dataset.step));
    }
    if (e.target.closest('[data-bag-order]')) placeOrder();
  });
  bag.on(paintBag);
  paintBag();
}

function paintBag() {
  if (!dialog) return;
  const list = dialog.querySelector('[data-bag-list]');
  const order = dialog.querySelector('[data-bag-order]');
  if (!items.length) {
    list.innerHTML = `<li class="bag__empty"><strong>Nothing weighed yet</strong>Pick a tea at the counter, or build a gift box.<br><br><a class="fist-link" href="shop.html">Go to the shop ${icon('arrow')}</a></li>`;
  } else {
    list.innerHTML = items.map((i) => `
      <li class="bag__row">
        <p class="bag__name">${i.zh ? `<span class="zh">${esc(i.zh)}</span>` : ''}${esc(i.name)}</p>
        <p class="bag__price">${fmtPrice(i.price * i.qty)}</p>
        <p class="bag__detail">${esc(i.detail)} &middot; ${fmtPrice(i.price)} each</p>
        <div class="bag__qty">
          <button type="button" data-step="-1" data-key="${esc(i.key)}" aria-label="One fewer ${esc(i.name)}">${icon('minus')}</button>
          <output aria-label="Quantity">${i.qty}</output>
          <button type="button" data-step="1" data-key="${esc(i.key)}" aria-label="One more ${esc(i.name)}">${icon('plus')}</button>
        </div>
      </li>`).join('');
  }
  dialog.querySelector('[data-bag-total]').textContent = fmtPrice(bag.total());
  order.disabled = !items.length;
}

function placeOrder() {
  if (!items.length) return;
  const paper = dialog.querySelector('.bag__paper');
  const n = 'HJ-' + String(Math.floor(1000 + Math.random() * 9000));
  const stamp = document.createElement('p');
  stamp.className = 'bag__stamp';
  stamp.setAttribute('role', 'status');
  stamp.innerHTML = `Order noted<small>${n} &middot; demo, nothing charged</small>`;
  paper.append(stamp);
  setTimeout(() => { bag.clear(); }, 900);
  setTimeout(() => { stamp.remove(); dialog.close(); toast(`Order ${n} noted. This is a demo, so no tea will arrive.`); }, 2600);
}

export function openBag() {
  if (!dialog) buildBag();
  if (!dialog.open) dialog.showModal();
}

// ---------------------------------------------------------------
// Toast
// ---------------------------------------------------------------
let toastEl, toastTimer;
export function toast(message, actionLabel, action) {
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.className = 'toast';
    toastEl.setAttribute('role', 'status');
    toastEl.hidden = true;
    document.body.append(toastEl);
  }
  toastEl.innerHTML = `<span>${esc(message)}</span>${actionLabel ? `<button type="button">${esc(actionLabel)}</button>` : ''}`;
  if (actionLabel) toastEl.querySelector('button').addEventListener('click', () => { toastEl.hidden = true; action(); });
  toastEl.hidden = false;
  toastEl.classList.remove('is-in'); void toastEl.offsetWidth; toastEl.classList.add('is-in');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.hidden = true; }, 4200);
}

// ---------------------------------------------------------------
// Boot
// ---------------------------------------------------------------
document.querySelectorAll('[data-bag-open]').forEach((b) => b.addEventListener('click', openBag));
bag.on(paintCount);
paintCount();
buildBag();
