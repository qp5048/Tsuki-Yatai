// The pour at the top of the brewing page: scrolling through the section
// plays the pre-computed pour forwards and backwards.
import { webglAvailable, createStage, reduced } from './stage.js';
import { loadPour } from './pour-data.js';
import { createPour } from './pour.js';
import { liquorColour, teaById } from './data.js';
import { scrollProgress, pourTimeAt } from './scroll.js';

const section = document.querySelector('[data-intro]');
const host = section.querySelector('[data-intro-stage]');
const notes = [...section.querySelectorAll('[data-note]')];
let scene = null;

function fallback(text) {
  section.classList.remove('is-live');
  host.classList.remove('cutout--loading');
  host.insertAdjacentHTML('beforeend', `<p class="cutout__fallback" style="color:var(--on-roast)">${text}</p>`);
  notes.forEach((n) => n.classList.add('is-on'));
}

function update() {
  const r = section.getBoundingClientRect();
  const p = section.classList.contains('is-live') ? scrollProgress(r.top, r.height, innerHeight) : 1;
  // the notes are pasted on one by one and stay; the newest is the current one
  const shown = Math.min(notes.length, 1 + Math.floor(p * notes.length * 0.999));
  notes.forEach((n, i) => { n.classList.toggle('is-on', i < shown); n.classList.toggle('is-current', i === shown - 1); });
  section.classList.toggle('is-started', p > 0.02);
  scene?.setTime(pourTimeAt(p, scene.duration));
}

if (!webglAvailable()) fallback('This browser cannot draw 3D. Below, the brewing table still works.');
else {
  if (!reduced) section.classList.add('is-live');
  update();
  const stage = createStage(host, { fov: 24, camera: [0.3, 2.2, 3.4], target: [-0.42, 0.5, 0], fit: [1.85, 1.3], label: 'A cloisonné teapot pouring Da Hong Pao into a porcelain cup' });
  loadPour()
    .then((pour) => createPour(stage, { pour }))
    .then((sc) => {
      scene = sc;
      stage.scene.add(sc.group);
      sc.setColour(liquorColour(teaById('da-hong-pao'), 1));
      host.classList.remove('cutout--loading');
      update();
      addEventListener('scroll', update, { passive: true });
      addEventListener('resize', update);
    })
    .catch((e) => { console.error(e); fallback('The teapot and cup could not be loaded. Below, the brewing table still works.'); });
}
