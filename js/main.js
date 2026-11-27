/* VELTA — interactions & motion
   Lenis smooth scroll + GSAP ScrollTrigger. */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isTouch = window.matchMedia('(hover: none)').matches;
  gsap.registerPlugin(ScrollTrigger);
  const EASE = 'expo.out';

  /* ------------------------------------------------------------------
     Text splitting helpers
  ------------------------------------------------------------------ */
  const charsHTML = (txt) => [...txt].map((c, i) => `<span class="char" style="--i:${i}">${c === ' ' ? '&nbsp;' : c}</span>`).join('');

  $$('[data-roll]').forEach((el) => {
    const t = el.textContent.trim();
    el.innerHTML = `<span class="tr-line">${charsHTML(t)}</span><span class="tr-line" aria-hidden="true">${charsHTML(t)}</span>`;
  });

  // split into words, keeping <br>
  function splitWords(el) {
    const frag = document.createDocumentFragment();
    [...el.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        n.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
          const w = document.createElement('span'); w.className = 'w';
          const i = document.createElement('span'); i.textContent = part;
          w.appendChild(i); frag.appendChild(w);
        });
      } else frag.appendChild(n.cloneNode(true));
    });
    el.innerHTML = ''; el.appendChild(frag);
    return $$('.w > span', el);
  }
  $$('.split-words, .split-lines').forEach(splitWords);

  $$('.split-chars').forEach((el) => { el.innerHTML = charsHTML(el.textContent); });

  // what-we-do titles: words
  $$('.wwd-title').forEach((el) => {
    el.innerHTML = el.textContent.split(' ').map((w) => `<span class="w">${w}</span>`).join(' ');
  });
  // services titles: lines
  $$('.svc-title').forEach((el) => {
    el.innerHTML = el.innerHTML.split(/<br\s*\/?>/i).map((l) => `<span class="line"><span>${l.trim()}</span></span>`).join('');
  });

  /* ------------------------------------------------------------------
     Smooth scroll
  ------------------------------------------------------------------ */
  const lenis = new Lenis({ duration: 1.15, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true, wheelMultiplier: 1, touchMultiplier: 1.4 });
  lenis.stop();
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);

  $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    const id = a.getAttribute('href');
    if (id.length < 2) return;
    const target = $(id);
    if (!target) return;
    e.preventDefault();
    document.body.classList.remove('menu-open');
    closeDropdowns();
    lenis.start();
    lenis.scrollTo(target, { offset: id === '#top' ? 0 : -20, duration: 1.6 });
  }));

  /* ------------------------------------------------------------------
     Loader → hero intro
  ------------------------------------------------------------------ */
  const imgs = $$('img');
  let loaded = 0;
  const counter = { v: 0 };
  const num = $('.loader-num');
  const bar = $('.loader-bar span');
  const target = () => Math.round((loaded / imgs.length) * 100);
  imgs.forEach((im) => {
    if (im.complete) loaded++;
    else { im.addEventListener('load', () => loaded++, { once: true }); im.addEventListener('error', () => loaded++, { once: true }); }
  });

  const heroWords = $$('.hero-title .w > span');
  gsap.set(heroWords, { yPercent: 110 });
  gsap.set('.hero-card', { y: 40, opacity: 0 });
  gsap.set('.hero-scroll, .hero-meta', { opacity: 0 });
  gsap.set('.header-inner', { y: -30, opacity: 0 });

  const start = performance.now();
  function tickLoader() {
    const elapsed = performance.now() - start;
    const cap = Math.min(target(), Math.floor((elapsed / 1400) * 100)); // at least ~1.4s, follows real image load
    counter.v += (cap - counter.v) * 0.12;
    const v = Math.min(100, Math.round(counter.v + 0.4));
    num.textContent = v;
    bar.style.width = v + '%';
    if (v >= 100 || elapsed > 6000) finishLoader();
    else requestAnimationFrame(tickLoader);
  }
  requestAnimationFrame(tickLoader);

  let finished = false;
  function finishLoader() {
    if (finished) return; finished = true;
    num.textContent = 100; bar.style.width = '100%';
    const tl = gsap.timeline({ defaults: { ease: EASE } });
    tl.to('.loader-inner', { yPercent: -40, opacity: 0, duration: .8, ease: 'power3.in' })
      .to('.loader', { clipPath: 'inset(0 0 100% 0)', duration: 1.1, ease: 'expo.inOut' }, '-=.25')
      .fromTo('.hero-img', { scale: 1.35 }, { scale: 1.08, duration: 2.4 }, '<.1')
      .to('.hero-line', { scaleX: 1, duration: 1.4 }, '-=1.6')
      .to(heroWords, { yPercent: 0, duration: 1.3, stagger: .06 }, '-=1.5')
      .to('.hero-card', { y: 0, opacity: 1, duration: 1.2 }, '-=1.1')
      .to('.header-inner', { y: 0, opacity: 1, duration: 1.1 }, '-=1.2')
      .to('.hero-scroll, .hero-meta', { opacity: 1, duration: 1 }, '-=.8')
      .add(() => {
        document.body.classList.remove('is-loading');
        $('.loader').style.display = 'none';
        lenis.start();
        startHeroSlider();
        altitude();
        ScrollTrigger.refresh();
      }, '-=1.3');
  }

  /* ------------------------------------------------------------------
     Header: hide on scroll down, theme by section under it
  ------------------------------------------------------------------ */
  const header = $('.header');
  let lastY = 0;
  const darkSel = '.hero, .meet-band, .svc, .footer, .wwd-card, .mobile-menu';
  function headerUpdate(y) {
    header.classList.toggle('is-scrolled', y > 40);
    const open = !!$('.header-dropdown.is-open') || document.body.classList.contains('menu-open');
    if (y > lastY + 4 && y > 300 && !open) header.classList.add('is-hidden');
    else if (y < lastY - 4) header.classList.remove('is-hidden');
    lastY = y;
    const els = document.elementsFromPoint(window.innerWidth / 2, 50);
    const under = els.find((e) => !header.contains(e) && !e.classList.contains('cursor'));
    const dark = under && under.closest(darkSel);
    header.classList.toggle('is-light', !dark);
  }
  lenis.on('scroll', ({ scroll }) => headerUpdate(scroll));

  /* dropdowns */
  let ddTimer;
  function closeDropdowns() {
    $$('.header-dropdown.is-open').forEach((d) => d.classList.remove('is-open'));
    $$('.header-nav-item.is-open').forEach((d) => d.classList.remove('is-open'));
  }
  $$('.header-nav-item').forEach((item) => {
    item.addEventListener('mouseenter', () => {
      clearTimeout(ddTimer);
      closeDropdowns();
      const dd = $(`.header-dropdown[data-dropdown="${item.dataset.menu}"]`);
      if (dd) { dd.classList.add('is-open'); item.classList.add('is-open'); }
    });
  });
  header.addEventListener('mouseleave', () => { ddTimer = setTimeout(closeDropdowns, 180); });
  $$('.header-dropdown').forEach((d) => d.addEventListener('mouseenter', () => clearTimeout(ddTimer)));
  $('.header-actions').addEventListener('mouseenter', closeDropdowns);

  /* burger */
  $('.header-burger').addEventListener('click', () => {
    const open = document.body.classList.toggle('menu-open');
    $('.header-burger').setAttribute('aria-expanded', open);
    open ? lenis.stop() : lenis.start();
  });
  $$('.mobile-menu a').forEach((a) => a.addEventListener('click', () => { document.body.classList.remove('menu-open'); lenis.start(); }));

  /* ------------------------------------------------------------------
     Hero
  ------------------------------------------------------------------ */
  function startHeroSlider() {
    const items = $$('.hero-card-item');
    const dots = $$('.hero-card-progress button');
    const D = 4000; let i = 0, timer;
    const go = (n) => {
      items[i].classList.remove('is-active'); dots[i].classList.remove('is-active');
      i = (n + items.length) % items.length;
      items[i].classList.add('is-active');
      dots[i].classList.remove('is-active'); void dots[i].offsetWidth; dots[i].classList.add('is-active');
      clearTimeout(timer); timer = setTimeout(() => go(i + 1), D);
    };
    dots.forEach((d, n) => d.addEventListener('click', () => go(n)));
    dots[0].style.setProperty('--d', D + 'ms');
    dots.forEach((d) => d.style.setProperty('--d', D + 'ms'));
    timer = setTimeout(() => go(1), D);
  }

  function altitude() {
    const el = $('.alt-num'); if (!el) return;
    let base = 35000;
    setInterval(() => { base += Math.round((Math.random() - .5) * 40); el.textContent = base.toLocaleString('en-US'); }, 900);
  }

  // hero recedes as the next section slides over it
  gsap.to('.hero-inner', { yPercent: -12, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.perf', start: 'top bottom', end: 'top 20%', scrub: true } });
  gsap.fromTo('.hero-media', { scale: 1, filter: 'brightness(1)' }, { scale: .92, filter: 'brightness(.4)', ease: 'none', scrollTrigger: { trigger: '.perf', start: 'top bottom', end: 'top top', scrub: true } });
  // subtle mouse parallax on hero image
  if (!isTouch) {
    const hx = gsap.quickTo('.hero-img', 'x', { duration: 1.6, ease: 'power3.out' });
    const hy = gsap.quickTo('.hero-img', 'y', { duration: 1.6, ease: 'power3.out' });
    $('.hero').addEventListener('mousemove', (e) => {
      hx((e.clientX / innerWidth - .5) * -30); hy((e.clientY / innerHeight - .5) * -20);
    });
  }

  /* ------------------------------------------------------------------
     Performance section — marquee + scroll progress for the 3D turbine
  ------------------------------------------------------------------ */
  const perfTrack = $('.perf-marquee-track');
  const marquee = gsap.to(perfTrack, { xPercent: -50, duration: 40, ease: 'none', repeat: -1 });
  window.__perf = { progress: 0, velocity: 0 };
  const callouts = $$('.callout');
  const hudR = $('.hud-rpm'), hudT = $('.hud-thrust'), hudB = $('.perf-hud-bar span');
  ScrollTrigger.create({
    trigger: '.perf-stage', start: 'top top', end: 'bottom bottom',
    onUpdate(self) {
      const p = self.progress;
      window.__perf.progress = p;
      callouts.forEach((c) => {
        const at = parseFloat(c.dataset.at);
        c.classList.toggle('is-on', p > at && p < .94);
      });
      const rpm = Math.round(1200 + p * 10800);
      hudR.textContent = rpm.toLocaleString('en-US');
      hudT.textContent = (p * 142.5).toFixed(1);
      hudB.style.width = (p * 100) + '%';
    },
  });
  gsap.fromTo('.perf-marquee', { scale: 1.15, opacity: 0 }, { scale: 1, opacity: 1, ease: 'none', scrollTrigger: { trigger: '.perf', start: 'top 80%', end: 'top top', scrub: true } });

  /* ------------------------------------------------------------------
     Generic scroll reveals
  ------------------------------------------------------------------ */
  if (!reduce) {
    gsap.set('.reveal-up', { opacity: 0 });
    ScrollTrigger.batch('.reveal-up', {
      start: 'top 88%',
      onEnter: (els) => gsap.fromTo(els, { y: 60, opacity: 0 }, { y: 0, opacity: 1, duration: 1.3, ease: EASE, stagger: .09, overwrite: true }),
    });

    $$('.split-words').forEach((el) => {
      const w = $$('.w > span', el);
      gsap.set(w, { yPercent: 110 });
      ScrollTrigger.create({ trigger: el, start: 'top 85%', once: true, onEnter: () => gsap.to(w, { yPercent: 0, duration: 1.2, ease: EASE, stagger: .035 }) });
    });

    $$('.reveal-words').forEach((el) => {
      const parts = [...el.children];
      el.style.overflow = 'hidden';
      gsap.set(parts, { yPercent: 120 });
      ScrollTrigger.create({ trigger: el, start: 'top 90%', once: true, onEnter: () => gsap.to(parts, { yPercent: 0, duration: 1, ease: EASE, stagger: .08 }) });
    });

    $$('.split-chars .char').length && ScrollTrigger.create({
      trigger: '.cta', start: 'top 80%', once: true,
      onEnter: () => { const el = $('.split-chars'); el.classList.add('no-tr'); gsap.from('.split-chars .char', { yPercent: 100, opacity: 0, rotate: 6, duration: 1.2, ease: EASE, stagger: .03, onComplete() { gsap.set('.split-chars .char', { clearProps: 'all' }); el.classList.remove('no-tr'); } }); },
    });

    // image clip reveal + parallax
    gsap.fromTo('.clip-reveal', { clipPath: 'inset(18% 8% 0% 8% round 10px)' }, { clipPath: 'inset(0% 0% 0% 0% round 10px)', ease: 'none', scrollTrigger: { trigger: '.clip-reveal', start: 'top bottom', end: 'top 30%', scrub: true } });
    $$('[data-parallax]').forEach((img) => {
      const amt = parseFloat(img.dataset.parallax) * 100;
      gsap.fromTo(img, { yPercent: -amt / 2 }, { yPercent: amt / 2, ease: 'none', scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
    gsap.fromTo('.meet-media img', { yPercent: -10, scale: 1.15 }, { yPercent: 0, scale: 1, ease: 'none', scrollTrigger: { trigger: '.meet-band', start: 'top bottom', end: 'bottom top', scrub: true } });

    // cards scale in as they arrive
    gsap.fromTo('.wwd-card', { scale: .94, borderRadius: 40 }, { scale: 1, borderRadius: 10, ease: 'none', scrollTrigger: { trigger: '.wwd-card', start: 'top bottom', end: 'top 40%', scrub: true } });
    gsap.fromTo('.svc-media', { clipPath: 'inset(10% 6% 10% 6% round 24px)' }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none', scrollTrigger: { trigger: '.svc', start: 'top bottom', end: 'top 15%', scrub: true } });

    // footer giant wordmark
    gsap.fromTo('.footer-giant span', { yPercent: 60 }, { yPercent: 0, ease: 'none', scrollTrigger: { trigger: '.footer-giant', start: 'top bottom', end: 'bottom bottom', scrub: true } });

    // stagger products by column
    $$('.product').forEach((p, i) => p.style.setProperty('--col', i % 3));
  }

  /* stats counters */
  $$('.stat').forEach((s) => {
    const n = $('.stat-num', s);
    const to = parseFloat(n.dataset.count), dec = parseInt(n.dataset.dec || 0, 10);
    ScrollTrigger.create({
      trigger: s, start: 'top 85%', once: true,
      onEnter: () => {
        s.classList.add('is-in');
        const o = { v: 0 };
        gsap.to(o, { v: to, duration: 2.2, ease: 'expo.out', onUpdate: () => { n.textContent = o.v.toFixed(dec); } });
      },
    });
  });

  /* ------------------------------------------------------------------
     What we do slider
  ------------------------------------------------------------------ */
  (() => {
    const slides = $$('.wwd-slide'), imgsW = $$('.wwd-media img'), line = $('.wwd-line span'), count = $('.wwd-count b');
    const D = 6; let i = 0, tween;
    const go = (n) => {
      const prev = i;
      i = (n + slides.length) % slides.length;
      if (prev !== i) {
        slides[prev].classList.remove('is-active'); slides[prev].classList.add('is-leaving');
        setTimeout(() => slides[prev].classList.remove('is-leaving'), 700);
        imgsW.forEach((im) => im.classList.remove('was-active'));
        imgsW[prev].classList.remove('is-active'); imgsW[prev].classList.add('was-active');
      }
      slides[i].classList.add('is-active'); imgsW[i].classList.add('is-active');
      count.textContent = String(i + 1).padStart(2, '0');
      tween && tween.kill();
      tween = gsap.fromTo(line, { width: '0%' }, { width: '100%', duration: D, ease: 'none', onComplete: () => go(i + 1) });
    };
    $('.wwd-next').addEventListener('click', () => go(i + 1));
    $('.wwd-prev').addEventListener('click', () => go(i - 1));
    ScrollTrigger.create({ trigger: '.wwd-card', start: 'top 70%', once: true, onEnter: () => go(0) });
    ScrollTrigger.create({ trigger: '.wwd-card', start: 'top bottom', end: 'bottom top', onToggle: (s) => tween && (s.isActive ? tween.play() : tween.pause()) });
  })();

  /* ------------------------------------------------------------------
     Product tilt
  ------------------------------------------------------------------ */
  if (!isTouch) $$('.tilt').forEach((card) => {
    const m = $('.product-media', card);
    const rx = gsap.quickTo(m, 'rotationX', { duration: .8, ease: 'power3.out' });
    const ry = gsap.quickTo(m, 'rotationY', { duration: .8, ease: 'power3.out' });
    card.addEventListener('mousemove', (e) => {
      const r = m.getBoundingClientRect();
      ry(((e.clientX - r.left) / r.width - .5) * 8);
      rx(((e.clientY - r.top) / r.height - .5) * -8);
    });
    card.addEventListener('mouseleave', () => { rx(0); ry(0); });
  });

  /* ------------------------------------------------------------------
     Partners marquee with scroll-velocity boost
  ------------------------------------------------------------------ */
  const pm = gsap.to('.partners-track', { xPercent: -50, duration: 32, ease: 'none', repeat: -1 });
  let dir = 1;
  lenis.on('scroll', ({ velocity }) => {
    const v = Math.abs(velocity);
    if (velocity !== 0) dir = velocity > 0 ? 1 : -1;
    gsap.to([pm, marquee], { timeScale: dir * (1 + Math.min(v * .25, 6)), duration: .3, overwrite: true });
    window.__perf.velocity = velocity;
  });
  setInterval(() => {
    if (Math.abs(window.__perf.velocity) < .05) gsap.to([pm, marquee], { timeScale: dir, duration: 1.2, overwrite: true });
  }, 300);

  /* ------------------------------------------------------------------
     Services slider with custom cursor
  ------------------------------------------------------------------ */
  (() => {
    const sec = $('.svc'), slides = $$('.svc-slide'), media = $$('.svc-media img'), dots = $$('.svc-progress button');
    const cur = $('.svc-cursor');
    const D = 6000; let i = 0, timer, remaining = D, startedAt;
    const schedule = (t) => { clearTimeout(timer); startedAt = Date.now(); remaining = t; timer = setTimeout(() => go(i + 1), t); };
    function go(n) {
      const prev = i;
      i = (n + slides.length) % slides.length;
      if (prev !== i) {
        slides[prev].classList.remove('is-active'); slides[prev].classList.add('is-leaving');
        setTimeout(() => slides[prev].classList.remove('is-leaving'), 700);
        media[prev].classList.remove('is-active'); dots[prev].classList.remove('is-active');
      }
      slides[i].classList.add('is-active'); media[i].classList.add('is-active');
      dots[i].classList.remove('is-active'); void dots[i].offsetWidth; dots[i].classList.add('is-active');
      schedule(D);
    }
    dots.forEach((d, n) => { d.style.setProperty('--d', D + 'ms'); d.addEventListener('click', (e) => { e.stopPropagation(); go(n); }); });
    ScrollTrigger.create({ trigger: sec, start: 'top 75%', once: true, onEnter: () => go(0) });

    if (!isTouch) {
      const cx = gsap.quickTo(cur, 'x', { duration: .5, ease: 'power3.out' });
      const cy = gsap.quickTo(cur, 'y', { duration: .5, ease: 'power3.out' });
      sec.addEventListener('mousemove', (e) => {
        cx(e.clientX); cy(e.clientY);
        cur.classList.toggle('is-prev', e.clientX < innerWidth / 2);
        const overBtn = e.target.closest('a, .svc-progress');
        cur.classList.toggle('is-on', !overBtn);
        cursor.classList.toggle('is-hidden', !overBtn);
      });
      sec.addEventListener('mouseenter', () => { sec.classList.add('is-paused'); clearTimeout(timer); remaining -= Date.now() - startedAt; });
      sec.addEventListener('mouseleave', () => { cur.classList.remove('is-on'); cursor.classList.remove('is-hidden'); sec.classList.remove('is-paused'); schedule(Math.max(remaining, 300)); });
      sec.addEventListener('click', (e) => { if (e.target.closest('a, .svc-progress')) return; go(e.clientX < innerWidth / 2 ? i - 1 : i + 1); sec.classList.remove('is-paused'); clearTimeout(timer); remaining = D; startedAt = Date.now(); sec.classList.add('is-paused'); });
    }
  })();

  /* ------------------------------------------------------------------
     Cursor + magnetic buttons
  ------------------------------------------------------------------ */
  const cursor = $('.cursor');
  if (!isTouch) {
    const mx = gsap.quickTo(cursor, 'x', { duration: .25, ease: 'power3.out' });
    const my = gsap.quickTo(cursor, 'y', { duration: .25, ease: 'power3.out' });
    window.addEventListener('mousemove', (e) => { mx(e.clientX); my(e.clientY); cursor.classList.remove('is-hidden'); });
    document.addEventListener('mouseover', (e) => cursor.classList.toggle('is-hover', !!e.target.closest('a, button')));
    document.addEventListener('mouseleave', () => cursor.classList.add('is-hidden'));
    document.addEventListener('mouseenter', () => cursor.classList.remove('is-hidden'));

    $$('.magnetic').forEach((el) => {
      const x = gsap.quickTo(el, 'x', { duration: .6, ease: 'elastic.out(1, .4)' });
      const y = gsap.quickTo(el, 'y', { duration: .6, ease: 'elastic.out(1, .4)' });
      el.addEventListener('mousemove', (e) => {
        const r = el.getBoundingClientRect();
        x((e.clientX - r.left - r.width / 2) * .3);
        y((e.clientY - r.top - r.height / 2) * .4);
      });
      el.addEventListener('mouseleave', () => { x(0); y(0); });
    });
  } else cursor.style.display = 'none';

  window.addEventListener('load', () => ScrollTrigger.refresh());
})();
