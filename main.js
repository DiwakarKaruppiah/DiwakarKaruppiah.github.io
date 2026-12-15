// Mobile menu
const menuBtn = document.querySelector('.menu-btn');
const menu = document.querySelector('.nav ul');
menuBtn.addEventListener('click', () => {
  const open = menu.classList.toggle('open');
  menuBtn.setAttribute('aria-expanded', open);
});
menu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => menu.classList.remove('open')));

// Highlight current section in nav
const links = [...document.querySelectorAll('.nav ul a')];
const spy = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (e.isIntersecting) {
      links.forEach(l => l.classList.toggle('active', l.getAttribute('href') === '#' + e.target.id));
    }
  });
}, { rootMargin: '-45% 0px -50% 0px' });
document.querySelectorAll('section[id]').forEach(s => spy.observe(s));

// Reveal on scroll
const rev = new IntersectionObserver(entries => {
  entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); rev.unobserve(e.target); } });
}, { threshold: 0.12 });
document.querySelectorAll('.reveal').forEach(el => rev.observe(el));

// Count-up stats
const counters = document.querySelectorAll('[data-count]');
const cio = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (!e.isIntersecting) return;
    const el = e.target, end = +el.dataset.count, suffix = el.dataset.suffix || '';
    const t0 = performance.now(), dur = 1200;
    const step = t => {
      const p = Math.min((t - t0) / dur, 1);
      el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3))) + suffix;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    cio.unobserve(el);
  });
}, { threshold: 0.6 });
counters.forEach(c => cio.observe(c));

// Publications
const PUBS = window.PUBS || [];
const list = document.getElementById('pub-list');
const search = document.getElementById('pub-search');
const countEl = document.getElementById('pub-count');
const moreBtn = document.getElementById('pub-more');
let filter = 'all', showAll = false;

function pubHTML(p) {
  const link = p.doi
    ? `<a href="https://doi.org/${p.doi}" target="_blank" rel="noopener">doi:${p.doi}</a>`
    : `<a href="https://scholar.google.com/scholar?q=${encodeURIComponent(p.title)}" target="_blank" rel="noopener">Find on Google Scholar</a>`;
  return `<article class="pub">
    <div class="yr">${p.year}</div>
    <div>
      <p class="t">${p.title}${p.first ? '<span class="badge">FIRST AUTHOR</span>' : ''}</p>
      <p class="a">${p.authors}</p>
      <div class="j"><i>${p.journal}</i> ${p.details} · ${link}</div>
    </div>
  </article>`;
}

function render() {
  const q = search.value.trim().toLowerCase();
  let items = PUBS.filter(p => {
    if (filter === 'first' && !p.first) return false;
    if (/^\d{4}$/.test(filter) && String(p.year) !== filter) return false;
    if (filter === 'older' && p.year > 2020) return false;
    if (!q) return true;
    return (p.title + ' ' + p.journal + ' ' + p.authors).toLowerCase().includes(q);
  });
  const total = items.length;
  const limited = !showAll && !q && filter === 'all';
  if (limited) items = items.slice(0, 8);
  list.innerHTML = items.map(pubHTML).join('') || '<p class="section-sub">No matching publications.</p>';
  countEl.textContent = `${total} shown`;
  moreBtn.style.display = limited && total > 8 ? '' : 'none';
}
document.querySelectorAll('.filter').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('.filter').forEach(x => x.classList.remove('on'));
  b.classList.add('on'); filter = b.dataset.f; render();
}));
search.addEventListener('input', render);
moreBtn.addEventListener('click', () => { showAll = true; render(); });
render();

document.getElementById('year').textContent = new Date().getFullYear();

