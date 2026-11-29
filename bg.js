(() => {
  const canvas = document.getElementById('bg');
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext('2d');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const TRAIL = 14;
  const LEVELS = 12;
  let W = 0, H = 0, dpr = 1, parts = [], t = 0, narrow = false;
  const mouse = { x: -999, y: -999, on: false, k: 0 };
  const pulse = { x: 0, y: 0, k: 0 };
  const blast = { x: 0, y: 0, k: 0, r: 0 };

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    narrow = W < 760;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(Math.min(340, (W * H) / (narrow ? 3900 : 4800)));
    parts = Array.from({ length: n }, () => spawn());
    parts.forEach(p => { p.age = Math.floor(Math.random() * p.life * 0.6); });
    for (let i = 0; i < 30; i++) step();
    draw();
  }

  function spawn(x = Math.random() * W, y = Math.random() * H) {
    return { pts: [[x, y]], life: 200 + Math.random() * 420, age: 0 };
  }

  function centers() {
    const s = t * 0.00012;
    return [
      [W * (0.22 + 0.10 * Math.sin(s * 1.3)), H * (0.30 + 0.14 * Math.cos(s * 1.7)), 1],
      [W * (0.78 + 0.08 * Math.cos(s * 1.1)), H * (0.62 + 0.16 * Math.sin(s * 0.9)), -1],
      [W * (0.52 + 0.18 * Math.sin(s * 0.7 + 2)), H * (0.95 + 0.10 * Math.cos(s * 1.4)), 1],
    ];
  }

  function swirl(x, y, cx, cy, radius, strength, pull) {
    const dx = x - cx, dy = y - cy;
    const d2 = dx * dx + dy * dy + 300;
    const w = strength * Math.exp(-d2 / (2 * radius * radius));
    const d = Math.sqrt(d2);
    return [w * (-dy - dx * pull) / d, w * (dx - dy * pull) / d];
  }

  function field(x, y, cs) {
    let vx = 0, vy = 0;
    const R = Math.max(W, H) * 0.32;
    for (const [cx, cy, dir] of cs) {
      const [ax, ay] = swirl(x, y, cx, cy, R, 1, 0.18);
      vx += ax * dir * 0.9; vy += ay * dir * 0.9;
    }
    if (mouse.k > 0.01) {
      const [ax, ay] = swirl(x, y, mouse.x, mouse.y, narrow ? 130 : 170, mouse.k * 2.6 * (1 - blast.k), 0.22);
      vx += ax; vy += ay;
    }
    if (pulse.k > 0.01) {
      const [ax, ay] = swirl(x, y, pulse.x, pulse.y, Math.max(W, H) * 0.28, pulse.k * 4, 0.3);
      vx += ax; vy += ay;
    }
    if (blast.k > 0.01) {
      const dx = x - blast.x, dy = y - blast.y;
      const d = Math.sqrt(dx * dx + dy * dy) + 1;
      const f = blast.k * 6 * Math.exp(-(d * d) / (2 * blast.r * blast.r));
      vx += (dx / d) * f; vy += (dy / d) * f;
    }
    return [vx, vy];
  }

  function overText() {
    if (narrow) return 0.6;
    const off = Math.abs(mouse.x - W / 2);
    return 1 - Math.min(1, Math.max(0, (off - 320) / 120));
  }

  function visibility(x, y) {
    let base;
    if (narrow) base = 0.04;
    else {
      const off = Math.abs(x - W / 2);
      const f = Math.min(1, Math.max(0, (off - 300) / 180));
      base = 0.03 + 0.068 * f;
    }
    let boost = 0;
    if (mouse.k > 0.01) {
      const dx = x - mouse.x, dy = y - mouse.y;
      boost += 0.36 * (1 - 0.4 * overText()) * mouse.k * Math.exp(-(dx * dx + dy * dy) / (2 * 150 * 150));
    }
    if (pulse.k > 0.01) {
      const dx = x - pulse.x, dy = y - pulse.y;
      const r = Math.max(W, H) * 0.3;
      boost += 0.42 * pulse.k * Math.exp(-(dx * dx + dy * dy) / (2 * r * r));
    }
    if (blast.k > 0.01) {
      const d = Math.hypot(x - blast.x, y - blast.y) - blast.r * 1.6;
      boost += 0.22 * blast.k * Math.exp(-(d * d) / (2 * 70 * 70));
    }
    return Math.min(0.55, base + boost);
  }

  function step() {
    const cs = centers();
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      const [x, y] = p.pts[p.pts.length - 1];
      const [vx, vy] = field(x, y, cs);
      const cap = 2.4 + 5 * blast.k, sp = Math.hypot(vx, vy), m = sp > cap ? cap / sp : 1;
      const nx = x + vx * 1.8 * m, ny = y + vy * 1.8 * m;
      p.pts.push([nx, ny]);
      if (p.pts.length > TRAIL) p.pts.shift();
      p.age++;
      if (p.age > p.life || nx < -20 || ny < -20 || nx > W + 20 || ny > H + 20 || sp < 0.02) parts[i] = spawn();
    }
    if (mouse.k > 0.3 && blast.k < 0.15) {
      const pool = Math.floor(parts.length * 0.2);
      const n = Math.random() < 0.8 - 0.6 * overText() ? 2 : 0;
      for (let j = 0; j < n; j++) {
        const a = Math.random() * Math.PI * 2, r = 30 + Math.random() * 150;
        parts[(Math.random() * pool) | 0] = spawn(mouse.x + Math.cos(a) * r, mouse.y + Math.sin(a) * r);
      }
    }
    mouse.k += ((mouse.on ? 1 : 0) - mouse.k) * 0.05;
    pulse.k *= 0.978;
    blast.k *= 0.955;
    blast.r += ((narrow ? 260 : 360) - blast.r) * 0.06;
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const buckets = Array.from({ length: LEVELS + 1 }, () => []);
    for (const p of parts) {
      if (p.pts.length < 2) continue;
      const life = Math.min(1, p.age / 30, (p.life - p.age) / 30);
      if (life <= 0) continue;
      const [x, y] = p.pts[p.pts.length - 1];
      const a = visibility(x, y) * life;
      const lvl = Math.round((a / 0.55) * LEVELS);
      if (lvl > 0) buckets[lvl].push(p);
    }
    for (let l = 1; l <= LEVELS; l++) {
      const list = buckets[l];
      if (!list.length) continue;
      ctx.strokeStyle = `rgba(17, 17, 17, ${(l / LEVELS) * 0.55})`;
      ctx.lineWidth = l > LEVELS * 0.45 ? 1.3 : 1;
      ctx.beginPath();
      for (const p of list) {
        ctx.moveTo(p.pts[0][0], p.pts[0][1]);
        for (let k = 1; k < p.pts.length; k++) ctx.lineTo(p.pts[k][0], p.pts[k][1]);
      }
      ctx.stroke();
    }
  }

  function frame(now) {
    t = now;
    step();
    draw();
    requestAnimationFrame(frame);
  }

  window.bgPulse = (x, y) => {
    if (still) return;
    pulse.x = x; pulse.y = y; pulse.k = 1;
    const R = Math.max(W, H) * 0.22;
    const start = Math.floor(parts.length * 0.2), count = Math.floor(parts.length * 0.3);
    for (let j = start; j < start + count; j++) {
      const a = Math.random() * Math.PI * 2, r = R * (0.3 + Math.random() * 0.9);
      const p = spawn(x + Math.cos(a) * r, y + Math.sin(a) * r);
      p.life = 120 + Math.random() * 160;
      parts[j] = p;
    }
  };

  window.addEventListener('click', e => {
    if (still || e.target.closest('a, button, input, textarea, select, label, summary')) return;
    blast.x = e.clientX; blast.y = e.clientY; blast.k = 1; blast.r = 50;
  });

  resize();
  let rt;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(resize, 150); });
  window.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = true;
  }, { passive: true });
  document.documentElement.addEventListener('mouseleave', () => { mouse.on = false; });
  const touch = e => { const p = e.touches[0]; if (p) { mouse.x = p.clientX; mouse.y = p.clientY; mouse.on = true; } };
  window.addEventListener('touchstart', touch, { passive: true });
  window.addEventListener('touchmove', touch, { passive: true });
  window.addEventListener('touchend', () => { mouse.on = false; }, { passive: true });
  window.addEventListener('touchcancel', () => { mouse.on = false; }, { passive: true });

  if (still) {
    for (let i = 0; i < 160; i++) step();
    draw();
  } else {
    requestAnimationFrame(frame);
  }
})();
