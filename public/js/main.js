/* STRATA — interactions. Requires gsap, ScrollTrigger and Lenis (globals). */
const { gsap, ScrollTrigger, Lenis } = window;
gsap.registerPlugin(ScrollTrigger);

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;
const isMobile = () => innerWidth <= 860;

const money = (n, { compact = false } = {}) => {
  if (compact) {
    if (n >= 1e9) return `$${(n / 1e9).toFixed(2).replace(/\.?0+$/, '')}B`;
    if (n >= 1e6) return `$${(n / 1e6).toFixed(2).replace(/\.?0+$/, '')}M`;
    if (n >= 1e4) return `$${Math.round(n / 1e3)}K`;
  }
  return '$' + Math.round(n).toLocaleString('en-US');
};
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function api(path, opts = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  let data = {};
  try { data = await res.json(); } catch { /* empty */ }
  if (!res.ok) throw Object.assign(new Error('Request failed'), { status: res.status, data });
  return data;
}

const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('is-on'), 3600);
}

/* ---------------------------------------------------------
   Text splitting
   --------------------------------------------------------- */
function splitChars(el) {
  const text = el.textContent;
  el.innerHTML = [...text].map((c) => `<span class="ch">${c === ' ' ? '&nbsp;' : esc(c)}</span>`).join('');
  return $$('.ch', el);
}
function splitWords(el) {
  const words = el.textContent.trim().split(/\s+/);
  el.innerHTML = words.map((w) => `<span class="w">${esc(w)}</span>`).join(' ');
  return $$('.w', el);
}
function splitLines(el) {
  const parts = el.innerHTML.split(/<br\s*\/?>/i);
  el.innerHTML = parts.map((p) => `<span class="ln"><span>${p.trim()}</span></span>`).join('');
  return $$('.ln > span', el);
}

/* ---------------------------------------------------------
   Smooth scroll
   --------------------------------------------------------- */
let lenis = null;
if (!REDUCED) {
  lenis = new Lenis({ duration: 1.15, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  lenis.stop();
}
function scrollToTarget(target, opts = {}) {
  if (lenis) lenis.scrollTo(target, { duration: 1.6, ...opts });
  else (typeof target === 'number' ? scrollTo({ top: target }) : $(target)?.scrollIntoView());
}

document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const id = a.getAttribute('href');
  if (id === '#' || id.startsWith('#property/')) return;
  const target = $(id);
  if (!target) return;
  e.preventDefault();
  if (document.body.classList.contains('menu-open')) toggleMenu(false);
  if (a.dataset.filterType !== undefined) setFilter({ type: a.dataset.filterType });
  scrollToTarget(id === '#home' ? 0 : target);
});

/* ---------------------------------------------------------
   Clock
   --------------------------------------------------------- */
const clockFmt = new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/New_York' });
function tickClock() { $$('[data-clock]').forEach((el) => (el.textContent = clockFmt.format(new Date()))); }
tickClock();
setInterval(tickClock, 15000);
$$('[data-year]').forEach((el) => (el.textContent = new Date().getFullYear()));

/* ---------------------------------------------------------
   Cursor + magnetic
   --------------------------------------------------------- */
const cursor = $('.cursor');
if (FINE && !REDUCED) {
  document.documentElement.classList.add('has-cursor');
  const dot = $('.cursor__dot'), ring = $('.cursor__ring'), label = $('.cursor__label');
  const dx = gsap.quickTo(dot, 'x', { duration: 0.08 }), dy = gsap.quickTo(dot, 'y', { duration: 0.08 });
  const rx = gsap.quickTo(ring, 'x', { duration: 0.45, ease: 'power3' }), ry = gsap.quickTo(ring, 'y', { duration: 0.45, ease: 'power3' });
  addEventListener('pointermove', (e) => { cursor.classList.add('is-live'); dx(e.clientX); dy(e.clientY); rx(e.clientX); ry(e.clientY); }, { passive: true });
  document.addEventListener('pointerover', (e) => {
    const labelled = e.target.closest('[data-cursor]');
    const hov = e.target.closest('a, button, label, select, input, textarea, .prop');
    if (labelled && !e.target.closest('a, button, input, select, textarea')) {
      label.textContent = labelled.dataset.cursor;
      cursor.classList.add('is-label'); cursor.classList.remove('is-hover');
    } else if (hov) {
      cursor.classList.add('is-hover'); cursor.classList.remove('is-label');
      if (hov.classList.contains('prop')) { label.textContent = 'View'; cursor.classList.add('is-label'); }
    } else {
      cursor.classList.remove('is-hover', 'is-label');
    }
  });
  document.addEventListener('pointerleave', () => cursor.classList.add('is-hidden'));
  document.addEventListener('pointerenter', () => cursor.classList.remove('is-hidden'));

  $$('.magnetic').forEach((el) => {
    const xTo = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'elastic.out(1, .4)' });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'elastic.out(1, .4)' });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      xTo((e.clientX - r.left - r.width / 2) * 0.28);
      yTo((e.clientY - r.top - r.height / 2) * 0.38);
    });
    el.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
  });
}

/* ---------------------------------------------------------
   Nav: hide on scroll, theme per section, active link, menu
   --------------------------------------------------------- */
const nav = $('#nav');
let lastY = 0;
function onScrollNav(y) {
  const down = y > lastY && y > 200;
  if (!document.body.classList.contains('menu-open')) nav.classList.toggle('is-hidden', down);
  lastY = y;
  const max = document.documentElement.scrollHeight - innerHeight;
  gsap.set('#scrollProgress', { scaleX: max > 0 ? y / max : 0 });
}
if (lenis) lenis.on('scroll', ({ scroll }) => onScrollNav(scroll));
else addEventListener('scroll', () => onScrollNav(scrollY), { passive: true });

function setNavTheme(theme) {
  nav.classList.toggle('on-light', theme === 'light');
  nav.classList.toggle('on-accent', theme === 'accent');
  nav.classList.toggle('on-split', theme === 'split' && !isMobile());
  if (theme === 'split' && isMobile()) nav.classList.add('on-accent');
  cursor.classList.toggle('on-light', theme === 'light' || theme === 'accent');
}
function initThemes() {
  $$('[data-theme]').forEach((sec) => {
    ScrollTrigger.create({
      trigger: sec, start: () => `top ${nav.offsetHeight / 2}`, end: () => `bottom ${nav.offsetHeight / 2}`,
      onToggle: (self) => self.isActive && setNavTheme(sec.dataset.theme),
    });
  });
  // contact: the left half is accent, nav sits over both — keep it ink
  const links = $$('.nav__pill a');
  links.forEach((a) => {
    const sec = $(a.getAttribute('href'));
    if (!sec) return;
    ScrollTrigger.create({
      trigger: sec, start: 'top 50%', end: 'bottom 50%',
      onToggle: (self) => { if (self.isActive) links.forEach((l) => l.classList.toggle('is-active', l === a)); },
    });
  });
}

