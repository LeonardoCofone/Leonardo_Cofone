(() => {
  const canvas = document.getElementById('bg');
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext('2d');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const TRAIL = 12;
  const LEVELS = 12;
  const MAXA = 0.55;
  const MIN_PARTS = 70;

  let W = 0, H = 0, dpr = 1, narrow = false, t = 0, n = 0;
  let X, Y, head, len, age, life, lvl;
  let fx = 0, fy = 0;
  const C = new Float64Array(9);
  const mouse = { x: -999, y: -999, on: false, k: 0 };
  const pulse = { x: 0, y: 0, k: 0 };
  const blast = { x: 0, y: 0, k: 0, r: 0 };

  function alloc(count) {
    n = count;
    X = new Float32Array(count * TRAIL);
    Y = new Float32Array(count * TRAIL);
    head = new Uint8Array(count);
    len = new Uint8Array(count);
    age = new Float32Array(count);
    life = new Float32Array(count);
    lvl = new Uint8Array(count);
  }

  function spawn(i, x = Math.random() * W, y = Math.random() * H, l = 200 + Math.random() * 420) {
    const o = i * TRAIL;
    X[o] = x; Y[o] = y;
    head[i] = 0; len[i] = 1; age[i] = 0; life[i] = l;
  }

  function resize(force) {
    const r = canvas.getBoundingClientRect();
    const w = Math.round(r.width), h = Math.round(r.height);
    if (!force && w === W && Math.abs(h - H) < 160) return;
    W = w; H = h;
    narrow = W < 760;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    alloc(Math.round(Math.min(300, (W * H) / (narrow ? 4400 : 5200))));
    for (let i = 0; i < n; i++) { spawn(i); age[i] = Math.floor(Math.random() * life[i] * 0.6); }
    for (let i = 0; i < 30; i++) step();
    draw();
  }

  function centers() {
    const s = t * 0.00012;
    C[0] = W * (0.22 + 0.10 * Math.sin(s * 1.3)); C[1] = H * (0.30 + 0.14 * Math.cos(s * 1.7)); C[2] = 0.9;
    C[3] = W * (0.78 + 0.08 * Math.cos(s * 1.1)); C[4] = H * (0.62 + 0.16 * Math.sin(s * 0.9)); C[5] = -0.9;
    C[6] = W * (0.52 + 0.18 * Math.sin(s * 0.7 + 2)); C[7] = H * (0.95 + 0.10 * Math.cos(s * 1.4)); C[8] = 0.9;
  }

  function swirl(x, y, cx, cy, radius, strength, pull) {
    const dx = x - cx, dy = y - cy;
    const d2 = dx * dx + dy * dy + 300;
    const e = d2 / (2 * radius * radius);
    if (e > 9) return;
    const w = strength * Math.exp(-e) / Math.sqrt(d2);
    fx += w * (-dy - dx * pull);
    fy += w * (dx - dy * pull);
  }

  function field(x, y) {
    fx = 0; fy = 0;
    const R = Math.max(W, H) * 0.32;
    swirl(x, y, C[0], C[1], R, C[2], 0.18);
    swirl(x, y, C[3], C[4], R, C[5], 0.18);
    swirl(x, y, C[6], C[7], R, C[8], 0.18);
    if (mouse.k > 0.01) swirl(x, y, mouse.x, mouse.y, narrow ? 130 : 170, mouse.k * 2.6 * (1 - blast.k), 0.22);
    if (pulse.k > 0.01) swirl(x, y, pulse.x, pulse.y, Math.max(W, H) * 0.28, pulse.k * 4, 0.3);
    if (blast.k > 0.01) {
      const dx = x - blast.x, dy = y - blast.y;
      const d2 = dx * dx + dy * dy;
      const e = d2 / (2 * blast.r * blast.r);
      if (e < 9) {
        const d = Math.sqrt(d2) + 1;
        const f = blast.k * 6 * Math.exp(-e) / d;
        fx += dx * f; fy += dy * f;
      }
    }
  }

  function overText() {
    if (narrow) return 0.6;
    const off = Math.abs(mouse.x - W / 2);
    return 1 - Math.min(1, Math.max(0, (off - 320) / 120));
  }

  function visibility(x, y, ot) {
    let a;
    if (narrow) a = 0.04;
    else {
      const f = Math.min(1, Math.max(0, (Math.abs(x - W / 2) - 300) / 180));
      a = 0.03 + 0.068 * f;
    }
    if (mouse.k > 0.01) {
      const dx = x - mouse.x, dy = y - mouse.y, e = (dx * dx + dy * dy) / 45000;
      if (e < 9) a += 0.36 * (1 - 0.4 * ot) * mouse.k * Math.exp(-e);
    }
    if (pulse.k > 0.01) {
      const dx = x - pulse.x, dy = y - pulse.y, r = Math.max(W, H) * 0.3;
      const e = (dx * dx + dy * dy) / (2 * r * r);
      if (e < 9) a += 0.42 * pulse.k * Math.exp(-e);
    }
    if (blast.k > 0.01) {
      const d = Math.hypot(x - blast.x, y - blast.y) - blast.r * 1.6;
      const e = (d * d) / 9800;
      if (e < 9) a += 0.22 * blast.k * Math.exp(-e);
    }
    return a < MAXA ? a : MAXA;
  }

  function step() {
    centers();
    const cap = 2.4 + 5 * blast.k;
    for (let i = 0; i < n; i++) {
      const o = i * TRAIL, h = head[i];
      const x = X[o + h], y = Y[o + h];
      field(x, y);
      const sp = Math.sqrt(fx * fx + fy * fy), m = sp > cap ? (1.8 * cap) / sp : 1.8;
      const nx = x + fx * m, ny = y + fy * m;
      const nh = h + 1 === TRAIL ? 0 : h + 1;
      X[o + nh] = nx; Y[o + nh] = ny;
      head[i] = nh;
      if (len[i] < TRAIL) len[i]++;
      age[i]++;
      if (age[i] > life[i] || nx < -20 || ny < -20 || nx > W + 20 || ny > H + 20 || sp < 0.02) spawn(i);
    }
    if (mouse.k > 0.3 && blast.k < 0.15 && Math.random() < 0.8 - 0.6 * overText()) {
      const pool = Math.floor(n * 0.2);
      for (let j = 0; j < 2; j++) {
        const a = Math.random() * Math.PI * 2, r = 30 + Math.random() * 150;
        spawn((Math.random() * pool) | 0, mouse.x + Math.cos(a) * r, mouse.y + Math.sin(a) * r);
      }
    }
    mouse.k += ((mouse.on ? 1 : 0) - mouse.k) * 0.05;
    pulse.k *= 0.978;
    blast.k *= 0.955;
    blast.r += ((narrow ? 260 : 360) - blast.r) * 0.06;
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    const ot = overText();
    let any = 0;
    for (let i = 0; i < n; i++) {
      lvl[i] = 0;
      if (len[i] < 2) continue;
      const l = Math.min(1, age[i] / 30, (life[i] - age[i]) / 30);
      if (l <= 0) continue;
      const o = i * TRAIL, h = head[i];
      const v = Math.round((visibility(X[o + h], Y[o + h], ot) * l / MAXA) * LEVELS);
      if (v > 0) { lvl[i] = v; any |= 1 << v; }
    }
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let v = 1; v <= LEVELS; v++) {
      if (!(any & (1 << v))) continue;
      ctx.strokeStyle = `rgba(17,17,17,${((v / LEVELS) * MAXA).toFixed(3)})`;
      ctx.lineWidth = v > LEVELS * 0.45 ? 1.3 : 1;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        if (lvl[i] !== v) continue;
        const o = i * TRAIL, L = len[i];
        let k = head[i] - L + 1;
        if (k < 0) k += TRAIL;
        ctx.moveTo(X[o + k], Y[o + k]);
        for (let s = 1; s < L; s++) {
          k = k + 1 === TRAIL ? 0 : k + 1;
          ctx.lineTo(X[o + k], Y[o + k]);
        }
      }
      ctx.stroke();
    }
  }

  let last = 0, slow = 0, frames = 0;
  function frame(now) {
    const dt = now - last;
    last = now;
    if (dt > 0 && dt < 200) {
      slow = slow * 0.95 + dt * 0.05;
      if (++frames % 90 === 0 && slow > 24 && n > MIN_PARTS) n = Math.max(MIN_PARTS, Math.floor(n * 0.8));
    }
    t = now;
    step();
    draw();
    requestAnimationFrame(frame);
  }

  window.bgPulse = (x, y) => {
    if (still) return;
    pulse.x = x; pulse.y = y; pulse.k = 1;
    const R = Math.max(W, H) * 0.22;
    const start = Math.floor(n * 0.2), end = start + Math.floor(n * 0.3);
    for (let j = start; j < end; j++) {
      const a = Math.random() * Math.PI * 2, r = R * (0.3 + Math.random() * 0.9);
      spawn(j, x + Math.cos(a) * r, y + Math.sin(a) * r, 120 + Math.random() * 160);
    }
  };

  resize(true);
  let rt;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => resize(false), 200); });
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
  window.addEventListener('click', e => {
    if (still || e.target.closest('a, button, input, textarea, select, label, summary')) return;
    blast.x = e.clientX; blast.y = e.clientY; blast.k = 1; blast.r = 50;
  });

  if (still) {
    for (let i = 0; i < 160; i++) step();
    draw();
  } else {
    requestAnimationFrame(frame);
  }
})();
