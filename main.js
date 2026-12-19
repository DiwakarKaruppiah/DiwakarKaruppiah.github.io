/* ==========================================================================
   diwakarkaruppiah.com — page logic (classic script, no modules, no build)
   Everything 3D lives in cinema3d.js; this file owns the DOM, scroll and UI,
   and exposes a small shared object window.DK that cinema3d.js plugs into.
   ========================================================================== */
(function () {
  'use strict';

  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var root = document.documentElement;
  var DK = window.DK = window.DK || {};

  var R = 'assets/research/';
  var BV = 'assets/blender-assets/';
  DK.tier = root.getAttribute('data-tier');
  DK.reduced = root.classList.contains('reduced');
  DK.fine = window.matchMedia('(pointer: fine)').matches && window.matchMedia('(hover: hover)').matches;
  if (DK.reduced) root.classList.add('no-pin');
  if (!DK.fine) root.classList.add('no-hover');
  var isSafari = /^((?!chrome|chromium|android|crios|fxios|edg).)*safari/i.test(navigator.userAgent);
  /* Every iPhone/iPad browser (Chrome, Edge, Firefox too) runs on WebKit, which cannot show
     transparent WebM video. Those browsers get the transparent still/animated images instead. */
  var isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  var noAlphaVideo = isSafari || isIOS;
  if (noAlphaVideo) root.classList.add('is-safari');

  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ------------------------------------------------------------ frame loop */
  var frameFns = [];
  DK.onFrame = function (fn) { frameFns.push(fn); };
  DK.vh = window.innerHeight; DK.vw = window.innerWidth;
  window.addEventListener('resize', function () { DK.vh = window.innerHeight; DK.vw = window.innerWidth; layoutBench(); });

  var lenis = null;
  function startLenis() {
    if (DK.reduced || DK.tier === 'static' || typeof window.Lenis !== 'function') return;
    try {
      lenis = new window.Lenis({ duration: 1.1, smoothWheel: true, wheelMultiplier: 0.9 });
      DK.lenis = lenis;
    } catch (e) { lenis = null; }
  }
  function raf(t) {
    if (lenis) lenis.raf(t);
    DK.scrollY = window.scrollY || window.pageYOffset;
    for (var i = 0; i < frameFns.length; i++) { try { frameFns[i](t); } catch (e) { if (window.console) console.error(e); } }
    requestAnimationFrame(raf);
  }

  /* ---------------------------------------------------------------- toast */
  var toastEl = $('#toast'), toastT = 0;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('is-on');
    clearTimeout(toastT);
    toastT = setTimeout(function () { toastEl.classList.remove('is-on'); }, 2400);
  }
  DK.toast = showToast;

  /* ---------------------------------------------------------------- theme */
  var themeBtn = $('#theme-btn');
  var metaTheme = $('#meta-theme-color');
  var mqDark = window.matchMedia('(prefers-color-scheme: dark)');
  function applyTheme(mode, persist) {
    var dark = mode === 'dark' || (mode === 'system' && mqDark.matches);
    root.setAttribute('data-theme', dark ? 'dark' : 'light');
    root.setAttribute('data-theme-mode', mode);
    if (metaTheme) metaTheme.setAttribute('content', dark ? '#0b0f0d' : '#f6f5f1');
    var next = { dark: 'light', light: 'system', system: 'dark' }[mode];
    themeBtn.setAttribute('aria-label', 'Theme: ' + mode + '. Switch to ' + next);
    if (persist) { try { localStorage.setItem('dk-theme', mode); } catch (e) {} }
    DK.dark = dark;
    updateBg(true);
    document.dispatchEvent(new CustomEvent('dk-theme', { detail: { dark: dark } }));
  }
  themeBtn.addEventListener('click', function () {
    var mode = root.getAttribute('data-theme-mode') || 'dark';
    var next = { dark: 'light', light: 'system', system: 'dark' }[mode];
    applyTheme(next, true);
    showToast('Theme: ' + next);
  });
  if (mqDark.addEventListener) mqDark.addEventListener('change', function () { if (root.getAttribute('data-theme-mode') === 'system') applyTheme('system', false); });

  /* ------------------------------------------- section background + spies */
  var BG = {
    dark: { hero: '#0a0e0c', failure: '#0c1210', seeing: '#0a0d0f', work: '#0f1513', bench: '#111815', cell: '#0b1013', journey: '#09100f', talks: '#0f1412', toolkit: '#101614', pubs: '#0b0f0d', contact: '#0e1512' },
    light: { hero: '#f6f5f1', failure: '#f1f2ed', seeing: '#eceeec', work: '#f6f5f1', bench: '#f3f1ea', cell: '#edf1f1', journey: '#f0f4f1', talks: '#f6f5f1', toolkit: '#f3f2ec', pubs: '#f6f5f1', contact: '#f1f4ee' }
  };
  var sections = $$('main > section');
  var navLinks = $$('#nav a');
  var scaleLinks = $$('#scale a');
  var NAV_OF = { failure: 'failure', seeing: 'failure', work: 'failure', bench: 'bench', cell: 'cell', journey: 'journey', publications: 'publications', contact: 'contact' };
  var SCALE_OF = { hero: 'hero', failure: 'failure', seeing: 'seeing', work: 'seeing', bench: 'bench', cell: 'cell', journey: 'journey', talks: 'journey', toolkit: 'journey', publications: 'journey', contact: 'journey' };
  var currentSec = '';
  function updateBg(force) {
    var mid = DK.vh * 0.45, cur = sections[0];
    for (var i = 0; i < sections.length; i++) {
      var r = sections[i].getBoundingClientRect();
      if (r.top <= mid) cur = sections[i];
    }
    if (!cur || (!force && cur.id === currentSec)) return;
    currentSec = cur.id;
    DK.section = cur.id;
    var pal = BG[root.getAttribute('data-theme') === 'light' ? 'light' : 'dark'];
    document.body.style.setProperty('--bg-live', pal[cur.getAttribute('data-bg')] || '');
    var navId = NAV_OF[cur.id];
    navLinks.forEach(function (a) { a.setAttribute('aria-current', String(a.getAttribute('href') === '#' + navId)); });
    root.classList.toggle('hide-scale', cur.id === 'contact');
    var sc = SCALE_OF[cur.id];
    scaleLinks.forEach(function (a) { a.setAttribute('aria-current', String(a.getAttribute('data-scale') === sc)); });
    document.dispatchEvent(new CustomEvent('dk-section', { detail: { id: cur.id } }));
  }

  /* --------------------------------------------- header + progress + D */
  var header = $('.site-header');
  var progress = $('#progress');
  var progD = $('.progress-d', progress);
  var lastY = 0, walkFrames = [], walkReady = false, walkAcc = 0, walkIdx = 0;
  function preloadWalk() {
    var n = 0;
    for (var i = 1; i <= 24; i++) {
      var img = new Image();
      img.decoding = 'async';
      img.src = 'assets/mascot/frames/walk-progress/walk_' + (i < 10 ? '0' : '') + i + '.webp';
      img.onload = function () { if (++n === 24) walkReady = true; };
      walkFrames.push(img.src);
    }
  }
  DK.onFrame(function () {
    var y = DK.scrollY, max = document.documentElement.scrollHeight - DK.vh;
    var sp = max > 0 ? clamp(y / max, 0, 1) : 0;
    progress.style.setProperty('--sp', sp.toFixed(4));
    progress.classList.toggle('is-on', y > 60);
    var dy = y - lastY;
    header.classList.toggle('is-scrolled', y > 10);
    if (Math.abs(dy) > 4) {
      header.classList.toggle('is-hidden', dy > 0 && y > 300 && !navOpen);
      root.classList.toggle('header-hidden', header.classList.contains('is-hidden'));
      if (walkReady && !DK.reduced) {
        walkAcc += Math.abs(dy);
        if (walkAcc > 22) { walkAcc = 0; walkIdx = (walkIdx + 1) % 24; progD.src = walkFrames[walkIdx]; }
      }
      progD.style.transform = dy < 0 ? 'scaleX(-1)' : '';
      lastY = y;
    }
    updateBg(false);
  });

  /* mobile menu */
  var nav = $('#nav'), menuBtn = $('#menu-btn'), navOpen = false;
  function setMenu(open) {
    navOpen = open;
    nav.classList.toggle('is-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }
  menuBtn.addEventListener('click', function () { setMenu(!navOpen); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && navOpen) { setMenu(false); menuBtn.focus(); } });

  /* smooth anchors */
  function scrollToTarget(target, opts) {
    if (!target) return;
    var off = -(parseFloat(getComputedStyle(root).getPropertyValue('--header-h')) || 64);
    if (target.id === 'hero') off = 0;
    if (lenis) lenis.scrollTo(target, { offset: off, duration: 1.4 });
    else window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY + off, behavior: DK.reduced ? 'auto' : 'smooth' });
    if (!opts || opts.focus !== false) {
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      setTimeout(function () { target.focus({ preventScroll: true }); }, DK.reduced ? 0 : 900);
    }
  }
  DK.scrollToTarget = scrollToTarget;
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a) return;
    var id = a.getAttribute('href').slice(1);
    var t = id ? document.getElementById(id) : null;
    if (!t) return;
    e.preventDefault();
    setMenu(false);
    scrollToTarget(t);
    if (history.replaceState) history.replaceState(null, '', '#' + id);
  });

  /* ------------------------------------------------------- video helper */
  var webmOK = (function () { var v = document.createElement('video'); return !!(v.canPlayType && v.canPlayType('video/webm; codecs="vp9"')); })();
  function pickSrc(v) {
    var webm = v.getAttribute('data-webm'), mp4 = v.getAttribute('data-mp4');
    if (webm && noAlphaVideo) return null; /* keep the transparent poster; the MP4 has a light backdrop */
    return (webm && webmOK) ? webm : (mp4 || webm);
  }
  function ensureSrc(v) { if (!v.getAttribute('src')) { var s = pickSrc(v); if (s) v.src = s; } }
  DK.ensureSrc = ensureSrc;
  function tryPlay(v) { ensureSrc(v); if (!v.getAttribute('src')) return; var p = v.play(); if (p && p.catch) p.catch(function () {}); }
  DK.tryPlay = tryPlay;
  /* fallback + inline videos autoplay when visible (never with reduced motion) */
  var vidIO = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    es.forEach(function (en) {
      var v = en.target;
      if (en.isIntersecting && !DK.reduced && v.offsetParent !== null && !v.closest('[hidden]')) tryPlay(v);
      else if (!en.isIntersecting && !v.paused) v.pause();
    });
  }, { rootMargin: '120px' }) : null;
  DK.watchVideo = function (v) { if (vidIO) vidIO.observe(v); };
  function watchFallbackVideos() { $$('.stage-fallback video').forEach(DK.watchVideo); }
  DK.fallbackTo2D = function () {
    root.classList.add('no-3d');
    watchFallbackVideos();
  };
  if (root.classList.contains('no-3d')) watchFallbackVideos();
  $$('.work-video').forEach(DK.watchVideo);

  /* ------------------------------------------------ pinned-section progress */
  function pinProgress(el) {
    var r = el.getBoundingClientRect();
    var span = r.height - DK.vh;
    if (span <= 0) return r.top < DK.vh && r.bottom > 0 ? 0.5 : (r.top >= DK.vh ? 0 : 1);
    return clamp(-r.top / span, 0, 1);
  }
  DK.pinProgress = pinProgress;
  DK.progress = {};
  var heroEl = $('#hero'), failEl = $('#failure'), cellEl = $('#cell');
  /* phones without 3D: the hero picture fills exactly the space between the header and the text,
     so it never sits on the text, whatever the screen height */
  function fitHeroStage() {
    var fb = $('.hero-stage .stage-fallback'), pin = $('.hero-pin'), copy = $('.hero-copy'), hdr = $('.site-header');
    if (!fb || !pin || !copy) return;
    if (!root.classList.contains('no-3d') || window.innerWidth > 600) { fb.style.top = fb.style.bottom = fb.style.height = ''; return; }
    fb.style.top = ((hdr ? hdr.offsetHeight : 56) + 4) + 'px';
    fb.style.bottom = Math.max(0, pin.clientHeight - copy.offsetTop + 6) + 'px';
    fb.style.height = 'auto';
  }
  fitHeroStage();
  window.addEventListener('resize', fitHeroStage);
  window.addEventListener('load', fitHeroStage);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitHeroStage);
  DK.onFrame(function () {
    [heroEl, failEl, cellEl].forEach(function (el) {
      var p = pinProgress(el);
      if (DK.progress[el.id] !== p) { DK.progress[el.id] = p; el.style.setProperty('--p', p.toFixed(4)); }
    });
    heroEl.setAttribute('data-phase', DK.progress.hero > 0.42 ? 'b' : 'a');
    if (root.classList.contains('no-3d') && !DK.reduced) {
      var b = $('.hero-fb-b');
      if (DK.progress.hero > 0.42) { if (b.paused) tryPlay(b); } else if (!b.paused) b.pause();
    }
  });

  /* hotspots: tap to toggle on touch */
  $$('.hotspot').forEach(function (h) {
    h.addEventListener('click', function () {
      var open = !h.classList.contains('is-open');
      $$('.hotspot.is-open').forEach(function (o) { o.classList.remove('is-open'); });
      h.classList.toggle('is-open', open);
    });
  });

  /* ---------------------------------------------------------- 03 TEM zoom */
  var temPin = $('.tem-pin'), temImgs = $$('#tem-zoom img'), sbLabel = $('#sb-label'), temZoom = $('#tem-zoom');
  var SB = ['100 nm', '20 nm', '10 nm', 'lattice fringes', 'diffraction (SAED)'];
  var lastSb = -1;
  if (!DK.reduced) {
    DK.onFrame(function () {
      var r = temPin.getBoundingClientRect();
      if (r.bottom < 0 || r.top > DK.vh) return;
      var z = pinProgress(temPin) * 4.6 - 0.3;
      z = clamp(z, 0, 4);
      for (var i = 0; i < temImgs.length; i++) {
        var d = z - i, o = 0, s;
        if (d >= -1 && d <= 1) o = d < 0 ? 1 + d : 1 - d;
        if (i === 0 && d <= 0) o = 1;
        if (i === temImgs.length - 1 && d >= 0) o = 1;
        s = Math.pow(3.2, clamp(d, -1.2, 1.2));
        temImgs[i].style.opacity = o.toFixed(3);
        temImgs[i].style.transform = 'scale(' + s.toFixed(4) + ')';
      }
      var k = Math.round(z);
      if (k !== lastSb) { lastSb = k; sbLabel.textContent = SB[k]; }
      var frac = z - Math.floor(z);
      temZoom.style.setProperty('--sb', (k >= 3 ? 1 : Math.pow(3.2, frac < .5 ? frac : frac - 1)).toFixed(3));
    });
  }

  /* SEM magnifier lens */
  $$('.lens-box').forEach(function (box) {
    var img = $('img', box), lens = $('.lens', box), Z = 2.6;
    function move(e) {
      var r = box.getBoundingClientRect();
      var x = e.clientX - r.left, y = e.clientY - r.top;
      lens.style.left = x + 'px'; lens.style.top = y + 'px';
      lens.style.backgroundImage = 'url("' + img.currentSrc + '")';
      lens.style.backgroundSize = (r.width * Z) + 'px ' + (r.height * Z) + 'px';
      lens.style.backgroundPosition = (-(x * Z - 75)) + 'px ' + (-(y * Z - 75)) + 'px';
    }
    box.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { box.classList.add('is-on'); move(e); } });
    box.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') move(e); });
    box.addEventListener('pointerleave', function () { box.classList.remove('is-on'); });
    box.addEventListener('click', function () { openLightbox([{ src: img.currentSrc || img.src, alt: img.alt, cap: $('figcaption', box.parentNode).textContent }], 0); });
  });

  /* ---------------------------------------------------- 04 work list */
  $$('.work-toggle').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open));
      var body = document.getElementById(btn.getAttribute('aria-controls'));
      body.hidden = !open;
      var v = $('video', body);
      if (v) { if (open && !DK.reduced) tryPlay(v); else v.pause(); }
    });
  });

  /* ------------------------------------------------------- lightbox */
  var lb = $('#lightbox'), lbImg = $('#lb-img'), lbCap = $('#lb-cap'), lbCount = $('#lb-count');
  var lbItems = [], lbIndex = 0;
  function lbShow() {
    var it = lbItems[lbIndex];
    lbImg.src = it.src; lbImg.alt = it.alt || '';
    lbCap.textContent = it.cap || '';
    lbCount.textContent = (lbIndex + 1) + ' / ' + lbItems.length;
  }
  function openLightbox(items, i) {
    lbItems = items; lbIndex = i || 0;
    lb.classList.toggle('single', items.length < 2);
    lbShow();
    if (!lb.open) { lb.showModal(); if (lenis) lenis.stop(); }
  }
  DK.openLightbox = openLightbox;
  $('.lb-prev', lb).addEventListener('click', function () { lbIndex = (lbIndex - 1 + lbItems.length) % lbItems.length; lbShow(); });
  $('.lb-next', lb).addEventListener('click', function () { lbIndex = (lbIndex + 1) % lbItems.length; lbShow(); });
  lb.addEventListener('keydown', function (e) {
    if (lbItems.length < 2) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); $('.lb-prev', lb).click(); }
    if (e.key === 'ArrowRight') { e.preventDefault(); $('.lb-next', lb).click(); }
  });
  /* generic dialog wiring: close buttons, backdrop click, resume scroll */
  $$('dialog').forEach(function (d) {
    $$('[data-close]', d).forEach(function (b) { b.addEventListener('click', function () { d.close(); }); });
    d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
    d.addEventListener('close', function () { if (lenis) lenis.start(); });
  });
  /* static [data-lightbox] images, grouped by data-lb-group */
  $$('img[data-lightbox]').forEach(function (img) {
    img.addEventListener('click', function () {
      var g = img.getAttribute('data-lb-group');
      var set = g ? $$('img[data-lb-group="' + g + '"]') : [img];
      openLightbox(set.map(function (m) { return { src: m.getAttribute('data-lb-src') || m.currentSrc || m.src, alt: m.alt, cap: m.getAttribute('data-cap') || m.alt }; }), set.indexOf(img));
    });
  });

  /* ------------------------------------------------- 05 bench stories */
  var STORIES = [
    { tab: '3D-printing a solid electrolyte', paper: ['J. Mater. Chem. A 2025', 'https://doi.org/10.1039/D4TA06160H'], steps: [
      ['llzo-1-slurry', 'A light-curable slurry', 'Ta-LLZO ceramic powder is mixed into a resin that hardens under light.', 1125, 1200, 'dlp'],
      ['llzo-2-platform', 'Printing with light', 'Vat photopolymerization (DLP) cures the slurry layer by layer on the build platform.', 900, 1200, 'dlp'],
      ['llzo-3-testpart', 'How fine can it print?', 'Test parts with holes and thin walls show the smallest features the process can make.', 476, 357, 'dlp'],
      ['llzo-5-greenbody', 'Green bodies', 'Printed parts still hold their polymer binder, ready for heat treatment.', 900, 1200, 'sintering'],
      ['llzo-6-debinding', 'Debinding', 'Heat decomposes the binder; the carbon left behind turns the parts black.', 1200, 900, 'sintering tga'],
      ['llzo-7-carbonremoval', 'Carbon removal', 'A second heat step burns off the residual carbon and the parts turn white again.', 1200, 900, 'sintering tga'],
      ['llzo-8-sintered', 'Sintered', 'Sintering turns the printed parts into ceramic.', 1200, 900, 'sintering'],
      { video: 'porous-cube', title: 'Porous by design', text: 'Porous and dense architectures: the electrolyte’s geometry becomes a design variable.', skills: 'dlp blender' }
    ] },
    { tab: 'Synthesising Na₃V₂(PO₄)₃', paper: ['J. Mater. Sci.: Mater. Electron. 2021'], steps: [
      ['nvp-stir-1', 'Mixing the precursors', 'The synthesis starts on a hot plate with constant stirring.', 330, 440, ''],
      ['nvp-1', 'Orange', 'The precursor solution starts bright orange.', 330, 385, ''],
      ['nvp-2', 'Yellow', 'As the reaction proceeds, the colour begins to shift.', 317, 385, ''],
      ['nvp-3', 'Green', 'The colour keeps moving as the reaction continues.', 312, 385, ''],
      ['nvp-4', 'Teal', 'Almost there: the solution turns towards blue.', 349, 385, ''],
      ['nvp-5', 'Blue', 'The blue solution is dried and calcined into the NASICON framework.', 275, 385, '']
    ] },
    { tab: 'From powder to cell', paper: null, steps: [
      ['geo2-ballmill', 'Ball milling', 'Milling mixes and refines the electrode powder — here W/C-doped GeO₂.', 1200, 691, 'ballmill'],
      ['sbpo4-mat', 'A fibre mat', 'Electrospinning gives a flexible, paper-like mat of SbPO₄ fibres.', 397, 590, 'electrospinning'],
      ['coin-cell', 'Into a coin cell', 'The electrode is sealed into a CR2032 coin cell for testing.', 1200, 901, 'coin']
    ] }
  ];
  var TFIG = { 'geo2-ballmill': 1 }; /* figures with transparent -t / -t-dark versions (tools/transparent_figs.py) */
  var bench = $('#bench'), track = $('#bench-track'), vp = $('#bench-viewport'), tabsEl = $('#bench-tabs');
  var playBtn = $('#bench-play'), countEl = $('#bench-count');
  var benchSwipe = DK.reduced || (!DK.fine && DK.vw < 760);
  if (benchSwipe) bench.classList.add('no-pin');
  var steps = [], storyStart = [], benchItems = [];
  (function buildBench() {
    var html = '', n = 0;
    STORIES.forEach(function (s, si) {
      storyStart.push(n);
      s.steps.forEach(function (st, k) {
        var first = k === 0;
        var label = first ? '<p class="bstep-story">' + escapeHtml(s.tab) + (s.paper ? ' · ' + (s.paper[1] ? '<a href="' + s.paper[1] + '" target="_blank" rel="noopener">' + escapeHtml(s.paper[0]) + ' ↗</a>' : escapeHtml(s.paper[0])) : '') + '</p>' : '<p class="bstep-story" aria-hidden="true"></p>';
        var no = String(k + 1).padStart(2, '0');
        var media, title, text, skills;
        if (st.video) {
          title = st.title; text = st.text; skills = st.skills;
          media = '<video muted playsinline loop preload="none" poster="' + BV + 'images/' + st.video + '-poster.webp" data-webm="' + BV + 'videos/' + st.video + '.webm" data-mp4="' + BV + 'videos/' + st.video + '.mp4" aria-label="Rendered porous electrolyte cube, layers separating"></video>';
        } else {
          title = st[1]; text = st[2]; skills = st[5];
          var alt = title + ' — ' + s.tab + ', step ' + (k + 1) + ' of ' + s.steps.length;
          var im = ' alt="' + escapeHtml(alt) + '" width="' + st[3] + '" height="' + st[4] + '" loading="lazy" decoding="async" data-i="' + benchItems.length + '">';
          if (TFIG[st[0]]) {
            /* transparent figure: a light-theme and a dark-theme version, CSS shows one */
            media = '<img class="fig-l is-fig" src="' + R + st[0] + '-t.webp"' + im + '<img class="fig-d is-fig" src="' + R + st[0] + '-t-dark.webp"' + im.replace(' alt="' + escapeHtml(alt) + '"', ' alt=""');
            benchItems.push({ src: R + st[0] + '-t-dark.webp', alt: alt, cap: title + ' — ' + text });
          } else {
            media = '<img src="' + R + st[0] + '.jpg"' + im;
            benchItems.push({ src: R + st[0] + '.jpg', alt: alt, cap: title + ' — ' + text });
          }
        }
        html += '<li class="bstep' + (first ? ' is-story-start' : '') + '" data-story="' + si + '" data-step="' + n + '"' + (skills ? ' data-skills="' + skills + '"' : '') + '>' + label +
          '<div class="bstep-media">' + media + '</div>' +
          '<div class="bstep-cap"><span class="bstep-no">' + no + '</span><h3 class="bstep-title">' + escapeHtml(title) + '</h3><p class="bstep-text">' + escapeHtml(text) + '</p></div></li>';
        n++;
      });
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'bench-tab'; b.id = 'bench-tab-' + si;
      b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', 'bench-viewport');
      b.setAttribute('aria-selected', String(si === 0)); b.tabIndex = si === 0 ? 0 : -1;
      b.textContent = s.tab;
      b.addEventListener('click', function () { goStep(storyStart[si]); });
      tabsEl.appendChild(b);
    });
    track.innerHTML = html;
    steps = $$('.bstep', track);
    $$('img', track).forEach(function (img) { img.addEventListener('click', function () { openLightbox(benchItems, +img.getAttribute('data-i')); }); });
    $$('video', track).forEach(DK.watchVideo);
    vp.setAttribute('aria-labelledby', 'bench-tab-0');
  })();
  var benchTabs = $$('.bench-tab', tabsEl);
  tabsEl.addEventListener('keydown', function (e) {
    var cur = benchTabs.indexOf(document.activeElement), next = -1;
    if (cur < 0) return;
    if (e.key === 'ArrowRight') next = (cur + 1) % benchTabs.length;
    if (e.key === 'ArrowLeft') next = (cur - 1 + benchTabs.length) % benchTabs.length;
    if (e.key === 'Home') next = 0;
    if (e.key === 'End') next = benchTabs.length - 1;
    if (next >= 0) { e.preventDefault(); benchTabs[next].focus(); benchTabs[next].click(); }
  });
  var trackW = 0, maxX = 0, stepX = [], benchStep = 0, benchStory = -1;
  function layoutBench() {
    if (!track) return;
    trackW = track.scrollWidth;
    maxX = Math.max(0, trackW - vp.clientWidth);
    var pad = parseFloat(getComputedStyle(track).paddingLeft) || 0;
    stepX = steps.map(function (s) { return clamp(s.offsetLeft - pad, 0, maxX); });
    if (!benchSwipe) bench.style.setProperty('--bench-h', (maxX + DK.vh * 1.15) + 'px');
  }
  window.addEventListener('load', layoutBench);
  layoutBench();
  function benchX() { return benchSwipe ? vp.scrollLeft : DK.pinProgress(bench) * maxX; }
  function setActiveStory(si) {
    if (si === benchStory) return;
    benchStory = si;
    benchTabs.forEach(function (t, k) { t.setAttribute('aria-selected', String(k === si)); t.tabIndex = k === si ? 0 : -1; });
    vp.setAttribute('aria-labelledby', 'bench-tab-' + si);
  }
  function goStep(i) {
    i = clamp(i, 0, steps.length - 1);
    var x = stepX[i];
    if (benchSwipe) { vp.scrollTo({ left: x, behavior: DK.reduced ? 'auto' : 'smooth' }); return; }
    var r = bench.getBoundingClientRect();
    var top = r.top + window.scrollY + (maxX ? x / maxX : 0) * (r.height - DK.vh) + 2;
    if (lenis) lenis.scrollTo(top, { duration: 1.0 }); else window.scrollTo({ top: top, behavior: DK.reduced ? 'auto' : 'smooth' });
  }
  DK.onFrame(function () {
    var r = bench.getBoundingClientRect();
    if (r.bottom < -50 || r.top > DK.vh + 50) return;
    var x = benchX();
    if (!benchSwipe) { track.style.setProperty('--bx', x.toFixed(1)); }
    bench.style.setProperty('--p', maxX ? (x / maxX).toFixed(4) : 0);
    var k = 0;
    for (var i = 0; i < stepX.length; i++) if (stepX[i] <= x + 40) k = i;
    if (k !== benchStep || benchStory < 0) {
      benchStep = k;
      setActiveStory(+steps[k].getAttribute('data-story'));
      countEl.textContent = 'Step ' + (k + 1) + ' / ' + steps.length;
    }
  });
  var benchTimer = 0;
  function setBenchPlay(on) {
    clearInterval(benchTimer);
    playBtn.classList.toggle('is-playing', on);
    playBtn.setAttribute('aria-label', on ? 'Pause the stories' : 'Play the stories');
    if (on) benchTimer = setInterval(function () {
      if (benchStep >= steps.length - 1) { setBenchPlay(false); return; }
      goStep(benchStep + 1);
    }, 2600);
  }
  playBtn.addEventListener('click', function () { setBenchPlay(!playBtn.classList.contains('is-playing')); });
  vp.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') { e.preventDefault(); setBenchPlay(false); goStep(benchStep + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); setBenchPlay(false); goStep(benchStep - 1); }
    else if (e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); setBenchPlay(!playBtn.classList.contains('is-playing')); }
    else if (e.key === 'Home') { e.preventDefault(); goStep(0); }
    else if (e.key === 'End') { e.preventDefault(); goStep(steps.length - 1); }
  });
  window.addEventListener('wheel', function () { if (playBtn.classList.contains('is-playing')) setBenchPlay(false); }, { passive: true });

  /* ---------------------------------------------------------- 06 cell UI */
  var modeBtns = $$('#cell-mode button'), explodeBtn = $('#cell-explode'), flowBtn = $('#cell-flow'), flowNote = $('#cell-flow-note');
  var cellState = { mode: 'solid', explode: false, charge: false };
  var cellLede = $('#cell-lede');
  function syncCell() {
    if (DK.cell) { DK.cell.setMode(cellState.mode); DK.cell.setExplode(cellState.explode); DK.cell.setFlow(cellState.charge); }
    cellEl.classList.toggle('lis-mode', cellState.mode === 'lis');
    $$('#cell-labels li').forEach(function (li) {
      var t = li.getAttribute('data-' + cellState.mode); if (t) li.textContent = t;
    });
    /* the flat (no-3D) cell can't be turned, so only the 3D version mentions dragging */
    var how = root.classList.contains('no-3d') ? ' Scroll to pull the layers apart.' : ' Scroll to pull the layers apart; drag to turn it.';
    cellLede.textContent = (cellState.mode === 'solid' ? 'A solid-state lithium-metal cell.' : 'A lithium–sulfur cell.') + how;
    flowNote.textContent = cellState.charge ? 'Charging: Li⁺ moves from the cathode back to the anode.' : 'Discharging: Li⁺ moves from the anode to the cathode.';
    flowBtn.textContent = cellState.charge ? 'Discharge' : 'Charge';
    explodeBtn.textContent = cellState.explode ? 'Collapse' : 'Explode';
    explodeBtn.setAttribute('aria-pressed', String(cellState.explode));
  }
  DK.syncCell = syncCell;
  modeBtns.forEach(function (b, i) {
    b.addEventListener('click', function () {
      cellState.mode = b.getAttribute('data-mode');
      modeBtns.forEach(function (o) { var on = o === b; o.setAttribute('aria-checked', String(on)); o.tabIndex = on ? 0 : -1; });
      syncCell();
    });
    b.tabIndex = i === 0 ? 0 : -1;
    b.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); var o = modeBtns[(i + 1) % 2]; o.focus(); o.click(); }
    });
  });
  explodeBtn.addEventListener('click', function () { cellState.explode = !cellState.explode; syncCell(); });
  flowBtn.addEventListener('click', function () { cellState.charge = !cellState.charge; syncCell(); });
  $('#cell-reset').addEventListener('click', function () { if (DK.cell) DK.cell.reset(); });
  /* CSS fallback stack follows scroll / explode */
  var cellNarrow = window.matchMedia('(max-width: 900px)'), cellStage = $('.cell-stage', cellEl);
  DK.onFrame(function () {
    if (!root.classList.contains('no-3d')) return;
    var ex;
    if (cellNarrow.matches) {
      /* phones: the section is not pinned, so the layers spread as the cell passes through the screen */
      var r = cellStage.getBoundingClientRect();
      ex = clamp((DK.vh * 0.9 - r.top) / (DK.vh * 0.7), 0, 1);
    } else ex = clamp((DK.progress.cell || 0) * 1.6, 0, 1);
    if (cellState.explode) ex = 1;
    if (DK.reduced && !cellState.explode) ex = 0.6;
    cellEl.style.setProperty('--ex', ex.toFixed(3));
  });
  DK.cellState = cellState;

  /* ------------------------------------------------------- 07 journey */
  var stopsEls = $$('.stop'), globeNow = $('#globe-now');
  var STOP_LL = stopsEls.map(function (s) { return s.getAttribute('data-ll').split(',').map(Number); });
  DK.stops = STOP_LL;
  var activeStop = -1;
  var STOP_NAMES = ['Limerick', 'Madison', 'Philadelphia', 'Dübendorf', 'Chennai', 'Karaikudi']; /* latest first */
  DK.onFrame(function () {
    var j = $('#journey').getBoundingClientRect();
    if (j.bottom < 0 || j.top > DK.vh) return;
    var best = 0, bestD = 1e9, mid = DK.vh * 0.5;
    stopsEls.forEach(function (s, i) {
      var r = s.getBoundingClientRect();
      var d = Math.abs((r.top + Math.min(r.height, DK.vh * .6) / 2) - mid);
      if (d < bestD) { bestD = d; best = i; }
    });
    if (best !== activeStop) {
      activeStop = best;
      stopsEls.forEach(function (s, i) { s.classList.toggle('is-active', i === best); });
      globeNow.textContent = String(best + 1).padStart(2, '0') + ' / 06 · ' + STOP_NAMES[best];
      if (DK.globe) DK.globe.setActive(best);
      drawFlatActive(best);
    }
    var ls = $('.lecture-stack');
    if (ls && !DK.reduced) {
      var lr = ls.getBoundingClientRect();
      ls.style.setProperty('--par', clamp((DK.vh / 2 - (lr.top + lr.height / 2)) / DK.vh, -1, 1).toFixed(3));
    }
  });
  /* world.js is 356 KB: load it only when the journey is near */
  var worldP = null;
  DK.loadWorld = function () {
    if (window.WORLD) return Promise.resolve(window.WORLD);
    if (worldP) return worldP;
    worldP = new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = 'assets/world.js'; s.async = true;
      s.onload = function () { window.WORLD ? res(window.WORLD) : rej(new Error('WORLD missing')); };
      s.onerror = rej;
      document.head.appendChild(s);
    });
    return worldP;
  };
  function projY(lat) { return 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * lat * Math.PI / 180)); }
  DK.proj = function (lon, lat, W) { W = W || 1000; return [(lon + 180) / 360 * W, (projY(84) - projY(lat)) / (2 * Math.PI) * W]; };
  var flat = $('#flatmap'), flatReady = false;
  function buildFlat() {
    if (flatReady) return;
    DK.loadWorld().then(function (w) {
      flat.setAttribute('viewBox', '0 0 ' + w.W + ' ' + Math.round(w.H));
      $('.fm-land', flat).setAttribute('d', w.d);
      var pts = STOP_LL.map(function (ll) { return DK.proj(ll[0], ll[1], w.W); });
      var arcs = '', pins = '';
      for (var i = 1; i < pts.length; i++) {
        var a = pts[i - 1], b = pts[i], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 - Math.max(18, Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.25);
        arcs += '<path d="M' + a[0].toFixed(1) + ' ' + a[1].toFixed(1) + 'Q' + mx.toFixed(1) + ' ' + my.toFixed(1) + ' ' + b[0].toFixed(1) + ' ' + b[1].toFixed(1) + '"/>';
      }
      pts.forEach(function (p, i) { pins += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="5"><title>' + STOP_NAMES[i] + '</title></circle>'; });
      $('.fm-arcs', flat).innerHTML = arcs;
      $('.fm-pins', flat).innerHTML = pins;
      flatReady = true;
      drawFlatActive(activeStop);
    }).catch(function () {});
  }
  function drawFlatActive(i) {
    if (!flatReady) return;
    $$('.fm-arcs path', flat).forEach(function (p, k) { p.classList.toggle('is-on', k < i); });
    $$('.fm-pins circle', flat).forEach(function (c, k) { c.classList.toggle('is-on', k === i); });
  }
  DK.buildFlatMap = buildFlat;
  if ('IntersectionObserver' in window) {
    var jIO = new IntersectionObserver(function (es) {
      if (es[0].isIntersecting) { if (root.classList.contains('no-3d')) buildFlat(); else DK.loadWorld().catch(function () {}); jIO.disconnect(); }
    }, { rootMargin: '1200px 0px' });
    jIO.observe($('#journey'));
  } else buildFlat();

  /* ------------------------------------------- 08 certificate ring */
  var CERT_N = 31;
  var ringScene = $('#ring-scene'), ring = $('#ring');
  var certItems = [];
  var flatRing = DK.reduced || DK.vw < 600;
  (function buildRing() {
    var step = 360 / CERT_N, html = '';
    for (var i = 0; i < CERT_N; i++) {
      var n = String(i + 1).padStart(2, '0');
      certItems.push({ src: 'assets/certs/c' + n + '.jpg', alt: 'Certificate ' + (i + 1) + ' of ' + CERT_N, cap: 'Certificate ' + (i + 1) + ' of ' + CERT_N });
      html += '<button class="ring-item" type="button" style="--i:' + i + '" data-i="' + i + '" aria-label="Open certificate ' + (i + 1) + ' of ' + CERT_N + '" tabindex="-1"><img data-src="assets/certs/c' + n + '-t.jpg" alt="" width="360" height="255" decoding="async"></button>';
    }
    ring.innerHTML = html;
    ring.style.setProperty('--step', step);
    var w = DK.vw < 600 ? 150 : 196;
    ring.style.setProperty('--r', Math.round(CERT_N * w / (2 * Math.PI)) + 'px');
    if (flatRing) ringScene.classList.add('ring-flat');
  })();
  var ringBtns = $$('.ring-item', ring);
  if (ringBtns[0]) ringBtns[0].tabIndex = 0;
  function loadRingImgs() { $$('img[data-src]', ring).forEach(function (im) { im.src = im.getAttribute('data-src'); im.removeAttribute('data-src'); }); }
  if ('IntersectionObserver' in window) {
    var rIO = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { loadRingImgs(); rIO.disconnect(); } }, { rootMargin: '600px 0px' });
    rIO.observe(ringScene);
  } else loadRingImgs();
  var ry = 0, ryTarget = 0, ringHover = false, ringDrag = null, ringVisible = false, ringFocus = 0;
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { ringVisible = es[0].isIntersecting; }).observe(ringScene);
  ringScene.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') ringHover = true; });
  ringScene.addEventListener('pointerleave', function () { ringHover = false; });
  ringScene.addEventListener('pointerdown', function (e) {
    if (flatRing) return;
    ringDrag = { x: e.clientX, r: ryTarget, moved: false };
  });
  window.addEventListener('pointermove', function (e) {
    if (!ringDrag) return;
    var dx = e.clientX - ringDrag.x;
    if (Math.abs(dx) > 5) ringDrag.moved = true;
    ryTarget = ringDrag.r + dx * 0.18;
  });
  window.addEventListener('pointerup', function () { if (ringDrag) { var m = ringDrag.moved; setTimeout(function () { ringDrag = null; }, 0); ringDrag.wasMoved = m; } });
  ring.addEventListener('click', function (e) {
    var b = e.target.closest('.ring-item');
    if (!b || (ringDrag && ringDrag.wasMoved)) return;
    openLightbox(certItems, +b.getAttribute('data-i'));
  });
  function ringFocusTo(i) {
    ringFocus = (i + CERT_N) % CERT_N;
    ringBtns.forEach(function (b, k) { b.tabIndex = k === ringFocus ? 0 : -1; });
    ryTarget = -ringFocus * (360 / CERT_N);
    ringBtns[ringFocus].focus({ preventScroll: true });
    if (flatRing) ringBtns[ringFocus].scrollIntoView({ inline: 'center', block: 'nearest', behavior: DK.reduced ? 'auto' : 'smooth' });
  }
  ringScene.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') { e.preventDefault(); ringFocusTo(ringFocus + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); ringFocusTo(ringFocus - 1); }
    else if (e.key === 'Home') { e.preventDefault(); ringFocusTo(0); }
    else if (e.key === 'End') { e.preventDefault(); ringFocusTo(CERT_N - 1); }
    else if ((e.key === 'Enter' || e.key === ' ') && e.target === ringScene) { e.preventDefault(); openLightbox(certItems, ringFocus); }
  });
  ringScene.addEventListener('focusin', function () { ringHover = true; });
  ringScene.addEventListener('focusout', function () { ringHover = false; });
  if (!flatRing) DK.onFrame(function () {
    if (!ringVisible) return;
    if (!ringHover && !ringDrag) ryTarget -= 0.06;
    ry += (ryTarget - ry) * 0.08;
    ring.style.setProperty('--ry', ry.toFixed(2));
  });

  /* ------------------------------------------------------- 09 toolkit */
  var TOOLKIT = [
    ['Cell building', [['Cc', 'Coin cells (CR2032)', 'coin'], ['Pc', 'Pouch cells'], ['18', '18650 cells'], ['Fx', 'Flexible cells', 'cnt'], ['Tc', 'Slurry & tape casting'], ['Rp', 'Roll pressing'], ['Gb', 'Glovebox']]],
    ['Electrochemistry', [['Ei', 'EIS + circuit fitting', 'eis'], ['Cv', 'Cyclic voltammetry'], ['Gc', 'Charge–discharge & rate'], ['Gt', 'GITT'], ['Ls', 'LSV'], ['Ar', 'Arrhenius conductivity'], ['4p', 'Four-probe conductivity']]],
    ['Characterisation', [['Xr', 'XRD', 'xrd'], ['Sx', 'SAXS'], ['Ra', 'Raman (operando)', 'raman'], ['Xp', 'XPS'], ['Ir', 'FT-IR'], ['Se', 'SEM / EDX', 'sem'], ['Te', 'TEM', 'tem'], ['Af', 'AFM'], ['Bt', 'BET'], ['Nm', 'NMR'], ['Tg', 'TGA / DSC', 'tga']]],
    ['Synthesis & processing', [['Ss', 'Solid-state reaction'], ['Sg', 'Sol-gel'], ['Hy', 'Hydrothermal'], ['Es', 'Electrospinning', 'electrospinning'], ['Bm', 'Ball milling', 'ballmill'], ['Ad', 'ALD'], ['Sp', 'Sputtering'], ['Ct', 'CNT yarns & coatings', 'cnt'], ['Dl', 'DLP printing', 'dlp'], ['Fd', 'FDM printing'], ['Ds', 'Debinding & sintering', 'sintering']]],
    ['Software & data', [['Py', 'Python'], ['Ml', 'MATLAB'], ['Or', 'OriginLab'], ['Sa', 'SAXSanalysis'], ['Cm', 'COMSOL'], ['Sw', 'SolidWorks'], ['S3', 'Simplify3D'], ['Lx', 'LaTeX'], ['Ik', 'Inkscape'], ['Gi', 'GIMP'], ['Bl', 'Blender', 'blender']]]
  ];
  var SEC_NAME = { failure: 'Why batteries fail', seeing: 'Seeing the invisible', work: 'What I work on', bench: 'Bench stories', journey: 'Journey', hero: 'Hero' };
  var ptable = $('#ptable'), tkSeen = $('#tk-seen'), tkFilters = $('#tk-filters');
  (function buildToolkit() {
    var html = '', num = 0;
    TOOLKIT.forEach(function (g, gi) {
      html += '<div class="pt-group" data-g="' + gi + '"><h3>' + escapeHtml(g[0]) + '</h3><div class="pt-tiles">';
      g[1].forEach(function (t) {
        num++;
        var ref = t[2] ? ' data-ref="' + t[2] + '" tabindex="0" role="button" aria-label="' + escapeHtml(t[1]) + ': show where it appears on this page"' : '';
        html += '<div class="tile' + (t[2] ? ' has-ref' : '') + '"' + ref + '><span class="t-no">' + num + '</span><span class="t-sym" aria-hidden="true">' + escapeHtml(t[0]) + '</span><span class="t-name">' + escapeHtml(t[1]) + '</span></div>';
      });
      html += '</div></div>';
    });
    ptable.innerHTML = html;
    var fh = '<button class="chip" type="button" aria-pressed="true" data-g="all">All</button>';
    TOOLKIT.forEach(function (g, gi) { fh += '<button class="chip" type="button" aria-pressed="false" data-g="' + gi + '">' + escapeHtml(g[0]) + '</button>'; });
    tkFilters.innerHTML = fh;
  })();
  /* elements that carry the same skill key elsewhere on the page */
  $('#stage-hero').setAttribute('data-skills', 'blender');
  $$('.fail-fig').forEach(function (f) { f.setAttribute('data-skills', 'blender'); });
  $('#tem-zoom').setAttribute('data-skills', 'tem');
  $$('.stop')[3].setAttribute('data-skills', 'tga dlp'); /* Empa */
  $$('.stop')[1].setAttribute('data-skills', 'cnt'); /* UW-Madison */
  $$('.stop')[0].setAttribute('data-skills', 'raman'); /* Limerick */
  function skillTargets(key) { return $$('[data-skills~="' + key + '"]'); }
  function showSkill(tile, on) {
    var key = tile.getAttribute('data-ref');
    var els = skillTargets(key);
    els.forEach(function (el) { el.classList.toggle('skill-hit', on); });
    if (on) {
      var secs = [];
      els.forEach(function (el) { var s = el.closest('main > section'); var n = s && SEC_NAME[s.id]; if (n && secs.indexOf(n) < 0) secs.push(n); });
      tkSeen.textContent = $('.t-name', tile).textContent + ' — seen in: ' + (secs.join(' · ') || '—') + '. Press Enter to jump there.';
    } else tkSeen.textContent = '';
  }
  $$('.tile.has-ref', ptable).forEach(function (t) {
    t.addEventListener('mouseenter', function () { showSkill(t, true); });
    t.addEventListener('mouseleave', function () { showSkill(t, false); });
    t.addEventListener('focus', function () { showSkill(t, true); });
    t.addEventListener('blur', function () { showSkill(t, false); });
    function jump() { var el = skillTargets(t.getAttribute('data-ref'))[0]; if (el) scrollToTarget(el.closest('section') === el ? el : el, { focus: false }); }
    t.addEventListener('click', jump);
    t.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); jump(); } });
  });
  tkFilters.addEventListener('click', function (e) {
    var b = e.target.closest('.chip'); if (!b) return;
    $$('.chip', tkFilters).forEach(function (c) { c.setAttribute('aria-pressed', String(c === b)); });
    var g = b.getAttribute('data-g');
    $$('.pt-group', ptable).forEach(function (el) { el.classList.toggle('is-hidden', g !== 'all' && el.getAttribute('data-g') !== g); });
  });

  /* ------------------------------------------------- 10 publications */
  var PUBS = (window.PUBS || []).slice();
  function fold(s) {
    return String(s).replace(/<[^>]+>/g, '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[–—−‐]/g, '-');
  }
  var ALIAS = { llzo: ['li7la3zr2o12', 'llzo', 'lithium lanthanum zirconium'], garnet: ['li7la3zr2o12', 'garnet', 'lithium lanthanum zirconium'], nasicon: ['na3v2(po4)3', 'nasicon', 'sodium vanadium phosphate'], nvp: ['na3v2(po4)3', 'sodium vanadium phosphate'], 'li-s': ['lithium-sulfur', 'sulfur'], lis: ['lithium-sulfur', 'sulfur'], cnt: ['nanotube', 'mwcnt'], li2s: ['li2s', 'sulfur'], lfs: ['li2fesio4', 'orthosilicate'] };
  PUBS.forEach(function (p, i) { p._i = i; p._hay = fold([p.title, p.journal, p.authors, p.details, p.year].join(' ')); });
  var pubList = $('#pub-list'), pubSearch = $('#pub-search'), pubFilters = $('#pub-filters'), pubCount = $('#pub-count'), pubMore = $('#pub-more');
  var pubFilter = 'all', pubAll = false, PUB_PAGE = 8;
  (function buildPubFilters() {
    var years = PUBS.map(function (p) { return p.year; }).filter(function (y, i, a) { return a.indexOf(y) === i; }).sort(function (a, b) { return b - a; });
    var h = '<button class="chip" type="button" aria-pressed="true" data-f="all">All</button><button class="chip" type="button" aria-pressed="false" data-f="first">First-author</button>';
    years.forEach(function (y) { h += '<button class="chip" type="button" aria-pressed="false" data-f="' + y + '">' + y + '</button>'; });
    pubFilters.innerHTML = h;
  })();
  function hiTitle(title, toks) {
    var out = escapeHtml(title);
    if (!toks.length) return out;
    /* highlight on the plain-text title using a folded index map */
    var f = '', map = [];
    for (var i = 0; i < title.length; i++) { var c = fold(title[i]); for (var k = 0; k < c.length; k++) { f += c[k]; map.push(i); } }
    var marks = new Array(title.length).fill(false);
    toks.forEach(function (t) { var idx = f.indexOf(t); while (idx >= 0 && t) { for (var j = idx; j < idx + t.length; j++) marks[map[j]] = true; idx = f.indexOf(t, idx + t.length); } });
    out = ''; var open = false;
    for (var m = 0; m < title.length; m++) {
      if (marks[m] && !open) { out += '<mark>'; open = true; }
      if (!marks[m] && open) { out += '</mark>'; open = false; }
      out += escapeHtml(title[m]);
    }
    return out + (open ? '</mark>' : '');
  }
  function renderPubs() {
    var q = fold(pubSearch.value.trim());
    var toks = q ? q.split(/\s+/).filter(Boolean) : [];
    var res = PUBS.filter(function (p) {
      if (pubFilter === 'first' && !p.first) return false;
      if (/^\d{4}$/.test(pubFilter) && String(p.year) !== pubFilter) return false;
      return toks.every(function (t) {
        if (p._hay.indexOf(t) >= 0) return true;
        var al = ALIAS[t]; return al ? al.some(function (a) { return p._hay.indexOf(a) >= 0; }) : false;
      });
    });
    var hiToks = [];
    toks.forEach(function (t) { hiToks.push(t); (ALIAS[t] || []).forEach(function (a) { hiToks.push(a); }); });
    var show = (pubAll || toks.length || pubFilter !== 'all') ? res : res.slice(0, PUB_PAGE);
    pubList.innerHTML = show.map(function (p) {
      var doi = p.doi ? '<a class="pub-doi" href="https://doi.org/' + escapeHtml(p.doi) + '" target="_blank" rel="noopener" aria-label="DOI for ' + escapeHtml(p.title) + ' (opens in a new tab)">DOI ↗</a>' : '<span class="pub-doi small" aria-hidden="true"></span>';
      return '<li class="pub"><span class="pub-year">' + p.year + '</span><div><p class="pub-title">' + (p.doi ? '<a class="pub-link" href="https://doi.org/' + escapeHtml(p.doi) + '" target="_blank" rel="noopener">' + hiTitle(p.title, hiToks) + '<span class="pub-arrow" aria-hidden="true"> ↗</span><span class="sr-only"> (opens the paper in a new tab)</span></a>' : hiTitle(p.title, hiToks)) + (p.first ? '<span class="pub-first">First author</span>' : '') + '</p>' +
        '<p class="pub-auth">' + p.authors + '</p><p class="pub-src"><i>' + escapeHtml(p.journal) + '</i> ' + escapeHtml(p.details) + '</p></div>' + doi + '</li>';
    }).join('') || '<li class="pub"><span></span><p>No papers match. Try another word, or clear the filter.</p></li>';
    pubCount.textContent = res.length === PUBS.length ? 'Showing ' + show.length + ' of ' + PUBS.length + ' articles' : res.length + ' of ' + PUBS.length + ' articles match';
    pubMore.hidden = show.length >= res.length;
  }
  pubSearch.addEventListener('input', renderPubs);
  pubFilters.addEventListener('click', function (e) {
    var b = e.target.closest('.chip'); if (!b) return;
    pubFilter = b.getAttribute('data-f');
    $$('.chip', pubFilters).forEach(function (c) { c.setAttribute('aria-pressed', String(c === b)); });
    renderPubs();
  });
  pubMore.addEventListener('click', function () { pubAll = true; renderPubs(); });
  renderPubs();

  /* count-ups (once) */
  var statsEl = $('#stats'), counted = false;
  function countUp() {
    if (counted) return; counted = true;
    if (DK.reduced) return;
    $$('dd[data-count]', statsEl).forEach(function (dd) {
      var end = +dd.getAttribute('data-count'), t0 = performance.now(), dur = 1400;
      (function tick(t) {
        var k = clamp((t - t0) / dur, 0, 1), e = 1 - Math.pow(1 - k, 3);
        dd.textContent = Math.round(end * e);
        if (k < 1) requestAnimationFrame(tick);
      })(t0);
    });
  }
  /* bar chart: papers per year (first-author share in accent) */
  var chart = $('#pub-chart'), chartK = DK.reduced ? 1 : 0, chartOn = false;
  function drawChart() {
    var ctx = chart.getContext('2d');
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = chart.clientWidth, h = chart.clientHeight;
    if (!w) return;
    chart.width = w * dpr; chart.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var cs = getComputedStyle(root);
    var ink = cs.getPropertyValue('--ink').trim(), muted = cs.getPropertyValue('--muted').trim(), line = cs.getPropertyValue('--line').trim(), acc = cs.getPropertyValue('--accent').trim();
    var years = [], y0 = 2018, y1 = 2025;
    for (var y = y0; y <= y1; y++) years.push(y);
    var tot = years.map(function (y) { return PUBS.filter(function (p) { return p.year === y; }).length; });
    var fst = years.map(function (y) { return PUBS.filter(function (p) { return p.year === y && p.first; }).length; });
    var max = Math.max.apply(null, tot) || 1;
    var padB = 26, padT = 20, bw = Math.min(56, (w / years.length) * 0.56);
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = line; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, h - padB + .5); ctx.lineTo(w, h - padB + .5); ctx.stroke();
    ctx.font = '12px "JetBrains Mono", monospace'; ctx.textAlign = 'center';
    years.forEach(function (y, i) {
      var cx = (i + .5) * (w / years.length);
      var hh = (h - padB - padT) * (tot[i] / max) * chartK;
      var hf = (h - padB - padT) * (fst[i] / max) * chartK;
      ctx.fillStyle = muted; ctx.globalAlpha = .45;
      ctx.fillRect(cx - bw / 2, h - padB - hh, bw, hh);
      ctx.globalAlpha = 1; ctx.fillStyle = acc;
      ctx.fillRect(cx - bw / 2, h - padB - hf, bw, hf);
      ctx.fillStyle = muted; ctx.fillText(String(y), cx, h - 8);
      if (chartK > .95) { ctx.fillStyle = ink; ctx.fillText(String(tot[i]), cx, h - padB - hh - 6); }
    });
  }
  $('.pub-chart figcaption').innerHTML = 'Articles per year · <span style="color:var(--accent)">■</span> first-author share';
  function animateChart() {
    if (chartOn) return; chartOn = true;
    if (DK.reduced) { drawChart(); return; }
    var t0 = performance.now();
    (function tick(t) { chartK = 1 - Math.pow(1 - clamp((t - t0) / 1200, 0, 1), 3); drawChart(); if (chartK < 1) requestAnimationFrame(tick); })(t0);
  }
  if ('IntersectionObserver' in window) {
    var pIO = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (!en.isIntersecting) return; if (en.target === statsEl) countUp(); else animateChart(); pIO.unobserve(en.target); });
    }, { threshold: 0.35 });
    pIO.observe(statsEl); pIO.observe(chart);
  } else { countUp(); animateChart(); }
  document.addEventListener('dk-theme', function () { if (chartOn) drawChart(); });
  window.addEventListener('resize', function () { if (chartOn) drawChart(); });

  /* ------------------------------------------------------ 11 contact */
  var mv = $('#mascot-v'), mBox = $('#mascot-box');
  var MV = 'assets/mascot/video/', MA = 'assets/mascot/anim/';
  var mascotState = 'none', mascotSeen = false;
  /* Transparent WebM (VP9 alpha) works in Chrome, Edge and Firefox. Anywhere else the MP4
     would show a light box, so those browsers get transparent animated WebP instead. */
  var mAnim = !(webmOK && !noAlphaVideo);
  var mImg = null, mBlobs = {}, mEndT = 0;
  var CLIP_MS = { entrance: 6960, 'walk-laugh': 3000, 'happy-jump': 3000 };
  if (mAnim) {
    mImg = document.createElement('img');
    mImg.className = 'mascot-v'; mImg.alt = ''; mImg.setAttribute('aria-hidden', 'true');
    mImg.src = mv.getAttribute('poster');
    mv.replaceWith(mImg);
  }
  function animSrc(name, cb) {
    /* a fresh blob URL restarts the animation without downloading the file again */
    if (mBlobs[name]) return cb(URL.createObjectURL(mBlobs[name]));
    if (!window.fetch || location.protocol === 'file:') return cb(MA + name + '.webp?' + Date.now());
    fetch(MA + name + '.webp').then(function (r) { if (!r.ok) throw 0; return r.blob(); })
      .then(function (b) { mBlobs[name] = b; cb(URL.createObjectURL(b)); })
      .catch(function () { cb(MA + name + '.webp'); });
  }
  function mascotPlay(name, loop) {
    if (DK.reduced) return;
    mascotState = name;
    if (mAnim) {
      clearTimeout(mEndT);
      animSrc(name, function (url) {
        if (mascotState !== name) return;
        var old = mImg.src;
        mImg.onload = function () {
          if (/^blob:/.test(old)) URL.revokeObjectURL(old);
          if (!loop) mEndT = setTimeout(function () { if (mascotState === name) mascotPlay('idle', true); }, CLIP_MS[name] || 3000);
        };
        mImg.src = url;
      });
      return;
    }
    mv.loop = !!loop;
    mv.poster = 'assets/mascot/images/d-mascot-' + name + '.webp';
    mv.src = MV + name + '.webm';
    var p = mv.play(); if (p && p.catch) p.catch(function () {});
  }
  mv.addEventListener('ended', function () { if (mascotState !== 'idle') mascotPlay('idle', true); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      var en = es[0];
      if (en.isIntersecting) { if (!mascotSeen) { mascotSeen = true; mascotPlay('entrance', false); } else if (!mAnim && mv.paused && mascotState === 'idle') mv.play().catch(function () {}); }
      else if (!mAnim && !mv.paused) mv.pause();
    }, { threshold: 0.4 }).observe(mBox);
  }
  var hoverT = 0;
  [mBox, $('#rq-send')].forEach(function (el) {
    el.addEventListener('pointerenter', function (e) {
      if (e.pointerType !== 'mouse' || !mascotSeen || mascotState === 'entrance' || mascotState === 'happy-jump' || mascotState === 'walk-laugh') return;
      clearTimeout(hoverT);
      hoverT = setTimeout(function () { mascotPlay('walk-laugh', false); }, 120);
    });
    el.addEventListener('pointerleave', function () { clearTimeout(hoverT); });
  });
  /* request form: posted with fetch to Web3Forms, which forwards it by email.
     The site never shows an address; the access key in index.html can only send to the owner. */
  var form = $('#req-form'), rqStatus = $('#rq-status'), rqSend = $('#rq-send');
  function rqSay(msg, bad) { rqStatus.textContent = msg; rqStatus.classList.toggle('is-bad', !!bad); }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var bad = $$('[required]', form).filter(function (el) { return el.type === 'checkbox' ? !el.checked : !el.value.trim() || (el.type === 'email' && !el.checkValidity()); });
    $$('.field, .consent', form).forEach(function (f) { f.classList.remove('is-bad'); });
    bad.forEach(function (el) { el.closest('.field, .consent').classList.add('is-bad'); });
    if (bad.length) { rqSay('Please fill in the highlighted fields.', true); bad[0].focus(); return; }
    if (form.elements.botcheck.checked) return; /* spam bot */
    rqSend.disabled = true; rqSay('Sending…');
    fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || j.success === false) throw new Error(r.status); });
      })
      .then(function () {
        form.reset();
        rqSay('Thank you! Your request was sent. I will reply by email.');
        showToast('Request sent');
        if (mascotSeen) mascotPlay('happy-jump', false);
      })
      .catch(function () { rqSay('Sending failed. Please try again, or message me on LinkedIn.', true); })
      .then(function () { rqSend.disabled = false; });
  });
  /* "How a consultation works" dialog */
  var howto = $('#howto');
  $('#howto-open').addEventListener('click', function () { howto.showModal(); if (lenis) lenis.stop(); });
  $('[data-close-go]', howto).addEventListener('click', function (e) {
    e.preventDefault(); e.stopPropagation();
    howto.close();
    setTimeout(function () { $('#rq-name').focus({ preventScroll: false }); }, 50);
  });
  /* mascot 3D dialog (the renderer lives in cinema3d.js) */
  var mDialog = $('#mascot-dialog');
  $('#mascot-open').addEventListener('click', function () {
    mDialog.showModal();
    if (lenis) lenis.stop();
    if (DK.mascot3d && !root.classList.contains('no-3d')) DK.mascot3d.open();
    else { $('#md-stage').classList.add('is-fallback'); var fv = $('#md-fallback'); if (DK.reduced) ensureSrc(fv); else tryPlay(fv); }
  });
  mDialog.addEventListener('close', function () { if (DK.mascot3d) DK.mascot3d.close(); var fv = $('#md-fallback'); if (!fv.paused) fv.pause(); });

  /* -------------------------------------------------- command palette */
  var pal = $('#palette'), palIn = $('#pal-input'), palList = $('#pal-list'), palSel = 0, palRes = [];
  var PAL_ITEMS = [
    ['Why batteries fail', 'section', '#failure'], ['Seeing the invisible', 'section', '#seeing'], ['What I work on', 'section', '#work'],
    ['Stories from the bench', 'section', '#bench'], ['Inside the cell', 'section', '#cell'], ['The journey', 'section', '#journey'],
    ['Teaching, talks & training', 'section', '#talks'], ['Toolkit', 'section', '#toolkit'], ['Publications', 'section', '#publications'], ['Consulting & contact', 'section', '#contact'],
    ['Request a free consultation', 'action', function () { scrollToTarget($('#contact'), { focus: false }); setTimeout(function () { $('#rq-name').focus({ preventScroll: true }); }, DK.reduced ? 0 : 1000); }],
    ['Download CV (PDF)', 'action', function () { var a = document.createElement('a'); a.href = 'assets/Diwakar_Karuppiah_CV.pdf'; a.download = ''; document.body.appendChild(a); a.click(); a.remove(); }],
    ['Switch theme', 'action', function () { themeBtn.click(); }],
    ['How a consultation works', 'action', function () { $('#howto-open').click(); }],
    ['View the mascot in 3D', 'action', function () { $('#mascot-open').click(); }]
  ].map(function (x) { return { label: x[0], kind: x[1], run: x[2] }; });
  PUBS.forEach(function (p) {
    PAL_ITEMS.push({ label: p.title, kind: 'paper ' + p.year, run: function () {
      pubSearch.value = p.title.split(/\s+/).slice(0, 5).join(' ');
      pubFilter = 'all'; $$('.chip', pubFilters).forEach(function (c) { c.setAttribute('aria-pressed', String(c.getAttribute('data-f') === 'all')); });
      renderPubs(); scrollToTarget($('#publications'));
    } });
  });
  function palRender() {
    var q = fold(palIn.value.trim());
    palRes = PAL_ITEMS.map(function (it) {
      var f = fold(it.label), s = 0;
      if (!q) s = it.kind === 'section' || it.kind === 'action' ? 1 : 0;
      else if (f.indexOf(q) === 0) s = 3; else if (f.indexOf(q) > 0) s = 2;
      else if (q.split(/\s+/).every(function (t) { return f.indexOf(t) >= 0 || (ALIAS[t] || []).some(function (a) { return f.indexOf(a) >= 0; }); })) s = 1;
      return { it: it, s: s };
    }).filter(function (x) { return x.s > 0; }).sort(function (a, b) { return b.s - a.s; }).slice(0, 12).map(function (x) { return x.it; });
    palSel = 0;
    palList.innerHTML = palRes.map(function (it, i) { return '<li role="option" id="pal-' + i + '" aria-selected="' + (i === 0) + '"><span>' + escapeHtml(it.label) + '</span><span>' + escapeHtml(it.kind) + '</span></li>'; }).join('') || '<li role="option" aria-disabled="true"><span>No matches</span><span></span></li>';
    palIn.setAttribute('aria-activedescendant', palRes.length ? 'pal-0' : '');
  }
  function palMove(d) {
    if (!palRes.length) return;
    palSel = (palSel + d + palRes.length) % palRes.length;
    $$('li', palList).forEach(function (li, i) { li.setAttribute('aria-selected', String(i === palSel)); });
    palIn.setAttribute('aria-activedescendant', 'pal-' + palSel);
    var el = $('#pal-' + palSel); if (el) el.scrollIntoView({ block: 'nearest' });
  }
  function palRun(i) {
    var it = palRes[i]; if (!it) return;
    pal.close();
    if (typeof it.run === 'function') it.run(); else scrollToTarget($(it.run));
  }
  function openPalette() { if (pal.open) return; palIn.value = ''; palRender(); pal.showModal(); if (lenis) lenis.stop(); palIn.focus(); }
  $('#palette-open').addEventListener('click', openPalette);
  palIn.addEventListener('input', palRender);
  palIn.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); palMove(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); palMove(-1); }
    else if (e.key === 'Enter') { e.preventDefault(); palRun(palSel); }
  });
  palList.addEventListener('click', function (e) { var li = e.target.closest('li[id]'); if (li) palRun(+li.id.slice(4)); });
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); pal.open ? pal.close() : openPalette(); }
  });

  /* ------------------------------------------------------ custom cursor */
  var cursor = $('#cursor');
  if (DK.fine && !DK.reduced) {
    root.classList.add('has-cursor');
    var cx = -100, cy = -100, tx = -100, ty = -100;
    window.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      tx = e.clientX; ty = e.clientY;
      var t = e.target;
      cursor.classList.toggle('is-drag', !!(t.closest && t.closest('[data-drag], .ring-scene, .md-stage')));
      cursor.classList.toggle('is-hover', !!(t.closest && t.closest('a, button, [role="button"], img[data-lightbox], .bstep-media img, .lens-box')));
    }, { passive: true });
    document.addEventListener('mouseleave', function () { cursor.style.opacity = '0'; });
    document.addEventListener('mouseenter', function () { cursor.style.opacity = ''; });
    DK.onFrame(function () {
      cx += (tx - cx) * 0.25; cy += (ty - cy) * 0.25;
      cursor.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0)';
    });
  }

  /* --------------------------------------------------------- preloader */
  var pre = $('#preloader');
  function finishIntro() {
    root.classList.add('intro-done');
    setTimeout(function () { root.classList.remove('intro'); if (pre) pre.remove(); }, 250);
  }
  if (root.classList.contains('intro') && pre) {
    try { sessionStorage.setItem('dk-intro', '1'); } catch (e) {}
    var failsafe = setTimeout(finishIntro, 2200);
    setTimeout(function () {
      pre.classList.add('is-drawing');
      setTimeout(function () {
        var mark = $('.pre-mark', pre);
        var logo = $(DK.dark === false || root.getAttribute('data-theme') === 'light' ? '.brand-light' : '.brand-dark');
        var a = mark.getBoundingClientRect(), b = logo.getBoundingClientRect();
        if (b.width) {
          var s = b.width / a.width;
          mark.style.transform = 'translate(' + (b.left - a.left) + 'px,' + (b.top - a.top) + 'px) scale(' + s + ')';
        }
        pre.classList.add('is-flying');
        setTimeout(function () { clearTimeout(failsafe); finishIntro(); }, 430);
      }, 760);
    }, 260);
  } else if (pre) pre.remove();

  /* -------------------------------------------------------------- boot */
  DK.dark = root.getAttribute('data-theme') === 'dark';
  applyTheme(root.getAttribute('data-theme-mode') || 'dark', false);
  syncCell();
  startLenis();
  requestAnimationFrame(raf);
  window.addEventListener('load', function () {
    layoutBench();
    var idle = window.requestIdleCallback || function (f) { return setTimeout(f, 1200); };
    if (!DK.reduced) idle(preloadWalk);
  });
})();