const menuBtn = $('#menuBtn');
function toggleMenu(force) {
  const open = force ?? !document.body.classList.contains('menu-open');
  document.body.classList.toggle('menu-open', open);
  menuBtn.setAttribute('aria-expanded', String(open));
  $('#menu').setAttribute('aria-hidden', String(!open));
  if (open) {
    nav.classList.remove('is-hidden');
    lenis?.stop();
    gsap.fromTo('.menu__links a', { yPercent: 100, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.9, stagger: 0.05, ease: 'expo.out', delay: 0.25 });
  } else {
    lenis?.start();
  }
}
menuBtn.addEventListener('click', () => toggleMenu());
addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('menu-open')) toggleMenu(false); });

/* ---------------------------------------------------------
   HERO
   --------------------------------------------------------- */
const hero = {
  pin: $('#heroPin'), media: $('#heroMedia'), img: $('#heroMedia img'), shade: $('.hero__shade'),
  slot: $('#heroSlot'), rect: { left: 0, top: 0, width: 0, height: 0 },
  intro: { s: 0 }, state: { p: 0 },
};
function measureSlot() {
  const p = hero.pin.getBoundingClientRect();
  const s = hero.slot.getBoundingClientRect();
  hero.rect = { left: s.left - p.left, top: s.top - p.top, width: s.width, height: s.height };
}
function renderClip() {
  const { rect: r, intro, state } = hero;
  const W = hero.pin.clientWidth, H = hero.pin.clientHeight;
  const e = state.p, k = 1 - e;
  const w = r.width * intro.s;
  const cx = r.left + r.width / 2;
  const l0 = cx - w / 2;
  const t = r.top * k, l = l0 * k, rt = (W - (l0 + w)) * k, b = (H - (r.top + r.height)) * k;
  const rad = Math.min(r.height / 2, w / 2) * k + 0.0001;
  hero.media.style.clipPath = `inset(${t}px ${rt}px ${b}px ${l}px round ${rad}px)`;
}

function initHero() {
  $$('.hero__word[data-split]').forEach(splitChars);
  measureSlot();
  renderClip();
  addEventListener('resize', () => { measureSlot(); renderClip(); });

  if (REDUCED) { hero.intro.s = 1; renderClip(); return; }

  const after = $('.hero__after');
  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: '#home', start: 'top top', end: () => `+=${innerHeight * 1.7}`, pin: hero.pin, scrub: 0.8, anticipatePin: 1, refreshPriority: 3,
      invalidateOnRefresh: true,
      onUpdate: (self) => after.classList.toggle('is-on', self.progress > 0.8),
    },
  });
  tl.to(hero.state, { p: 1, duration: 1, ease: 'power2.inOut', onUpdate: renderClip }, 0)
    .to('[data-hero-line="1"] .hero__word', { yPercent: -120, opacity: 0, duration: 0.45, stagger: 0.05, ease: 'power2.in' }, 0)
    .to('.hero__word--l', { x: () => -innerWidth * 0.7, duration: 0.8, ease: 'power2.in' }, 0)
    .to('.hero__word--r', { x: () => innerWidth * 0.7, duration: 0.8, ease: 'power2.in' }, 0)
    .to(['.hero__top', '.hero__bottom'], { opacity: 0, y: 24, duration: 0.3 }, 0)
    .fromTo(hero.img, { scale: 1.12 }, { scale: 1, duration: 1, ease: 'none', immediateRender: false }, 0)
    .to(hero.shade, { opacity: 1, duration: 0.4 }, 0.55)
    .fromTo('.hero__after > *', { opacity: 0, y: 40 }, { opacity: 1, y: 0, stagger: 0.07, duration: 0.3, ease: 'power2.out' }, 0.85)
    .to({}, { duration: 0.35 });
}

function heroIntro() {
  if (REDUCED) return;
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
  tl.from('.hero__word .ch', { yPercent: 115, duration: 1.4, stagger: 0.035 }, 0)
    .to(hero.intro, { s: 1, duration: 1.6, ease: 'expo.inOut', onUpdate: renderClip }, 0.25)
    .fromTo(hero.img, { scale: 1.35 }, { scale: 1.12, duration: 2.2 }, 0.25)
    .from('.hero__top > *', { y: 20, opacity: 0, duration: 1, stagger: 0.1 }, 0.5)
    .from('.hero__bottom > *', { y: 30, opacity: 0, duration: 1, stagger: 0.1 }, 0.7)
    .from('.nav > *', { y: -30, opacity: 0, duration: 1, stagger: 0.08 }, 0.6);
  return tl;
}

/* ---------------------------------------------------------
   LOADER
   --------------------------------------------------------- */
function preload(srcs) {
  return Promise.all(srcs.map((src) => new Promise((res) => {
    const i = new Image(); i.onload = i.onerror = res; i.src = src;
  })));
}
async function runLoader() {
  const loader = $('#loader');
  const done = () => { document.body.classList.remove('is-loading'); lenis?.start(); };
  if (REDUCED) { loader.remove(); done(); return; }

  const count = $('#loaderCount');
  const state = { v: 0 };
  const paths = $$('.loader__draw path');
  gsap.to(paths, { strokeDashoffset: 0, duration: 1.6, stagger: 0.06, ease: 'power2.inOut' });
  gsap.from(['.loader__meta', '.loader__foot'], { opacity: 0, y: 12, duration: 0.8, stagger: 0.1 });

  const imgs = preload(['/img/hero-dusk.jpg', '/img/house-garden.jpg', '/img/int-living.jpg']);
  const fonts = document.fonts?.ready ?? Promise.resolve();
  const progressTo = (v, d) => gsap.to(state, {
    v, duration: d, ease: 'power1.inOut',
    onUpdate: () => { count.textContent = String(Math.round(state.v)).padStart(3, '0'); gsap.set('#loaderBar', { scaleX: state.v / 100 }); },
  });
  await progressTo(72, 1.6);
  await Promise.race([Promise.all([imgs, fonts]), new Promise((r) => setTimeout(r, 4000))]);
  await progressTo(100, 0.6);

  measureSlot(); renderClip();
  const out = gsap.timeline();
  out.to('.loader__panels i', { scaleY: 1, duration: 0.7, stagger: 0.06, ease: 'expo.inOut' })
    .set(['.loader__grid', '.loader__draw', '.loader__meta', '.loader__foot', '.loader__bar'], { opacity: 0 })
    .set(loader, { background: 'transparent' })
    .set('.loader__panels i', { transformOrigin: 'top' })
    .add(() => { done(); heroIntro(); })
    .to('.loader__panels i', { scaleY: 0, duration: 0.8, stagger: 0.06, ease: 'expo.inOut' })
    .add(() => loader.remove());
}

