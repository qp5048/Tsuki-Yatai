// Hui Ji catalogue. Everything here is invented for a portfolio piece:
// gardens, harvests and prices are fiction; tea names, regions and
// brewing numbers follow common Chinese practice.

export const FAMILIES = [
  { id: 'green', zh: '绿', name: 'Green', liquor: '#d9cf8a', line: 'Pan-fired the day it is picked. Chestnut, pea shoot, spring air.' },
  { id: 'yellow', zh: '黄', name: 'Yellow', liquor: '#e3cf7f', line: 'Green leaf wrapped warm to mellow. Rare; we keep one.' },
  { id: 'white', zh: '白', name: 'White', liquor: '#e0c98f', line: 'Only withered and dried. Melon and hay young, dates when aged.' },
  { id: 'oolong', zh: '青', name: 'Oolong', liquor: '#c8893e', line: 'Bruised, half-oxidised, often roasted. Orchid to stone fruit.' },
  { id: 'red', zh: '红', name: 'Red', liquor: '#b5521e', line: 'What the West calls black tea. Malt, longan, sweet potato.' },
  { id: 'dark', zh: '黑', name: 'Dark', liquor: '#5e1d0c', line: 'Pressed and aged pu’er. Earth, cocoa, camphor.' },
];

const loose = (p50) => [
  { id: '25', label: '25 g', price: Math.round(p50 * 0.56) },
  { id: '50', label: '50 g', price: p50 },
  { id: '100', label: '100 g', price: Math.round(p50 * 1.85) },
];
const cake = (pCake, pSample) => [
  { id: 'sample', label: '25 g sample', price: pSample },
  { id: 'cake', label: '357 g cake', price: pCake },
];