// ===================== Lab stories player =====================
const R = 'assets/research/', V = 'assets/video/';
const STORIES = [
  { tab: '3D-printed electrolyte', thumb: 'llzo-4-gyroids', paper: ['J. Mater. Chem. A 2025', 'https://doi.org/10.1039/D4TA06160H'], steps: [
    ['llzo-cell-schematic', 'The goal', 'A safer, high-energy lithium-metal battery: the flammable liquid electrolyte is replaced by a ceramic Ta-doped LLZO layer that can be shaped in 3D.'],
    ['llzo-1-slurry', 'A light-curable ceramic slurry', 'Phase-pure cubic Ta-LLZO powder is mixed into a photocurable resin. The photoinitiator (TPO-L vs Irgacure 1173) controls how deep each layer cures.'],
    ['llzo-2-platform', 'Printing with light (DLP)', 'Projected UV light cures the slurry layer by layer on the build platform of a Lithoz CeraFab 7500 printer.'],
    ['llzo-3-testpart', 'How fine can we print?', 'Resolution test parts with holes and thin walls show the smallest features the process can make.'],
    ['llzo-4-gyroids', 'Shapes you cannot press', 'Gyroid and lattice scaffolds: 3D architectures for scaffolded solid electrolytes in lithium-metal batteries, impossible to make by pressing.'],
    ['llzo-5-greenbody', 'Green bodies', 'The printed parts still contain the polymer binder and go into an alumina crucible for heat treatment.'],
    ['llzo-6-debinding', 'Debinding in argon', 'The polymer is decomposed under argon. The leftover carbon temporarily turns the parts black.'],
    ['llzo-7-carbonremoval', 'Carbon removal in oxygen', 'A second step in oxygen burns off the residual carbon, and the parts turn white again.'],
    ['llzo-8-sintered', 'Sintering', 'Dense ceramic discs after sintering: 34 vol% shrinkage and up to 89% relative density.'],
    ['llzo-sem-hi', 'Inside the ceramic', 'SEM shows the sintered grains and the remaining pores, which guide the next round of optimisation.'],
  ]},
  { tab: 'Zoom into a cathode', thumb: 'tem-2-20nm', paper: ['Energies 2020', 'https://doi.org/10.3390/en13040786'], steps: [
    ['tem-1-100nm', 'Li₂FeSiO₄ particles', 'Lithium iron orthosilicate cathode particles under the transmission electron microscope.', '', '100 nm'],
    ['tem-2-20nm', 'One particle, one coating', 'Each particle is wrapped in a thin carbon layer derived from eggshell membrane, turning kitchen waste into an electronic conductor.', '', '20 nm'],
    ['tem-3-10nm', 'At the edge', 'At higher magnification the carbon shell and the crystalline core come into view.', '', '10 nm'],
    ['tem-4-lattice', 'Rows of atoms', 'Lattice fringes: the atomic planes of the crystal, a few ångströms apart.', '', '5 nm'],
    ['tem-5-saed', 'Electron diffraction', 'Diffraction spots and rings confirm the crystal structure of the material.', '', 'SAED'],
    ['coin-cell', 'Into a battery', 'The powder becomes an electrode and is tested in a CR2032 coin cell.'],
  ]},
  { tab: 'Colour of a cathode', thumb: 'nvp-3', paper: ['J. Mater. Sci.: Mater. Electron. 2021', 'https://scholar.google.com/scholar?q=A+study+on+high+rate+and+high+stable+sodium+vanadium+phosphate+electrode+for+sodium+battery+alongside+air+exposure+treatment'], steps: [
    ['nvp-stir-1', 'Mixing the precursors', 'The Na₃V₂(PO₄)₃ synthesis starts on a hot plate with constant stirring.'],
    ['nvp-1', 'Orange', 'The precursor solution starts bright orange.'],
    ['nvp-2', 'Yellow', 'As the reaction proceeds, the vanadium is reduced and the colour begins to change.'],
    ['nvp-3', 'Green', 'The colour shifts as more vanadium changes oxidation state.'],
    ['nvp-4', 'Teal', 'Almost there: the solution moves towards blue.'],
    ['nvp-5', 'Blue', 'The final blue solution is dried and calcined into the NASICON-type Na₃V₂(PO₄)₃ framework.'],
    ['nvp-tem', 'The final particle', 'A carbon-coated Na₃V₂(PO₄)₃ particle. Air exposure forms a nanometre-scale V³⁺/V⁴⁺ surface oxidation layer that cuts 20C capacity retention from 77% to 52%.'],
  ]},
  { tab: 'Electrospun fibres', thumb: 'sbpo4-mat', paper: ['J. Alloys Compd. 2021', 'https://scholar.google.com/scholar?q=Electrospun+assisted+antimony+phosphate+SbPO4+anode'], steps: [
    ['sbpo4-schematic', 'The route', 'Two precursor solutions are combined, electrospun at 15 kV and carbonised at 800 °C to make C@SbPO₄ anodes for Li- and Na-ion cells.'],
    ['sbpo4-mat', 'A fibre mat', 'The as-spun mat is a flexible, paper-like sheet of polymer and SbPO₄ fibres.'],
    ['sbpo4-sem', 'Under the SEM', 'Fibres (a, b) become a carbon-coated network (c, d) compared with bare SbPO₄ (e, f). Charge-transfer resistance drops about 3× (211 → 75 Ω in Li cells).'],
  ]},
];
const DUR = 4200;
const tabsEl = document.querySelector('.story-tabs');
const player = document.querySelector('.player');
const stage = player.querySelector('.stage');
const progress = player.querySelector('.progress');
const playBtn = player.querySelector('.play');
let si = 0, step = 0, timer = null, playing = true, started = false;

