import { esc } from './common.js';

// ---------------------------------------------------------------
// The twelve gardens
// ---------------------------------------------------------------
const GARDENS = [
  ['Meijiawu terraces', 'West Lake, Hangzhou, Zhejiang', 'Xi Hu Long Jing', '西湖龙井', 'Early April'],
  ['Loquat orchard rows', 'Dongting Mountain, Suzhou, Jiangsu', 'Bi Luo Chun', '碧螺春', 'Late March'],
  ['The jasmine sheds', 'Fuzhou, Fujian', 'Jasmine Dragon Pearls', '茉莉龙珠', 'August nights'],
  ['North slope of the island', 'Junshan, Dongting Lake, Hunan', 'Junshan Yin Zhen', '君山银针', 'April'],
  ['Taimu foothills', 'Fuding, Fujian', 'Bai Hao Yin Zhen, Shou Mei', '白毫银针', 'March'],
  ['Xiping', 'Anxi, Fujian', 'Tie Guan Yin', '铁观音', 'October'],
  ['Niulankeng', 'Wuyi Mountains, Fujian', 'Da Hong Pao', '大红袍', 'May'],
  ['Wudong old bushes', 'Phoenix Mountain, Chaozhou, Guangdong', 'Mi Lan Xiang Dan Cong', '凤凰单丛', 'April'],
  ['Big-leaf trees', 'Fengqing, Lincang, Yunnan', 'Dian Hong', '滇红', 'March'],
  ['Tongmu village', 'Wuyi Mountains, Fujian', 'Zheng Shan Xiao Zhong', '正山小种', 'May'],
  ['Yiwu old trees', 'Xishuangbanna, Yunnan', 'Sheng pu’er', '生普', 'April'],
  ['Menghai', 'Xishuangbanna, Yunnan', 'Shou pu’er', '熟普', 'Pressed in winter'],
];
document.querySelector('[data-gardens]').innerHTML = GARDENS.map((g, i) => `
  <tr><td>${String(i + 1).padStart(2, '0')}</td><td>${esc(g[0])}</td><td data-label="Region">${esc(g[1])}</td><td data-label="Tea"><span class="zh" lang="zh">${g[3]}</span> ${esc(g[2])}</td><td data-label="We visit">${esc(g[4])}</td></tr>`).join('');

// ---------------------------------------------------------------
// Hold a seat (kept in this browser only)
// ---------------------------------------------------------------
const KEY = 'huiji-seat-v1';
const host = document.querySelector('[data-booking-host]');
const form = document.querySelector('[data-booking]');
const FLIGHTS = { none: 'just tea', greens: 'greens and whites flight', wuyi: 'rock oolong flight', puer: 'pu’er flight' };
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = new Date();
form.date.min = iso(today);
const max = new Date(today); max.setDate(max.getDate() + 60);
form.date.max = iso(max);
{
  const next = new Date(today);
  next.setDate(next.getDate() + 1);
  if (next.getDay() === 1) next.setDate(next.getDate() + 1);
  form.date.value = iso(next);
}

function setError(input, id, msg) {
  const el = document.getElementById(id);
  el.hidden = !msg;
  el.textContent = msg || '';
  input.setAttribute('aria-invalid', msg ? 'true' : 'false');
  return !msg;
}

function checkDate() {
  const v = form.date.value;
  if (!v) return setError(form.date, 'err-date', 'Choose a day for your visit.');
  const d = new Date(v + 'T12:00');
  if (v < form.date.min) return setError(form.date, 'err-date', 'That day has passed. Choose today or later.');
  if (v > form.date.max) return setError(form.date, 'err-date', 'We take seats up to 60 days ahead.');
  if (d.getDay() === 1) return setError(form.date, 'err-date', 'The tea room is closed on Mondays. Try Tuesday.');
  return setError(form.date, 'err-date', '');
}
function checkName() {
  return setError(form.name, 'err-name', form.name.value.trim() ? '' : 'Tell us whose name to put on the seat.');
}
form.date.addEventListener('change', checkDate);
form.name.addEventListener('blur', () => { if (form.name.getAttribute('aria-invalid') === 'true') checkName(); });

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const ok = [checkDate(), checkName()];
  if (ok.includes(false)) {
    (ok[0] ? form.name : form.date).focus();
    return;
  }
  const seat = {
    date: form.date.value, time: form.time.value, guests: Number(form.guests.value),
    flight: form.flight.value, name: form.name.value.trim(),
    code: 'L41-' + Math.floor(100 + Math.random() * 900),
  };
  try { localStorage.setItem(KEY, JSON.stringify(seat)); } catch { /* still show it */ }
  showSeat(seat, true);
});

function showSeat(seat, focus) {
  const when = new Date(seat.date + 'T12:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  form.hidden = true;
  host.querySelector('.booking__done')?.closest('.booking')?.remove();
  host.insertAdjacentHTML('beforeend', `
    <div class="booking scrap tear-a">
      <div class="booking__done" role="status" tabindex="-1">
        <strong>Seat held</strong>
        <span>${esc(seat.name)}, ${seat.guests} at the counter on ${esc(when)} at ${esc(seat.time)}, ${FLIGHTS[seat.flight]}.</span>
        <span>Ticket ${esc(seat.code)}. A demo: nobody is expecting you.</span>
      </div>
      <div><button class="stub stub--puer stub--small" type="button" data-cancel>Give the seat back</button></div>
    </div>`);
  const done = host.querySelector('.booking__done');
  if (focus) done.focus();
  host.querySelector('[data-cancel]').addEventListener('click', () => {
    try { localStorage.removeItem(KEY); } catch { /* nothing kept */ }
    done.closest('.booking').remove();
    form.hidden = false;
    form.date.focus();
  });
}

try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (saved && saved.date >= iso(today)) showSeat(saved, false);
} catch { /* no saved seat */ }