// brew: grams per 100 ml pot, ideal water temperature, ideal first steep (s), infusions it holds.
// liquor: [thin, ideal, overdone] colours of the cup.
export const TEAS = [
  {
    id: 'long-jing', name: 'Xi Hu Long Jing', zh: '西湖龙井', family: 'green', paper: 'puer',
    region: 'West Lake, Hangzhou, Zhejiang', garden: 'Meijiawu village terraces', harvest: 'Before Qingming, April 2026',
    notes: 'Toasted chestnut, fresh pea, a sweet clean finish.',
    sizes: loose(128), brew: { grams: 5, temp: 80, secs: 20, infusions: 4 },
    liquor: ['#efe9cd', '#d9cf8a', '#b29a46'], delicate: true,
  },
  {
    id: 'bi-luo-chun', name: 'Bi Luo Chun', zh: '碧螺春', family: 'green', paper: 'news',
    region: 'Dongting Mountain, Suzhou, Jiangsu', garden: 'Orchard rows under loquat trees', harvest: 'Early spring, March 2026',
    notes: 'Apricot, sweet corn, downy little spirals.',
    sizes: loose(118), brew: { grams: 4, temp: 80, secs: 15, infusions: 4 },
    liquor: ['#eeead0', '#d6d08e', '#a99c4c'], delicate: true,
  },
  {
    id: 'jasmine-pearls', name: 'Jasmine Dragon Pearls', zh: '茉莉龙珠', family: 'green', paper: 'ticket',
    region: 'Fuzhou, Fujian', garden: 'Scented six times over summer nights', harvest: 'Leaf April, scenting August 2026',
    notes: 'Night jasmine, ripe pear, very clean.',
    sizes: loose(98), brew: { grams: 5, temp: 85, secs: 25, infusions: 4 },
    liquor: ['#f0ead0', '#e2d48f', '#bfa452'], delicate: true,
  },
  {
    id: 'junshan', name: 'Junshan Yin Zhen', zh: '君山银针', family: 'yellow', paper: 'puer',
    region: 'Junshan Island, Dongting Lake, Hunan', garden: 'The island’s north slope', harvest: 'April 2026',
    notes: 'Sweet corn, bamboo shoot, round and mellow.',
    sizes: [{ id: '25', label: '25 g', price: 198 }, { id: '50', label: '50 g', price: 380 }],
    brew: { grams: 5, temp: 82, secs: 30, infusions: 4 },
    liquor: ['#f1ebcc', '#e3cf7f', '#bf9f3f'], delicate: true,
  },
  {
    id: 'yin-zhen', name: 'Bai Hao Yin Zhen', zh: '白毫银针', family: 'white', paper: 'news',
    region: 'Fuding, Fujian', garden: 'Da Bai bushes at Taimu foothills', harvest: 'First buds, March 2026',
    notes: 'Melon rind, fresh hay, wildflower honey.',
    sizes: loose(168), brew: { grams: 5, temp: 85, secs: 35, infusions: 5 },
    liquor: ['#f2ecd4', '#e3d39b', '#c7ad66'], delicate: true,
  },
  {
    id: 'shou-mei', name: 'Shou Mei 2019', zh: '寿眉', family: 'white', paper: 'stain',
    region: 'Fuding, Fujian', garden: 'Late-picked leaf, stored in our loft', harvest: 'Spring 2019, aged seven years',
    notes: 'Dried date, autumn leaves, honey on toast.',
    sizes: loose(58), brew: { grams: 5, temp: 95, secs: 15, infusions: 7 },
    liquor: ['#ecd9ad', '#d9a85a', '#a6672a'],
  },
  {
    id: 'tie-guan-yin', name: 'Tie Guan Yin', zh: '铁观音', family: 'oolong', paper: 'ticket',
    region: 'Anxi, Fujian', garden: 'Xiping township, light roll', harvest: 'Autumn 2026',
    notes: 'Orchid, cultured butter, sweetness that stays.',
    sizes: loose(88), brew: { grams: 7, temp: 95, secs: 20, infusions: 7 },
    liquor: ['#efe6bf', '#d8c46a', '#a88d2e'],
  },
  {
    id: 'da-hong-pao', name: 'Da Hong Pao', zh: '大红袍', family: 'oolong', paper: 'roast',
    region: 'Wuyi Mountains, Fujian', garden: 'Rock gardens of Niulankeng', harvest: 'May 2026, charcoal roasted in July',
    notes: 'Roasted stone fruit, cocoa nib, a mineral finish.',
    sizes: loose(168), brew: { grams: 7, temp: 98, secs: 12, infusions: 8 },
    liquor: ['#ecd3a3', '#b86a2a', '#7a3414'],
  },
  {
    id: 'dan-cong', name: 'Mi Lan Xiang Dan Cong', zh: '凤凰单丛', family: 'oolong', paper: 'kraft',
    region: 'Phoenix Mountain, Chaozhou, Guangdong', garden: 'Single old bushes at Wudong', harvest: 'April 2026',
    notes: 'Honey orchid, lychee, bright and long.',
    sizes: loose(148), brew: { grams: 6, temp: 95, secs: 8, infusions: 8 },
    liquor: ['#efdcae', '#d49a43', '#9b6119'],
  },
  {
    id: 'dian-hong', name: 'Dian Hong', zh: '滇红', family: 'red', paper: 'kraft',
    region: 'Fengqing, Lincang, Yunnan', garden: 'Big-leaf trees at 1,800 m', harvest: 'Spring 2026',
    notes: 'Malt, baked sweet potato, golden tips.',
    sizes: loose(78), brew: { grams: 5, temp: 95, secs: 12, infusions: 6 },
    liquor: ['#e9c79a', '#b5521e', '#7c2a0f'],
  },
  {
    id: 'xiao-zhong', name: 'Zheng Shan Xiao Zhong', zh: '正山小种', family: 'red', paper: 'news',
    region: 'Tongmu, Wuyi Mountains, Fujian', garden: 'Unsmoked, from the village above the river', harvest: 'May 2026',
    notes: 'Dried longan, pine resin, raisin.',
    sizes: loose(128), brew: { grams: 5, temp: 95, secs: 10, infusions: 6 },
    liquor: ['#e8c495', '#b04a1c', '#76270d'],
  },
  {
    id: 'sheng-puer', name: 'Yiwu Sheng Pu’er 2021', zh: '生普', family: 'dark', paper: 'puer',
    region: 'Yiwu, Xishuangbanna, Yunnan', garden: 'Old-tree material, pressed in Menghai', harvest: 'Spring 2021',
    notes: 'Apricot, camphor, bitterness that turns sweet.',
    sizes: cake(298, 48), brew: { grams: 6, temp: 95, secs: 8, infusions: 10 },
    liquor: ['#efdfb0', '#d8a640', '#9a6a1a'],
  },
  {
    id: 'shou-puer', name: 'Menghai Shou Pu’er 2019', zh: '熟普', family: 'dark', paper: 'stain',
    region: 'Menghai, Xishuangbanna, Yunnan', garden: 'Ripened in 2019, rested in our loft', harvest: 'Pressed 2019',
    notes: 'Wet forest floor, cocoa, stewed dates.',
    sizes: cake(238, 38), brew: { grams: 6, temp: 100, secs: 10, infusions: 10 },
    liquor: ['#a0502a', '#5e1d0c', '#2e0b05'],
  },
];