STORIES.forEach((s, i) => {
  const b = document.createElement('button');
  b.className = 'story-tab'; b.setAttribute('role', 'tab');
  b.innerHTML = `<img src="${R}${s.thumb}.jpg" alt=""><span>${s.tab}</span>`;
  b.addEventListener('click', () => loadStory(i, true));
  tabsEl.appendChild(b);
});

function loadStory(i, user) {
  si = i; step = 0;
  [...tabsEl.children].forEach((t, k) => { t.classList.toggle('on', k === i); t.setAttribute('aria-selected', k === i); });
  const s = STORIES[i];
  stage.innerHTML = s.steps.map(([img, title, , fit]) => img.startsWith('v:')
    ? `<video src="${V}${img.slice(2)}.mp4" poster="${V}${img.slice(2)}.jpg" muted loop playsinline preload="none" aria-label="${title}"></video>`
    : `<img src="${R}${img}.jpg" alt="${title}" class="${fit || ''}" loading="lazy" data-lb data-cap="${title}">`).join('') + '<span class="scale-tag" hidden></span>';
  progress.innerHTML = s.steps.map(() => '<span><i></i></span>').join('');
  [...progress.children].forEach((p, k) => p.addEventListener('click', () => go(k)));
  const a = player.querySelector('.paper-link');
  if (s.paper[1]) { a.textContent = 'Paper: ' + s.paper[0] + ' ↗'; a.href = s.paper[1]; } else { a.textContent = s.paper[0]; a.removeAttribute('href'); }
  bindLightbox(stage.querySelectorAll('img'));
  show();
  if (user && !playing) togglePlay();
}
function show() {
  const s = STORIES[si], [, title, text, , scale] = s.steps[step];
  stage.querySelectorAll('img, video').forEach((im, k) => {
    im.classList.remove('on'); if (k === step) { void im.offsetWidth; im.classList.add('on'); }
    if (im.tagName === 'VIDEO') { if (k === step && started) { im.currentTime = 0; im.play().catch(() => {}); } else im.pause(); }
  });
  const src = s.steps[step][0];
  stage.style.setProperty('--bg', `url(${src.startsWith('v:') ? V + src.slice(2) : R + src}.jpg)`);
  const tag = stage.querySelector('.scale-tag'); tag.hidden = !scale; tag.textContent = scale || '';
  player.querySelector('.step-count').textContent = `STEP ${step + 1} / ${s.steps.length}`;
  player.querySelector('.step-title').textContent = title;
  player.querySelector('.step-text').textContent = text;
  [...progress.children].forEach((p, k) => {
    p.className = k < step ? 'done' : k === step ? 'cur' : '';
    p.style.setProperty('--dur', stepDur() + 'ms');
    const i = p.firstElementChild; i.style.animation = 'none'; void i.offsetWidth; i.style.animation = '';
  });
  const next = stage.querySelectorAll('img, video')[step + 1]; if (next && next.tagName === 'IMG') next.loading = 'eager';
  schedule();
}
function stepDur() { return STORIES[si].steps[step][0].startsWith('v:') ? 9200 : DUR; }
function schedule() {
  clearTimeout(timer);
  if (playing && started) timer = setTimeout(() => go(step + 1), stepDur());
}
function go(n) {
  const len = STORIES[si].steps.length;
  if (n >= len) { loadStory((si + 1) % STORIES.length); return; }
  step = (n + len) % len; show();
}
function togglePlay() {
  playing = !playing;
  player.classList.toggle('paused', !playing);
  playBtn.innerHTML = playing ? '&#10074;&#10074;' : '&#9654;';
  playBtn.setAttribute('aria-label', playing ? 'Pause' : 'Play');
  schedule();
}
player.querySelector('.prev').addEventListener('click', () => go(step - 1));
player.querySelector('.next').addEventListener('click', () => go(step + 1));
playBtn.addEventListener('click', togglePlay);
player.addEventListener('keydown', e => {
  if (e.key === 'ArrowRight') go(step + 1);
  if (e.key === 'ArrowLeft') go(step - 1);
  if (e.key === ' ') { e.preventDefault(); togglePlay(); }
});
// start auto-play only when the player is on screen; pause when the user hovers
new IntersectionObserver(es => es.forEach(e => {
  started = e.isIntersecting; if (started) show(); else { clearTimeout(timer); stage.querySelectorAll('video').forEach(v => v.pause()); }
}), { threshold: 0.35 }).observe(player);
if (matchMedia('(prefers-reduced-motion: reduce)').matches) togglePlay();