/* ---------------------------------------------------------
   Generic reveals
   --------------------------------------------------------- */
function initReveals() {
  // headings with line breaks
  $$('[data-lines]').forEach((el) => {
    const lines = splitLines(el);
    if (REDUCED) return;
    gsap.from(lines, { yPercent: 108, duration: 1.2, stagger: 0.09, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 85%' } });
  });
  // plain display headings
  $$('.display:not([data-lines])').forEach((el) => {
    if (REDUCED || el.closest('.hero, .build, .sent, .prop-empty, .pcard')) return;
    gsap.from(el, { y: 60, opacity: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%' } });
  });
  // manifesto word scrub
  $$('[data-words]').forEach((el) => {
    const words = splitWords(el);
    if (REDUCED) { words.forEach((w) => (w.style.opacity = 1)); return; }
    gsap.to(words, { opacity: 1, stagger: 0.1, ease: 'none', scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 45%', scrub: true } });
  });
  // image parallax
  $$('[data-parallax]').forEach((fig) => {
    const img = $('img', fig);
    const amt = Number(fig.dataset.parallax) || 8;
    if (REDUCED) return;
    gsap.fromTo(img, { yPercent: -amt }, { yPercent: amt, ease: 'none', scrollTrigger: { trigger: fig, start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.fromTo(fig, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.4, ease: 'expo.inOut', scrollTrigger: { trigger: fig, start: 'top 85%' } });
  });
  // counters
  $$('[data-count]').forEach((el) => {
    const to = Number(el.dataset.count), dec = Number(el.dataset.decimals || 0);
    const o = { v: 0 };
    const fmt = () => (el.textContent = dec ? o.v.toFixed(dec) : Math.round(o.v).toLocaleString('en-US'));
    if (REDUCED) { o.v = to; fmt(); return; }
    ScrollTrigger.create({ trigger: el, start: 'top 90%', once: true, onEnter: () => gsap.to(o, { v: to, duration: 2.2, ease: 'power3.out', onUpdate: fmt }) });
  });
  // about big letter drift
  if (!REDUCED) {
    gsap.fromTo('.about__letter', { yPercent: -10, rotate: -6 }, { yPercent: 18, rotate: 4, ease: 'none', scrollTrigger: { trigger: '.about', start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.from('.about__stats .stat, .about__text > *', { y: 50, opacity: 0, duration: 1, stagger: 0.1, ease: 'expo.out', scrollTrigger: { trigger: '.about__grid', start: 'top 70%' } });
    gsap.from('.band__item', { y: 60, opacity: 0, duration: 1, stagger: 0.1, ease: 'expo.out', scrollTrigger: { trigger: '.band', start: 'top 80%' } });
    gsap.from('.svc', { y: 60, opacity: 0, duration: 1, stagger: 0.07, ease: 'expo.out', scrollTrigger: { trigger: '.svc-list', start: 'top 80%' } });
    // footer wordmark
    gsap.from('.footer__word span', { yPercent: 100, duration: 1.4, stagger: 0.06, ease: 'expo.out', scrollTrigger: { trigger: '.footer__word', start: 'top 95%' } });
  }
}

/* ---------------------------------------------------------
   Marquees (speed reacts to scroll velocity)
   --------------------------------------------------------- */
function initMarquees() {
  $$('.marquee').forEach((m) => {
    const dir = Number(m.dataset.speed) || 1;
    const base = m.firstElementChild;
    const unit = base.offsetWidth || 600;
    const copies = Math.ceil((innerWidth * 2.2) / unit) + 1;
    for (let i = 0; i < copies; i++) m.appendChild(base.cloneNode(true));
    if (REDUCED) return;
    const tween = gsap.fromTo(m, { x: dir > 0 ? 0 : -unit }, { x: dir > 0 ? -unit : 0, duration: unit / 90, ease: 'none', repeat: -1 });
    lenis?.on('scroll', ({ velocity }) => {
      gsap.to(tween, { timeScale: 1 + Math.min(Math.abs(velocity) / 8, 4), duration: 0.2, overwrite: true });
      gsap.to(tween, { timeScale: 1, duration: 1, delay: 0.2 });
    });
  });
  if (!REDUCED) {
    gsap.fromTo('.cross__band--a', { xPercent: -3 }, { xPercent: 3, ease: 'none', scrollTrigger: { trigger: '.cross', start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.fromTo('.cross__band--b', { xPercent: 3 }, { xPercent: -3, ease: 'none', scrollTrigger: { trigger: '.cross', start: 'top bottom', end: 'bottom top', scrub: true } });
  }
}

/* ---------------------------------------------------------
   BUILD (3D, scroll-driven)
   --------------------------------------------------------- */
function initBuild() {
  const pin = $('#buildPin');
  const stages = $$('#buildStages li');
  const pct = $('#buildPct'), bar = $('#buildBar'), hint = $('#buildHint');
  const specs = Object.fromEntries($$('[data-spec]').map((d) => [d.dataset.spec, d]));
  let scene = null, progress = 0;
  const STAGES = [0, 0.12, 0.22, 0.6, 0.86];

  import('./build3d.js').then((mod) => {
    scene = mod.createBuildScene($('#buildCanvas'), { mobile: isMobile() });
    scene.setProgress(progress);
    addEventListener('resize', () => scene.resize());
    new IntersectionObserver(([e]) => (e.isIntersecting ? scene.start() : scene.stop()), { rootMargin: '100px' }).observe(pin);
  }).catch((err) => {
    console.warn('3D scene unavailable:', err);
    pin.style.background = 'var(--ink-2)';
  });

  let lastStage = -1;
  const update = (p) => {
    progress = p;
    scene?.setProgress(p);
    const pc = Math.round(p * 100);
    pct.textContent = pc;
    gsap.set(bar, { scaleX: p });
    let st = 0;
    STAGES.forEach((s, i) => { if (p >= s) st = i; });
    if (st !== lastStage) {
      stages.forEach((li, i) => { li.classList.toggle('is-active', i === st); li.classList.toggle('is-done', i < st); });
      lastStage = st;
    }
    const structure = clamp((p - 0.22) / 0.4, 0, 1);
    const floorsDone = clamp(Math.floor((p - 0.22) / (0.38 / 7) - 0.25 + 0.0001), 0, 7);
    specs.floors.textContent = `${String(p < 0.22 ? 0 : floorsDone).padStart(2, '0')}/07`;
    specs.concrete.textContent = `${Math.round(4210 * clamp((p - 0.12) / 0.5, 0, 1)).toLocaleString('en-US')} m³`;
    specs.steel.textContent = `${Math.round(380 * structure)} t`;
    specs.crew.textContent = String(Math.round(146 * Math.sin(Math.PI * clamp(p * 1.05, 0, 1)) + (p > 0.95 ? 0 : 6)));
    hint.style.opacity = p > 0.97 ? 0 : 1;
  };
  update(0);

  if (REDUCED) { update(1); return; }
  ScrollTrigger.create({
    trigger: '#build', start: 'top top', end: () => `+=${innerHeight * 3.6}`, pin, scrub: true, anticipatePin: 1, refreshPriority: 2,
    onUpdate: (self) => update(self.progress),
  });
  gsap.from('.build__head > *, .build__stages li, .build__meter, .build__specs', {
    y: 40, opacity: 0, duration: 1, stagger: 0.06, ease: 'expo.out', scrollTrigger: { trigger: '#build', start: 'top 60%' },
  });
}

/* ---------------------------------------------------------
   SERVICES hover image
   --------------------------------------------------------- */
function initServices() {
  if (!FINE || REDUCED) return;
  const float = $('#svcFloat'), inner = $('.svc-float__inner', float), img = $('img', float);
  const xTo = gsap.quickTo(float, 'x', { duration: 0.6, ease: 'power3' });
  const yTo = gsap.quickTo(float, 'y', { duration: 0.6, ease: 'power3' });
  let lastX = 0;
  const rot = gsap.quickTo(inner, 'rotate', { duration: 0.6, ease: 'power3' });
  $$('.svc').forEach((row) => {
    new Image().src = row.dataset.img;
    row.addEventListener('pointerenter', () => {
      img.src = row.dataset.img;
      gsap.to(inner, { scale: 1, duration: 0.6, ease: 'expo.out' });
    });
    row.addEventListener('pointerleave', () => gsap.to(inner, { scale: 0, duration: 0.5, ease: 'expo.out' }));
  });
  $('#svcList').addEventListener('pointermove', (e) => {
    xTo(e.clientX + 40); yTo(e.clientY);
    rot(clamp((e.clientX - lastX) * 0.6, -14, 14));
    lastX = e.clientX;
  });
}

/* ---------------------------------------------------------
   PROJECTS — horizontal pinned scroll
   --------------------------------------------------------- */
async function initProjects() {
  const track = $('#projectsTrack');
  let items = [];
  try { items = (await api('/api/projects')).items; } catch { /* offline */ }
  track.innerHTML = items.map((p, i) => `
    <article class="pcard">
      <div class="pcard__img"><img src="${esc(p.image)}" alt="${esc(p.title)}" loading="lazy" /></div>
      <span class="pcard__no">${String(i + 1).padStart(2, '0')}</span>
      <span class="pcard__cat mono">${esc(p.category)}</span>
      <div class="pcard__info">
        <h3 class="pcard__title">${esc(p.title)}</h3>
        <p class="pcard__meta mono">${esc(p.location)} · ${p.year}</p>
        <div class="pcard__facts"><b>${esc(p.scale)}</b><span class="mono">${esc(p.value)}</span></div>
      </div>
    </article>`).join('') + `
    <article class="pcard pcard--end">
      <p class="mono">Your project</p>
      <h3 class="display">Next one<br/>is yours.</h3>
      <a href="#contact" class="btn"><span>Start a project</span><svg><use href="#i-arrow"/></svg></a>
    </article>`;
  $('#projTotal').textContent = String(items.length).padStart(2, '0');

  const cards = $$('.pcard:not(.pcard--end)', track);
  const dist = () => Math.max(0, track.scrollWidth - innerWidth);
  if (REDUCED) { track.parentElement.style.overflowX = 'auto'; return; }

  const tween = gsap.to(track, {
    x: () => -dist(), ease: 'none',
    scrollTrigger: {
      trigger: '#projects', start: 'top top', end: () => `+=${dist()}`, pin: '#projectsPin', scrub: 0.6, invalidateOnRefresh: true, anticipatePin: 1, refreshPriority: 1,
      onUpdate: (self) => {
        gsap.set('#projBar', { scaleX: self.progress });
        const idx = clamp(Math.round(self.progress * (cards.length - 1)) + 1, 1, cards.length);
        $('#projIdx').textContent = String(idx).padStart(2, '0');
      },
    },
  });
  cards.forEach((card) => {
    gsap.fromTo($('img', card), { xPercent: -8 }, {
      xPercent: 0, ease: 'none',
      scrollTrigger: { trigger: card, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true },
    });
  });
  gsap.from(cards.slice(0, 3), { y: 80, opacity: 0, duration: 1.2, stagger: 0.1, ease: 'expo.out', scrollTrigger: { trigger: '#projects', start: 'top 60%' } });
}

/* ---------------------------------------------------------
   COMPARE slider
   --------------------------------------------------------- */
function initCompare() {
  const cmp = $('#cmp');
  let dragging = false;
  const set = (pct) => cmp.style.setProperty('--pos', `${clamp(pct, 0, 100)}%`);
  const fromEvent = (e) => { const r = cmp.getBoundingClientRect(); set(((e.clientX - r.left) / r.width) * 100); };
  cmp.addEventListener('pointerdown', (e) => { dragging = true; cmp.classList.add('is-drag'); cmp.setPointerCapture(e.pointerId); fromEvent(e); gsap.killTweensOf(posState); });
  cmp.addEventListener('pointermove', (e) => dragging && fromEvent(e));
  const end = () => { dragging = false; cmp.classList.remove('is-drag'); };
  cmp.addEventListener('pointerup', end);
  cmp.addEventListener('pointercancel', end);
  cmp.tabIndex = 0;
  cmp.setAttribute('role', 'slider');
  cmp.setAttribute('aria-label', 'Blueprint versus as-built comparison');
  cmp.addEventListener('keydown', (e) => {
    const cur = parseFloat(cmp.style.getPropertyValue('--pos')) || 50;
    if (e.key === 'ArrowLeft') { set(cur - 5); e.preventDefault(); }
    if (e.key === 'ArrowRight') { set(cur + 5); e.preventDefault(); }
  });
  const posState = { v: 50 };
  if (!REDUCED) {
    ScrollTrigger.create({
      trigger: cmp, start: 'top 70%', once: true,
      onEnter: () => gsap.timeline()
        .fromTo(posState, { v: 100 }, { v: 22, duration: 1.4, ease: 'expo.inOut', onUpdate: () => set(posState.v) })
        .to(posState, { v: 58, duration: 1.2, ease: 'expo.inOut', onUpdate: () => set(posState.v) }),
    });
    gsap.from(cmp, { clipPath: 'inset(12% 8% 12% 8% round 28px)', duration: 1.6, ease: 'expo.inOut', scrollTrigger: { trigger: cmp, start: 'top 85%' } });
  }
}

/* ---------------------------------------------------------
   PROPERTIES
   --------------------------------------------------------- */
const TYPE_LABEL = { villa: 'Villa', apartment: 'Apartment', penthouse: 'Penthouse', townhouse: 'Townhouse', commercial: 'Commercial' };
const STATUS_LABEL = { sale: 'For sale', rent: 'For rent', offplan: 'Off-plan' };
const filter = { type: '', status: '', q: '', sort: '', favOnly: false };
let favs = new Set(store.get('strata:favs', []));
let lastItems = [];
const priceLabel = (p) => (p.status === 'rent' ? `${money(p.price, { compact: true })}/mo` : money(p.price, { compact: true }));

function propCard(p, i) {
  const wide = !filter.favOnly && !filter.type && !filter.status && !filter.q && (i === 0 || i === 6);
  const chips = [
    p.tag ? `<span class="chip-l ${/hot/i.test(p.tag) ? 'chip-l--hot' : ''}">${esc(p.tag)}</span>` : '',
    `<span class="chip-l">${priceLabel(p)}</span>`,
    `<span class="chip-l">${esc(p.city.split(',')[0])}</span>`,
  ].join('');
  const specs = [
    p.beds ? `<span><svg><use href="#i-bed"/></svg>${p.beds} Beds</span>` : '',
    p.baths ? `<span><svg><use href="#i-bath"/></svg>${p.baths} Baths</span>` : '',
    `<span><svg><use href="#i-area"/></svg>${p.area.toLocaleString('en-US')} sq ft</span>`,
  ].join('');
  return `
  <article class="prop ${wide ? 'prop--wide' : ''}" tabindex="0" data-slug="${esc(p.slug)}" aria-label="${esc(p.title)}, ${priceLabel(p)}">
    <div class="prop__img"><img src="${esc(p.cover)}" alt="" loading="lazy" /></div>
    <div class="prop__chips">${chips}</div>
    <button class="prop__fav ${favs.has(p.slug) ? 'is-on' : ''}" data-fav="${esc(p.slug)}" aria-pressed="${favs.has(p.slug)}" aria-label="Save ${esc(p.title)}"><svg><use href="#i-heart"/></svg></button>
    <div class="prop__body">
      <h3 class="prop__title">${esc(p.title)}</h3>
      <p class="prop__specs">${specs}</p>
      <span class="prop__go"><svg><use href="#i-arrow-ur"/></svg></span>
    </div>
  </article>`;
}

let fetchId = 0;
async function loadProperties() {
  const grid = $('#propGrid');
  const id = ++fetchId;
  const qs = new URLSearchParams(Object.entries({ type: filter.type, status: filter.status, q: filter.q, sort: filter.sort }).filter(([, v]) => v));
  if (!lastItems.length) grid.innerHTML = '<div class="skeleton"></div>'.repeat(3);
  let items = [];
  try { items = (await api(`/api/properties?${qs}`)).items; } catch { toast('Could not load listings. Is the server running?'); }
  if (id !== fetchId) return;
  lastItems = items;
  if (filter.favOnly) items = items.filter((p) => favs.has(p.slug));
  $('#propCount').textContent = String(items.length).padStart(2, '0');
  $('#propEmpty').hidden = items.length > 0;
  grid.innerHTML = items.map(propCard).join('');
  if (!REDUCED) gsap.from($$('.prop', grid), { y: 60, opacity: 0, duration: 0.9, stagger: 0.06, ease: 'expo.out' });
  ScrollTrigger.refresh();
}

function setFilter(patch) {
  Object.assign(filter, patch);
  $$('#typeTabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.type === filter.type)));
  $$('#statusSeg button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.status === filter.status)));
  loadProperties();
}

function updateFavUI() {
  $('#favCount').textContent = favs.size;
  store.set('strata:favs', [...favs]);
}

function initProperties() {
  updateFavUI();
  $('#typeTabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setFilter({ type: b.dataset.type }); });
  $('#statusSeg').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setFilter({ status: b.dataset.status }); });
  $('#propSort').addEventListener('change', (e) => setFilter({ sort: e.target.value }));
  let t;
  $('#propSearch').addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(() => setFilter({ q: e.target.value.trim() }), 260); });
  $('#favToggle').addEventListener('click', (e) => {
    filter.favOnly = !filter.favOnly;
    e.currentTarget.setAttribute('aria-pressed', String(filter.favOnly));
    loadProperties();
  });
  $('#propGrid').addEventListener('click', (e) => {
    const fav = e.target.closest('[data-fav]');
    if (fav) {
      e.stopPropagation();
      const s = fav.dataset.fav;
      favs.has(s) ? favs.delete(s) : favs.add(s);
      fav.classList.toggle('is-on', favs.has(s));
      fav.setAttribute('aria-pressed', String(favs.has(s)));
      if (favs.has(s)) { gsap.fromTo(fav, { scale: 0.6 }, { scale: 1, duration: 0.6, ease: 'elastic.out(1, .4)' }); toast('Saved to your shortlist'); }
      updateFavUI();
      if (filter.favOnly) loadProperties();
      return;
    }
    const card = e.target.closest('.prop');
    if (card) { pushedHash = true; location.hash = `#property/${card.dataset.slug}`; }
  });
  $('#propGrid').addEventListener('keydown', (e) => {
    const card = e.target.closest('.prop');
    if (card && e.target === card && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pushedHash = true; location.hash = `#property/${card.dataset.slug}`; }
  });
  loadProperties();
}

/* ---------------------------------------------------------
   PROPERTY DRAWER
   --------------------------------------------------------- */
const drawer = $('#drawer');
let lastFocus = null;
let pushedHash = false;
function requestClose() {
  if (pushedHash) { pushedHash = false; history.back(); }
  else { history.replaceState(null, '', location.pathname + location.search); closeDrawer(); }
}

function mortgageHTML(p) {
  if (p.status === 'rent') return '';
  return `
  <div class="mort" id="mort" data-price="${p.price}">
    <h4>Estimated monthly <b id="mortOut">$0</b></h4>
    <label><span>Deposit <output id="mortDepO">20%</output></span>
      <div class="range-wrap"><div class="range-track"><i></i></div><input class="range" type="range" id="mortDep" min="5" max="60" value="20" /></div></label>
    <label><span>Interest rate <output id="mortRateO">6.2%</output></span>
      <div class="range-wrap"><div class="range-track"><i></i></div><input class="range" type="range" id="mortRate" min="2" max="10" step="0.1" value="6.2" /></div></label>
    <label><span>Term <output id="mortYrsO">30 yrs</output></span>
      <div class="range-wrap"><div class="range-track"><i></i></div><input class="range" type="range" id="mortYrs" min="10" max="35" step="5" value="30" /></div></label>
  </div>`;
}

function setRangeFill(input) {
  const pct = ((input.value - input.min) / (input.max - input.min)) * 100;
  input.closest('.range-wrap')?.style.setProperty('--fill', `${pct}%`);
}

function calcMortgage() {
  const m = $('#mort');
  if (!m) return;
  const price = Number(m.dataset.price);
  const dep = Number($('#mortDep').value), rate = Number($('#mortRate').value), yrs = Number($('#mortYrs').value);
  const P = price * (1 - dep / 100), r = rate / 100 / 12, n = yrs * 12;
  const pay = r ? (P * r) / (1 - Math.pow(1 + r, -n)) : P / n;
  $('#mortOut').textContent = money(pay);
  $('#mortDepO').textContent = `${dep}%`; $('#mortRateO').textContent = `${rate.toFixed(1)}%`; $('#mortYrsO').textContent = `${yrs} yrs`;
  $$('#mort .range').forEach(setRangeFill);
}

async function openProperty(slug) {
  let p;
  try { p = (await api(`/api/properties/${encodeURIComponent(slug)}`)).item; } catch { toast('That listing is no longer available.'); history.replaceState(null, '', location.pathname); return; }
  const gallery = p.gallery?.length ? p.gallery : [p.cover];
  const today = new Date(); today.setDate(today.getDate() + 1);
  const minDate = today.toISOString().slice(0, 10);
  $('#drawerBody').innerHTML = `
    <div class="dg">
      <div class="dg__main"><img id="dgMain" src="${esc(gallery[0])}" alt="${esc(p.title)}" /></div>
      <div class="dg__thumbs">${gallery.slice(0, 4).map((g, i) => `<button data-src="${esc(g)}" aria-current="${i === 0}" aria-label="Photo ${i + 1}"><img src="${esc(g)}" alt="" /></button>`).join('')}</div>
    </div>
    <div class="dd">
      <div>
        <div class="dd__chips">
          ${p.tag ? `<span class="chip-l ${/hot/i.test(p.tag) ? 'chip-l--hot' : ''}">${esc(p.tag)}</span>` : ''}
          <span class="chip-l">${STATUS_LABEL[p.status]}</span><span class="chip-l">${TYPE_LABEL[p.type]}</span>
          ${p.year ? `<span class="chip-l">${p.year > new Date().getFullYear() ? 'Completes ' : 'Built '}${p.year}</span>` : ''}
        </div>
        <h2 class="dd__title" id="drawerTitle">${esc(p.title)}</h2>
        <p class="dd__loc"><svg><use href="#i-pin"/></svg>${esc(p.location)}, ${esc(p.city)}</p>
        <div class="dd__specs">
          <div><p class="mono">Bedrooms</p><b>${p.beds || '—'}</b></div>
          <div><p class="mono">Bathrooms</p><b>${p.baths || '—'}</b></div>
          <div><p class="mono">Area</p><b>${p.area.toLocaleString('en-US')} ft²</b></div>
          <div><p class="mono">Per ft²</p><b>${money(p.price / p.area)}</b></div>
        </div>
        <p class="dd__desc">${esc(p.description || p.summary)}</p>
        <ul class="dd__amen">${(p.amenities || []).map((a) => `<li><svg><use href="#i-check"/></svg>${esc(a)}</li>`).join('')}</ul>
      </div>
      <aside class="dd__side">
        <div class="dd__price">
          <p class="mono">${STATUS_LABEL[p.status]}</p>
          <p>${p.status === 'rent' ? money(p.price) : money(p.price, { compact: true })}</p>
          <small>${p.status === 'rent' ? 'per month, plus utilities' : p.status === 'offplan' ? '10% deposit secures your unit' : 'Freehold · ready to move in'}</small>
        </div>
        ${mortgageHTML(p)}
        <form class="book" id="bookForm" novalidate>
          <h4>Book a private viewing</h4>
          <input type="hidden" name="property_id" value="${p.id}" />
          <div class="book__row">
            <label class="input"><input name="name" placeholder=" " autocomplete="name" required /><span>Name</span></label>
            <label class="input"><input name="phone" type="tel" placeholder=" " autocomplete="tel" /><span>Phone</span></label>
          </div>
          <label class="input"><input name="email" type="email" placeholder=" " autocomplete="email" required /><span>Email</span></label>
          <label class="input"><input name="date" type="date" min="${minDate}" value="${minDate}" placeholder=" " required /><span>Date</span></label>
          <div class="slots">${['10:00', '12:00', '15:00', '17:30'].map((t, i) => `<label><input type="radio" name="time" value="${t}" ${i === 1 ? 'checked' : ''}/><span>${t}</span></label>`).join('')}</div>
          <button class="btn btn--accent btn--block" type="submit"><span>Request viewing</span><svg><use href="#i-arrow"/></svg></button>
          <p class="form-msg" role="status"></p>
        </form>
      </aside>
    </div>`;

  $('.dg__thumbs').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    $$('.dg__thumbs button').forEach((x) => x.setAttribute('aria-current', String(x === b)));
    const main = $('#dgMain');
    gsap.fromTo(main, { opacity: 0.2, scale: 1.06 }, { opacity: 1, scale: 1, duration: 0.8, ease: 'expo.out' });
    main.src = b.dataset.src;
  });
  $$('#mort .range').forEach((r) => r.addEventListener('input', calcMortgage));
  calcMortgage();
  bindForm($('#bookForm'), '/api/viewings', (form) => {
    const msg = $('.form-msg', form);
    msg.className = 'form-msg is-ok';
    msg.textContent = 'Request sent. We will confirm by email within a few hours.';
    form.reset();
    toast('Viewing requested ✓');
  });

  lastFocus = document.activeElement;
  drawer.classList.add('is-open');
  drawer.setAttribute('aria-hidden', 'false');
  $('.drawer__panel').scrollTop = 0;
  lenis?.stop();
  document.body.style.overflow = 'hidden';
  setTimeout(() => $('.drawer__close').focus(), 50);
  if (!REDUCED) gsap.from('.dd > *', { y: 40, opacity: 0, duration: 1, stagger: 0.1, ease: 'expo.out', delay: 0.35 });
}

function closeDrawer() {
  drawer.classList.remove('is-open');
  drawer.setAttribute('aria-hidden', 'true');
  lenis?.start();
  document.body.style.overflow = '';
  lastFocus?.focus?.({ preventScroll: true });
}

drawer.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) requestClose(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && drawer.classList.contains('is-open')) requestClose(); });
function route() {
  const m = location.hash.match(/^#property\/([\w-]+)/);
  if (m) openProperty(m[1]);
  else if (drawer.classList.contains('is-open')) { pushedHash = false; closeDrawer(); }
}
addEventListener('hashchange', route);

/* ---------------------------------------------------------
   Forms
   --------------------------------------------------------- */
function showErrors(form, errors = {}) {
  $$('.err', form).forEach((e) => e.remove());
  $$('.has-error', form).forEach((e) => e.classList.remove('has-error'));
  for (const [name, text] of Object.entries(errors)) {
    const input = form.elements[name];
    const wrap = input?.closest?.('.input');
    if (wrap) {
      wrap.classList.add('has-error');
      wrap.insertAdjacentHTML('beforeend', `<span class="err">${esc(text)}</span>`);
    }
  }
  const first = Object.keys(errors).map((n) => form.elements[n]).find((x) => x?.focus);
  first?.focus();
}

function bindForm(form, endpoint, onSuccess, extra = () => ({})) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $('button[type="submit"]', form);
    const msg = $('.form-msg', form);
    const data = { ...Object.fromEntries(new FormData(form)), ...extra() };
    // client-side checks mirror the server
    const errs = {};
    if ('name' in data && String(data.name).trim().length < 2) errs.name = 'Please tell us your name.';
    if ('email' in data && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(data.email).trim())) errs.email = 'That email doesn’t look right.';
    if ('message' in data && String(data.message).trim().length < 5) errs.message = 'A few words about the project, please.';
    showErrors(form, errs);
    if (Object.keys(errs).length) return;
    btn.disabled = true;
    msg.className = 'form-msg'; msg.textContent = 'Sending…';
    try {
      await api(endpoint, { method: 'POST', body: data });
      msg.textContent = '';
      onSuccess(form, data);
    } catch (err) {
      const errors = err.data?.errors || {};
      showErrors(form, errors);
      msg.className = 'form-msg is-error';
      msg.textContent = errors._ || (Object.keys(errors).length ? 'Please check the highlighted fields.' : 'Could not send. Please try again.');
    } finally {
      btn.disabled = false;
    }
  });
}

function initForms() {
  const contact = $('#contactForm');
  bindForm(contact, '/api/inquiries', (form, data) => {
    $('[data-sent-name]', form).textContent = String(data.name).split(' ')[0];
    form.classList.add('is-sent');
    form.reset();
  });
  $('[data-sent-reset]', contact).addEventListener('click', () => contact.classList.remove('is-sent'));

  const news = $('#newsForm');
  news.addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = $('.footer__news .form-msg');
    try {
      await api('/api/subscribe', { method: 'POST', body: { email: news.email.value } });
      msg.textContent = 'You’re on the list. First notes arrive next month.';
      news.reset();
    } catch (err) { msg.textContent = err.data?.errors?.email || 'Could not subscribe right now.'; }
  });
}

/* ---------------------------------------------------------
   ESTIMATOR
   --------------------------------------------------------- */
const BREAK = [
  { k: 'Structure', c: '#FF5A1F', w: 0.36 },
  { k: 'Envelope', c: '#ECE9E2', w: 0.18 },
  { k: 'MEP', c: '#8E8B83', w: 0.22 },
  { k: 'Finishes', c: '#4A4944', w: 0.17 },
  { k: 'Prelims', c: '#2A2A26', w: 0.07 },
];
function initEstimator() {
  const typeWrap = $('#estType'), area = $('#estArea'), floorsEl = $('#estFloors'), finishWrap = $('#estFinish'), fast = $('#estFast');
  const out = { low: $('#estLow'), high: $('#estHigh'), psf: $('#estPsf'), dur: $('#estDur'), crew: $('#estCrew'), area: $('#estAreaOut') };
  const shown = { low: 0, high: 0, psf: 0, dur: 0, crew: 0 };
  let floors = 2;
  let current = {};

  const bar = $('.breakdown__bar'), legend = $('.breakdown__legend');
  bar.innerHTML = BREAK.map((b) => `<i style="background:${b.c};flex-grow:${b.w * 100}"></i>`).join('');
  legend.innerHTML = BREAK.map((b) => `<li><i style="background:${b.c}"></i>${b.k} <b>${Math.round(b.w * 100)}%</b></li>`).join('');

  // slider is logarithmic-feeling: map 0..1000 → 500..250000
  const toArea = (v) => Math.round((500 * Math.pow(500, v / 1000)) / 100) * 100;
  const fromArea = (a) => Math.round((Math.log(a / 500) / Math.log(500)) * 1000);
  area.min = 0; area.max = 1000; area.step = 1; area.value = fromArea(4500);

  function compute() {
    const typeBtn = $('.chip.is-on', typeWrap);
    const finBtn = $('[aria-pressed="true"]', finishWrap);
    const sq = toArea(Number(area.value));
    const rate = Number(typeBtn.dataset.rate) * Number(finBtn.dataset.m) * (1 + Math.max(0, floors - 3) * 0.012) * (fast.checked ? 1.12 : 1);
    const mid = sq * rate;
    const months = (6 + Math.sqrt(sq) / 16 + floors * 0.55) * (fast.checked ? 0.8 : 1);
    current = {
      project_type: typeBtn.dataset.v, area: sq, floors, finish: finBtn.dataset.v, timeline: fast.checked ? 'fast-track' : 'standard',
      estimate_low: Math.round(mid * 0.9), estimate_high: Math.round(mid * 1.12),
    };
    out.area.textContent = `${sq.toLocaleString('en-US')} sq ft`;
    setRangeFill(area);
    const target = { low: mid * 0.9, high: mid * 1.12, psf: rate, dur: months, crew: Math.round(8 + Math.sqrt(sq) * 0.55 * (fast.checked ? 1.3 : 1)) };
    gsap.to(shown, {
      ...target, duration: 0.9, ease: 'expo.out', overwrite: true,
      onUpdate: () => {
        out.low.textContent = money(shown.low, { compact: true });
        out.high.textContent = money(shown.high, { compact: true });
        out.psf.textContent = money(shown.psf);
        out.dur.textContent = `${Math.round(shown.dur)} mo`;
        out.crew.textContent = Math.round(shown.crew);
      },
    });
    // breakdown shifts slightly with finish level
    const fm = Number(finBtn.dataset.m);
    const ws = [0.36 / fm ** 0.3, 0.18, 0.22, 0.17 * fm, 0.07];
    const sum = ws.reduce((a, b) => a + b, 0);
    $$('i', bar).forEach((i, k) => (i.style.flexGrow = (ws[k] / sum) * 100));
    $$('b', legend).forEach((b, k) => (b.textContent = `${Math.round((ws[k] / sum) * 100)}%`));
  }

  typeWrap.addEventListener('click', (e) => {
    const b = e.target.closest('.chip'); if (!b) return;
    $$('.chip', typeWrap).forEach((c) => c.classList.toggle('is-on', c === b)); compute();
  });
  finishWrap.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    $$('button', finishWrap).forEach((c) => c.setAttribute('aria-pressed', String(c === b))); compute();
  });
  floorsEl.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    floors = clamp(floors + Number(b.dataset.d), 1, 60);
    $('output', floorsEl).textContent = floors;
    compute();
  });
  area.addEventListener('input', compute);
  fast.addEventListener('change', compute);
  compute();

  bindForm($('#quoteForm'), '/api/quotes', (form) => {
    const msg = $('.form-msg', form);
    msg.className = 'form-msg';
    msg.textContent = `Thanks! Your ${current.project_type} estimate is saved. A detailed quote is on its way.`;
    form.reset();
    toast('Quote request received ✓');
  }, () => current);
}