export const teaById = (id) => TEAS.find((t) => t.id === id);
export const familyById = (id) => FAMILIES.find((f) => f.id === id);

// ---------------------------------------------------------------
// Extraction model used by the brewing table and the home page chart.
// Each infusion pulls a share of what is left in the leaf:
//   e = 1 - exp(-k * t), with k rising ~2x per 10 °C,
// and wet, opened leaf gives up flavour faster than dry leaf.
// Strength 1.0 is the ideal first cup at the ideal temperature.
// ---------------------------------------------------------------
const IDEAL_SHARE = 0.3;
const OPENED = 1.6;

export function rate(tea, temp, opened = false) {
  const k0 = -Math.log(1 - IDEAL_SHARE) / tea.brew.secs;
  return k0 * Math.exp((temp - tea.brew.temp) / 15) * (opened ? OPENED : 1);
}

// left: flavour still in the leaf (1 for fresh leaf); opened: leaf already wet
export function strength(tea, temp, secs, left = 1, opened = false) {
  const e = 1 - Math.exp(-rate(tea, temp, opened) * Math.max(0, secs));
  return (left * e) / IDEAL_SHARE;
}

// what remains after an infusion of strength s: a pot of ideal cups
// leaves a quarter of the flavour once the tea's usual infusions are done
export function leafAfter(tea, left, s) {
  const d = 1 - Math.pow(0.25, 1 / tea.brew.infusions);
  return Math.max(0, left * (1 - d * Math.min(s, 2.5)));
}

// time the next infusion needs to reach strength 1 again (null when spent)
export function nextIdealSecs(tea, temp, left) {
  const need = IDEAL_SHARE / left;
  if (need >= 0.97) return null;
  return Math.max(3, Math.round(-Math.log(1 - need) / rate(tea, temp, true)));
}
// every infusion's steep time at the tea's own temperature, until the leaf is spent;
// the brewing card, the shop and the brewing table all read from this
export function steepPlan(tea, temp = tea.brew.temp) {
  const plan = [tea.brew.secs];
  let left = leafAfter(tea, 1, 1);
  while (plan.length < 12) {
    const secs = nextIdealSecs(tea, temp, left);
    if (secs == null) break;
    plan.push(secs);
    left = leafAfter(tea, left, strength(tea, temp, secs, left, true));
  }
  return plan;
}

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => {
  const A = hex(a), B = hex(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
};
const WATER = '#f4efe2';

// colour of the cup for a given strength
export function liquorColour(tea, s) {
  const [thin, ideal, over] = tea.liquor;
  if (s <= 0.02) return WATER;
  if (s < 0.35) return mix(WATER, thin, s / 0.35);
  if (s < 1) return mix(thin, ideal, (s - 0.35) / 0.65);
  return mix(ideal, over, Math.min(1, (s - 1) / 0.8));
}

// a tasting verdict for the result ticket
export function verdict(tea, temp, s) {
  const hot = temp - tea.brew.temp;
  if (s < 0.45) return { word: 'Thin', note: 'Barely there. Give it more time or hotter water.' };
  if (tea.delicate && hot >= 8 && s > 0.8) return { word: 'Scalded', note: 'Too hot for this leaf: the sweetness has turned to a bitter edge.' };
  if (s < 0.8) return { word: 'Light', note: 'Pleasant and soft. A few more seconds would round it out.' };
  if (s <= 1.25) return { word: 'Balanced', note: tea.notes };
  if (s <= 1.6) return { word: 'Strong', note: 'Bold and drying. Pour sooner next time.' };
  return { word: 'Stewed', note: 'Over-steeped: tannin first, flavour second.' };
}

export const fmtPrice = (n) => '¥' + n.toLocaleString('en-GB');