// ===================== Gallery filter =====================
document.querySelectorAll('.gf').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('.gf').forEach(x => x.classList.remove('on')); b.classList.add('on');
  const g = b.dataset.g;
  document.querySelectorAll('.gallery figure').forEach(f =>
    f.classList.toggle('hide', g !== 'all' && !f.dataset.g.split(' ').includes(g)));
}));

// ===================== Lightbox =====================
const lb = document.querySelector('.lightbox');
const lbImg = lb.querySelector('img'), lbCap = lb.querySelector('figcaption');
let lbSet = [], lbI = 0;
function openLb(set, i) {
  lbSet = set.filter(im => !im.closest('.hide')); lbI = Math.max(0, lbSet.indexOf(set[i]));
  renderLb(); lb.hidden = false; document.body.style.overflow = 'hidden';
  if (playing) { togglePlay(); lb.dataset.resume = '1'; }
  lb.querySelector('.lb-close').focus();
}
function renderLb() { const im = lbSet[lbI]; lbImg.src = im.dataset.full || im.src; lbImg.alt = im.alt; lbCap.textContent = im.dataset.cap || im.alt; }
function closeLb() {
  lb.hidden = true; document.body.style.overflow = '';
  if (lb.dataset.resume) { delete lb.dataset.resume; togglePlay(); }
}
function bindLightbox(nodes) {
  const set = [...nodes];
  set.forEach((im, i) => im.addEventListener('click', () => openLb(set, i)));
}
bindLightbox(document.querySelectorAll('.gallery img'));
document.querySelectorAll('[data-lb]:not(.gallery img):not(.stage img)').forEach(im => bindLightbox([im]));
lb.querySelector('.lb-close').addEventListener('click', closeLb);
lb.querySelector('.lb-prev').addEventListener('click', () => { lbI = (lbI - 1 + lbSet.length) % lbSet.length; renderLb(); });
lb.querySelector('.lb-next').addEventListener('click', () => { lbI = (lbI + 1) % lbSet.length; renderLb(); });
lb.addEventListener('click', e => { if (e.target === lb) closeLb(); });
document.addEventListener('keydown', e => {
  if (lb.hidden) return;
  if (e.key === 'Escape') closeLb();
  if (e.key === 'ArrowRight') lb.querySelector('.lb-next').click();
  if (e.key === 'ArrowLeft') lb.querySelector('.lb-prev').click();
});

// ===================== Lab videos: play only while on screen =====================
const vio = new IntersectionObserver(es => es.forEach(e => {
  const v = e.target;
  if (e.isIntersecting && !matchMedia('(prefers-reduced-motion: reduce)').matches) v.play().catch(() => {}); else v.pause();
}), { threshold: 0.4 });
document.querySelectorAll('.teaser video').forEach(v => vio.observe(v));

// ===================== Certificate wall =====================
const certs = document.querySelector('.cert-track');
if (certs) {
  const n = 31, items = [];
  for (let i = 1; i <= n; i++) {
    const id = String(i).padStart(2, '0');
    items.push(`<img src="assets/certs/c${id}-t.jpg" data-full="assets/certs/c${id}.jpg" alt="Conference certificate ${i}" data-cap="Conference / workshop certificate ${i} of ${n} (PhD years, 2014–2020)">`);
  }
  // build the strip only when it is about to scroll into view
  const io = new IntersectionObserver(es => { if (!es[0].isIntersecting) return; io.disconnect();
    certs.innerHTML = items.join('') + items.join('').replaceAll('<img ', '<img aria-hidden="true" ');
    const set = [...certs.querySelectorAll('img')].slice(0, n);
    certs.querySelectorAll('img').forEach((im, k) => im.addEventListener('click', () => openLb(set, k % n)));
  }, { rootMargin: '600px' });
  io.observe(certs.parentElement);
}