/* ---------------------------------------------------------
   TESTIMONIALS
   --------------------------------------------------------- */
const VOICES = [
  { q: 'STRATA handed over Meridian Tower three weeks early and under budget. On a 54-storey job, that almost never happens.', n: 'James Thornton', r: 'Project Director, Skyline Group', img: '/img/p1.jpg' },
  { q: 'They built our home as if it were their own. The site was cleaner than our kitchen, and the keys arrived on the day they promised.', n: 'Sarah Mitchell', r: 'Homeowner, Obsidian House', img: '/img/p2.jpg' },
  { q: 'We have bought four buildings off-plan from STRATA. Their completion record is the reason our fund keeps coming back.', n: 'Daniel Okafor', r: 'Partner, Northgate Capital', img: '/img/p3.jpg' },
  { q: 'The best safety culture I have audited in twenty years. Not one lost-time incident across 1.1 million hours on site.', n: 'Elena Varga', r: 'Lead Auditor, ISO 45001', img: '/img/p4.jpg' },
  { q: 'From the first survey to the keys we had one team and one number to call. That made a complex campus feel simple.', n: 'Marcus Hale', r: 'VP Facilities, Northpoint', img: '/img/p5.jpg' },
];
function initVoices() {
  const nav = $('#voicesNav'), quote = $('#voicesQuote'), who = $('#voicesWho');
  nav.innerHTML = VOICES.map((v, i) => `<button aria-label="Quote from ${esc(v.n)}" aria-current="${i === 0}"><img src="${v.img}" alt="" loading="lazy" /></button>`).join('');
  let idx = 0, timer;
  const show = (i, animate = true) => {
    idx = (i + VOICES.length) % VOICES.length;
    const v = VOICES[idx];
    $$('button', nav).forEach((b, k) => b.setAttribute('aria-current', String(k === idx)));
    quote.textContent = v.q;
    const words = splitWords(quote);
    who.innerHTML = `<div><b>${esc(v.n)}</b><span>${esc(v.r)}</span></div>`;
    if (animate && !REDUCED) {
      gsap.from(words, { y: 24, opacity: 0, duration: 0.8, stagger: 0.018, ease: 'expo.out' });
      gsap.from(who, { opacity: 0, x: -20, duration: 0.8, ease: 'expo.out', delay: 0.2 });
    }
    timer?.kill();
    timer = gsap.fromTo('#voicesTimer', { scaleX: 0 }, { scaleX: 1, duration: 8, ease: 'none', onComplete: () => show(idx + 1) });
  };
  nav.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    show($$('button', nav).indexOf(b));
  });
  show(0, false);
  ScrollTrigger.create({ trigger: '#voices', start: 'top bottom', end: 'bottom top', onToggle: (s) => (s.isActive ? timer?.resume() : timer?.pause()) });
}

/* ---------------------------------------------------------
   Live stats
   --------------------------------------------------------- */
async function initStats() {
  try { const s = await api('/api/stats'); $('#heroSites').textContent = s.activeSites; } catch { /* static fallback */ }
}

/* ---------------------------------------------------------
   Boot
   --------------------------------------------------------- */
(async function boot() {
  initHero();
  initBuild();
  initReveals();
  (document.fonts?.ready ?? Promise.resolve()).then(initMarquees);
  initServices();
  initCompare();
  initProperties();
  initEstimator();
  initVoices();
  initForms();
  initStats();
  await initProjects();
  initThemes();
  ScrollTrigger.sort();
  ScrollTrigger.refresh();
  runLoader();
  route();
  // refresh once late-loading images settle layout
  addEventListener('load', () => ScrollTrigger.refresh());
})();
