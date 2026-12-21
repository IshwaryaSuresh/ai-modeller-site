// Interaction layer for the Roe page: hero lens, scroll story, reference wipes,
// a labelled cursor, word-by-word headings, counting figures, tilt and magnetic buttons.
// Every piece checks for its own elements, and motion stays off under reduced motion.
{
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // The hero line rises a word at a time
  const h1 = document.querySelector('.hero h1');
  if (h1 && !still) {
    const words = h1.textContent.trim().split(/\s+/);
    h1.setAttribute('aria-label', h1.textContent.trim());
    h1.innerHTML = words.map((w, i) => `<span class="w" aria-hidden="true" style="--i:${i}">${w.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c])}</span>`).join(' ');
  }

  // The pilot button follows you down the page, between the hero and the pilot section
  const fl = document.querySelector('.float-cta'), heroEl = document.querySelector('.hero'), pilot = document.getElementById('pilot');
  if (fl && heroEl && pilot) {
    const f = () => { const past = heroEl.getBoundingClientRect().bottom < 0, atPilot = pilot.getBoundingClientRect().top < innerHeight * .8; fl.classList.toggle('show', past && !atPilot); };
    addEventListener('scroll', f, { passive: true }); f();
  }

  // Reading progress
  const bar = document.querySelector('.progress span');
  if (bar && !still) {
    const f = () => { const h = document.documentElement; bar.style.transform = `scaleX(${clamp(scrollY / (h.scrollHeight - innerHeight || 1), 0, 1)})`; };
    addEventListener('scroll', f, { passive: true }); f();
  }

  // Hero lens: the working drawing, with the model under a circle that follows the pointer
  const lens = document.querySelector('.lens');
  if (lens) {
    let x = .5, y = .45, tx = x, ty = y, r = 0, tr = 0, idle = true, t0 = performance.now();
    const size = () => Math.min(lens.clientWidth, lens.clientHeight) * (lens.clientWidth < 520 ? .3 : .24);
    const set = () => { lens.style.setProperty('--x', `${x * 100}%`); lens.style.setProperty('--y', `${y * 100}%`); lens.style.setProperty('--r', `${r}px`); };
    const aim = (e) => { const b = lens.getBoundingClientRect(); tx = clamp((e.clientX - b.left) / b.width, 0, 1); ty = clamp((e.clientY - b.top) / b.height, 0, 1); };
    lens.addEventListener('pointerenter', (e) => { idle = false; tr = size(); aim(e); lens.classList.add('used'); });
    lens.addEventListener('pointermove', (e) => { idle = false; tr = size(); aim(e); });
    lens.addEventListener('pointerdown', (e) => { idle = false; tr = size(); aim(e); lens.classList.add('used'); lens.setPointerCapture(e.pointerId); });
    lens.addEventListener('pointerleave', () => { idle = true; t0 = performance.now(); });
    lens.addEventListener('dblclick', () => lens.classList.toggle('full'));
    lens.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); lens.classList.toggle('full'); } });
    if (still) { r = tr = size(); set(); lens.addEventListener('pointermove', () => { x = tx; y = ty; r = size(); set(); }); }
    else {
      const tick = (now) => {
        if (idle) { const s = (now - t0) / 1000; tx = .5 + Math.sin(s * .55) * .26; ty = .48 + Math.sin(s * .9) * .2; tr = size(); }
        x += (tx - x) * .12; y += (ty - y) * .12; r += (tr - r) * .1; set();
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
  }

  // Scroll story: the step in view picks the picture, and the rail fills as you read
  const story = document.querySelector('.story');
  if (story) {
    const steps = [...story.querySelectorAll('.story-steps article')];
    const shots = [...story.querySelectorAll('.story-frame > *')];
    const rail = [...story.querySelectorAll('.story-rail button')];
    let cur = -1;
    const show = (i) => {
      if (i === cur) return; cur = i;
      steps.forEach((s, j) => s.classList.toggle('on', j === i));
      shots.forEach((s, j) => s.classList.toggle('on', j === i));
      rail.forEach((b, j) => b.setAttribute('aria-current', String(j === i)));
    };
    const f = () => {
      const mid = innerHeight * .5;
      let best = 0, bd = Infinity;
      steps.forEach((s, j) => {
        const b = s.getBoundingClientRect(), c = b.top + b.height / 2, d = Math.abs(c - mid);
        if (d < bd) { bd = d; best = j; }
        rail[j]?.style.setProperty('--p', clamp((mid - b.top) / b.height, 0, 1).toFixed(3));
      });
      show(best);
    };
    rail.forEach((b, j) => b.addEventListener('click', () => steps[j].scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' })));
    addEventListener('scroll', f, { passive: true }); addEventListener('resize', f); f();
  }

  // Reference to model: the edge follows the pointer, or a finger dragging across
  document.querySelectorAll('.wipe').forEach((w) => {
    let k = 1, tk = 1, run = false, down = false;
    const put = (v) => w.style.setProperty('--k', `${v * 100}%`);
    const at = (e) => { const b = w.getBoundingClientRect(); return clamp((e.clientX - b.left) / b.width, 0, 1); };
    const go = () => { k += (tk - k) * .18; put(k); if (Math.abs(tk - k) > .001) requestAnimationFrame(go); else { k = tk; put(k); run = false; } };
    const move = (v) => { tk = v; if (still) { k = v; put(v); return; } if (!run) { run = true; requestAnimationFrame(go); } };
    w.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || down) move(at(e)); });
    w.addEventListener('pointerdown', (e) => { down = true; w.setPointerCapture(e.pointerId); move(at(e)); });
    w.addEventListener('pointerup', () => { down = false; });
    w.addEventListener('pointerleave', () => { if (!down) move(1); });
    w.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') move(clamp(tk - .1, 0, 1)); if (e.key === 'ArrowRight') move(clamp(tk + .1, 0, 1)); });
    put(1);
    // a first hint when the card comes into view
    if (!still && 'IntersectionObserver' in window) {
      const hint = new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) { hint.disconnect(); setTimeout(() => { move(.5); setTimeout(() => move(1), 1100); }, 400); } }), { threshold: .6 });
      hint.observe(w);
    }
  });

  // Headings arrive a word at a time
  if (!still && 'IntersectionObserver' in window) {
    const hs = document.querySelectorAll('h2.reveal, .story h2');
    hs.forEach((h) => {
      const walk = (n) => [...n.childNodes].forEach((c) => {
        if (c.nodeType === 3) {
          const parts = c.textContent.split(/(\s+)/), frag = document.createDocumentFragment();
          parts.forEach((p) => { if (!p) return; if (/^\s+$/.test(p)) frag.append(p); else { const s = document.createElement('span'); s.className = 'w'; s.textContent = p; frag.append(s); } });
          c.replaceWith(frag);
        } else if (c.nodeType === 1 && !c.classList.contains('num')) walk(c);
      });
      walk(h);
      h.querySelectorAll('.w').forEach((s, i) => s.style.setProperty('--i', i));
      h.classList.add('words');
    });
    const wio = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); wio.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    hs.forEach((h) => wio.observe(h));
  }

  // Figures count up when they come into view
  if (!still && 'IntersectionObserver' in window) {
    const nums = [...document.querySelectorAll('.proof .n')].filter((n) => /^\d+\s*\/\s*\d+$/.test(n.textContent.trim()));
    const cio = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return; cio.unobserve(e.target);
      const el = e.target, [a, b] = el.textContent.split('/').map((s) => parseInt(s, 10)), t0 = performance.now();
      const step = (now) => { const p = clamp((now - t0) / 1400, 0, 1), v = Math.round(a * (1 - (1 - p) ** 3)); el.textContent = `${v} / ${b}`; if (p < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }), { threshold: .6 });
    nums.forEach((n) => cio.observe(n));
  }

  // Layer tabs: slide a marker under the chosen layer
  document.querySelectorAll('.layer-tabs').forEach((tabs) => {
    const mark = document.createElement('span'); mark.className = 'mark'; tabs.append(mark);
    const place = () => { const b = tabs.querySelector('[aria-pressed="true"]'); if (!b) return; mark.style.width = `${b.offsetWidth}px`; mark.style.transform = `translateX(${b.offsetLeft}px)`; };
    tabs.addEventListener('click', () => requestAnimationFrame(place));
    addEventListener('resize', place); place();
  });

  if (mouse && !still) {
    // Cards lean toward the pointer
    document.querySelectorAll('.tilt').forEach((c) => {
      c.addEventListener('pointermove', (e) => { const b = c.getBoundingClientRect(), px = (e.clientX - b.left) / b.width - .5, py = (e.clientY - b.top) / b.height - .5; c.style.setProperty('--ry', `${px * 7}deg`); c.style.setProperty('--rx', `${-py * 7}deg`); });
      c.addEventListener('pointerleave', () => { c.style.setProperty('--ry', '0deg'); c.style.setProperty('--rx', '0deg'); });
    });

    // Buttons drift a little toward the pointer
    document.querySelectorAll('.btn').forEach((btn) => {
      btn.addEventListener('pointermove', (e) => { const b = btn.getBoundingClientRect(); btn.style.transform = `translate(${(e.clientX - b.left - b.width / 2) * .18}px, ${(e.clientY - b.top - b.height / 2) * .28}px)`; });
      btn.addEventListener('pointerleave', () => { btn.style.transform = ''; });
    });

    // A cursor that says what the thing under it does
    const cur = document.createElement('div'); cur.className = 'cur'; cur.innerHTML = '<i></i><b></b>'; document.body.append(cur);
    const label = cur.querySelector('b');
    let cx = -100, cy = -100, mx = -100, my = -100;
    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      mx = e.clientX; my = e.clientY;
      const t = e.target.closest?.('[data-cursor]');
      if (t) { label.textContent = t.dataset.cursor; cur.classList.add('label'); } else cur.classList.remove('label');
    }, { passive: true });
    document.addEventListener('pointerleave', () => cur.classList.add('hide'));
    document.addEventListener('pointerenter', () => cur.classList.remove('hide'));
    const loop = () => { cx += (mx - cx) * .25; cy += (my - cy) * .25; cur.style.transform = `translate3d(${cx}px, ${cy}px, 0)`; requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
}