loadStory(0);

// ===================== Journey map =====================
(() => {
  const svg = document.querySelector('.map'); if (!svg || !window.WORLD) return;
  const NS = 'http://www.w3.org/2000/svg', W = WORLD.W, H = WORLD.H;
  svg.querySelector('.land').setAttribute('d', WORLD.d);
  const edge = svg.querySelector('.land-edge'); edge.setAttribute('d', WORLD.d);
  edge.setAttribute('vector-effect', 'non-scaling-stroke'); edge.style.strokeWidth = '0.7px';
  // Miller cylindrical projection, same as the map data
  const proj = (lon, lat) => {
    const y = l => 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * l * Math.PI / 180));
    return [(lon + 180) / 360 * W, (y(84) - y(lat)) / (2 * Math.PI) * W];
  };
  const P = 'assets/';
  const STOPS = [
    { city: 'Karaikudi', country: 'India', ll: [78.78, 10.07], years: '2009 – 2021', zoom: 70,
      org: 'Alagappa University', role: 'BSc, MSc & PhD in Physics · DST-SERB Project Assistant', img: P + 'research/nvp-3.jpg',
      pts: ['Where it all started: from physics student to battery researcher', 'Cathodes and anodes for Li-ion and Na-ion batteries', '30+ conference contributions; co-chair of ANSEA-2019'] },
    { city: 'Chennai', country: 'India', ll: [80.22, 12.75], years: '2021', zoom: 70,
      org: 'SSN College of Engineering', role: 'Senior Research Fellow', img: null,
      pts: ['Li-ion anodes made from solar-wafer silicon waste', 'How wafer grain orientation changes battery performance'] },
    { city: 'Dübendorf', country: 'Switzerland', ll: [8.62, 47.40], years: '2021 – 2022', zoom: 80,
      org: 'Empa – Swiss Federal Laboratories for Materials Science and Technology', role: 'Postdoctoral Researcher · Innosuisse project', img: P + 'people/empa-poster-1.jpg',
      pts: ['Ta-doped LLZO solid electrolyte scaled to 250 g per batch', '3D-printed ceramic electrolytes (J. Mater. Chem. A 2025)', 'Poster at Swiss Battery Days 2022'] },
    { city: 'Philadelphia', country: 'USA', ll: [-75.19, 39.95], years: '2022 – 2023', zoom: 110,
      org: 'University of Pennsylvania – Singh Center for Nanotechnology', role: 'Postdoctoral Researcher', img: P + 'photo.jpg',
      pts: ['High-energy organosulfur cathodes for lithium-metal cells (in preparation)', 'NSF I-Corps: led the pitch and ran 15+ customer-discovery interviews'] },
    { city: 'Madison', country: 'USA', ll: [-89.40, 43.07], years: '2023 – 2025', zoom: 110,
      org: 'University of Wisconsin–Madison', role: 'Research Associate · Mechanical Engineering · ONR Mini-MURI', img: P + 'people/teaching-3.jpg',
      pts: ['Flexible batteries for soft robotics (in preparation)', 'Taught a mechanical engineering course to 100+ students', 'Presented at the 248th ECS Meeting, 2025'] },
    { city: 'Dallas', country: 'USA', ll: [-96.75, 32.99], years: '2-month visit · Dec – Jan', zoom: 110, visit: true, from: 4,
      org: 'University of Texas at Dallas', role: 'Research visit · group of Prof. Ray Baughman', img: null,
      pts: ['Hands-on collaboration on carbon-nanotube yarns', 'Part of the ONR Mini-MURI partnership with UW–Madison'] },
    { city: 'Limerick', country: 'Ireland', ll: [-8.57, 52.67], years: '2026 – now', zoom: 80, from: 4,
      org: 'University of Limerick – Bernal Institute', role: 'Postdoctoral Researcher · Dept. of Physics', img: P + 'headshot.jpg',
      pts: ['Next-generation lithium–sulfur cathodes', 'Poster at the Irish Battery Research Conference 2026', 'MSCA Postdoctoral Fellowship applicant'] },
  ];
  STOPS.forEach((s, i) => { s.xy = proj(...s.ll); if (s.from === undefined) s.from = i - 1; });

  // routes (curved, drawn in order) and pins
  const gR = svg.querySelector('.routes'), gP = svg.querySelector('.pins');
  STOPS.forEach((s, i) => {
    if (s.from < 0) return;
    const [x1, y1] = STOPS[s.from].xy, [x2, y2] = s.xy, dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy);
    const mx = (x1 + x2) / 2 - dy * 0.18 * Math.sign(dx || 1), my = (y1 + y2) / 2 - Math.abs(dx) * 0.18 - d * 0.05;
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', `M${x1} ${y1}Q${mx} ${my} ${x2} ${y2}`);
    p.setAttribute('class', 'route' + (s.visit ? ' side' : '')); p.setAttribute('pathLength', '1');
    p.style.strokeDasharray = '1'; p.style.strokeDashoffset = '1';
    p.style.transition = 'stroke-dashoffset 1.4s ease'; p.dataset.i = i;
    gR.appendChild(p);
  });
  STOPS.forEach((s, i) => {
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('class', 'pin' + (s.visit ? ' visit' : '')); g.setAttribute('tabindex', '0');
    g.setAttribute('role', 'button'); g.setAttribute('aria-label', `${s.city}, ${s.country}: ${s.org}`);
    g.innerHTML = `<circle class="halo" r="14"/><circle class="dot" r="4.2" stroke-width="2"/><text x="9" y="-8" font-size="12">${s.city}</text>`;
    g.addEventListener('click', () => { stopTour(); goTo(i); });
    g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); stopTour(); goTo(i); } });
    gP.appendChild(g); s.g = g;
  });
  const chips = document.querySelector('.stop-chips');
  STOPS.forEach((s, i) => {
    const b = document.createElement('button'); b.className = 'stop-chip'; b.setAttribute('role', 'tab');
    b.innerHTML = `<b>${s.years.split(' ')[0]}</b>${s.city}`;
    b.addEventListener('click', () => { stopTour(); goTo(i); }); chips.appendChild(b); s.chip = b;
  });

  // camera
  const WORLDVIEW = [W / 2, H / 2 + 10, W];
  let cam = WORLDVIEW.slice(), anim = null;
  const dotsPat = svg.querySelector('#dots'), dotsC = dotsPat.querySelector('circle');
  const hud = document.querySelector('.hud-coord');
  function apply() {
    const [cx, cy, w] = cam, h = w / 2, k = w / W;
    svg.setAttribute('viewBox', `${cx - w / 2} ${cy - h / 2} ${w} ${h}`);
    const sp = 3.2 * Math.max(k, 0.12);
    dotsPat.setAttribute('width', sp); dotsPat.setAttribute('height', sp);
    dotsC.setAttribute('cx', sp / 2); dotsC.setAttribute('cy', sp / 2); dotsC.setAttribute('r', sp / 4);
    const f = Math.min(2.2, Math.max(1, 700 / (svg.clientWidth || 700)));  // bigger pins/labels on small screens
    STOPS.forEach(s => s.g.setAttribute('transform', `translate(${s.xy[0]} ${s.xy[1]}) scale(${k * f})`));
    gR.querySelectorAll('.route').forEach(r => { r.style.strokeWidth = (r.classList.contains('side') ? 1.6 : 2.2) * k; });
    svg.classList.toggle('zoomed', k < 0.5);
    const lon = cx / W * 360 - 180;
    const y84 = 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * 84 * Math.PI / 180)), ym = y84 - cy / W * 2 * Math.PI;
    const lat = (2.5 * Math.atan(Math.exp(ym / 1.25)) - 5 * Math.PI / 8) * 180 / Math.PI;
    hud.textContent = `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'}  ${Math.abs(lon).toFixed(2)}°${lon >= 0 ? 'E' : 'W'}  ·  zoom ×${(1 / k).toFixed(1)}`;
  }
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  function fly(to, ms = 1800) {
    cancelAnimationFrame(anim);
    const from = cam.slice(), dist = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const bump = Math.min(dist * 1.1, W) - Math.max(from[2], to[2]) * 0.3;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { cam = to.slice(); apply(); return; }
    const t0 = performance.now();
    const tick = now => {
      const t = Math.max(0, Math.min(1, (now - t0) / ms)), e = ease(t);
      cam = [from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e,
             Math.min(W, from[2] + (to[2] - from[2]) * e + Math.max(0, bump) * Math.sin(Math.PI * t))];
      apply(); if (t < 1) anim = requestAnimationFrame(tick);
    };
    anim = requestAnimationFrame(tick);
  }

  // card
  const card = document.querySelector('.stop-card'), photo = card.querySelector('.stop-photo'), img = photo.querySelector('img');
  let cur = -1;
  function drawRoutes(upTo) {
    gR.querySelectorAll('.route').forEach(r => { r.style.strokeDashoffset = (+r.dataset.i <= upTo) ? '0' : '1'; });
  }
  function fillCard(i) {
    const body = card.querySelector('.stop-body');
    if (i < 0) {
      photo.classList.remove('none'); img.src = P + 'headshot.jpg'; img.alt = 'Diwakar Karuppiah';
      body.innerHTML = `<div class="stop-meta mono">INDIA · SWITZERLAND · USA · IRELAND</div><h3 class="stop-place">Seven places, one thread</h3>
        <div class="stop-org">Better batteries, from powder to cell</div><div class="stop-role">2009 – now</div>
        <ul class="stop-points"><li>3 degrees and a PhD in India</li><li>Solid-state electrolytes in Switzerland</li><li>Soft, flexible batteries in the USA</li><li>Lithium–sulfur in Ireland</li></ul>`;
      return;
    }
    const s = STOPS[i];
    if (s.img) { photo.classList.remove('none'); photo.classList.add('swap');
      setTimeout(() => { img.src = s.img; img.alt = `${s.city}: ${s.org}`; img.onload = () => photo.classList.remove('swap'); }, 250);
    } else photo.classList.add('none');
    body.innerHTML = `<div class="stop-meta mono">${String(i + 1).padStart(2, '0')} / ${String(STOPS.length).padStart(2, '0')} · ${s.country.toUpperCase()} · ${s.years}</div>
      <h3 class="stop-place">${s.city}</h3><div class="stop-org">${s.org}</div><div class="stop-role">${s.role}</div>
      <ul class="stop-points">${s.pts.map(p => `<li>${p}</li>`).join('')}</ul>`;
  }
  function goTo(i) {
    cur = i;
    STOPS.forEach((s, k) => { s.g.classList.toggle('on', k === i); s.chip.classList.toggle('on', k === i); });
    if (i < 0) { fly(WORLDVIEW); drawRoutes(99); }
    else { const s = STOPS[i]; fly([s.xy[0], s.xy[1], s.zoom]); drawRoutes(i); }
    fillCard(i);
  }

  // tour
  let touring = true, timer = null, visible = false;
  const playB = document.querySelector('.m-play');
  function next() { goTo(cur + 1 >= STOPS.length ? -1 : cur + 1); }
  function sched() { clearTimeout(timer); if (touring && visible) timer = setTimeout(() => { next(); sched(); }, cur < 0 ? 4000 : 5600); }
  function setTour(on) { touring = on; playB.innerHTML = on ? '&#10074;&#10074;' : '&#9654;'; playB.setAttribute('aria-label', on ? 'Pause tour' : 'Play tour'); sched(); }
  function stopTour() { setTour(false); }
  playB.addEventListener('click', () => setTour(!touring));
  document.querySelector('.m-next').addEventListener('click', () => { stopTour(); next(); });
  document.querySelector('.m-prev').addEventListener('click', () => { stopTour(); goTo(cur <= -1 ? STOPS.length - 1 : cur - 1); });
  document.querySelector('.m-world').addEventListener('click', () => { stopTour(); goTo(-1); });
  new IntersectionObserver(es => es.forEach(e => { visible = e.isIntersecting; sched(); }), { threshold: 0.4 })
    .observe(document.querySelector('.map-box'));
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) setTour(false);
  addEventListener('resize', apply);
  apply(); goTo(-1); drawRoutes(99);
})();

// Walking D: show a still frame for people who prefer reduced motion
if (matchMedia('(prefers-reduced-motion: reduce)').matches)
  document.querySelectorAll('.d-walker').forEach(im => { im.src = im.dataset.still; });
