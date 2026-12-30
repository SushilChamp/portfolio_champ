/* ==========================================================================
   MESH BACKGROUND
   A finite element style mesh behind the page. It bends and heats up
   under the cursor, and a slow wave of load passes through it on its own.
   To remove it: delete <canvas class="mesh"> and this file's <script> line.
   ========================================================================== */
(() => {
  const CELL = 92;          // size of one element, px. Larger = fewer lines
  const REACH = 190;        // how far the cursor's push spreads, px
  const PUSH = 26;          // how far nodes move, px
  const HOT = ['31,116,209', '24,163,204', '31,183,146', '102,197,88', '243,207,43', '243,152,42', '222,69,38'];

  const canvas = document.querySelector('.mesh');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W, H, cols, rows, nodes, last = 0, line = '';
  const mouse = { x: -9999, y: -9999, on: 0, want: 0 };

  function setup() {
    const dpr = Math.min(1.5, devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cell = CELL * Math.max(1, W / 1700);
    cols = Math.ceil(W / cell) + 2; rows = Math.ceil(H / cell) + 2;
    nodes = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const r = Math.sin(i * 127.1 + j * 311.7) * 43758.5453, q = Math.sin(i * 269.5 + j * 183.3) * 43758.5453;
      nodes.push({ x0: (i - 0.5 + (r - Math.floor(r) - 0.5) * 0.55) * cell, y0: (j - 0.5 + (q - Math.floor(q) - 0.5) * 0.55) * cell, x: 0, y: 0, dx: 0, dy: 0, s: 0 });
    }
    line = getComputedStyle(document.documentElement).getPropertyValue('--mesh').trim();
    draw(0);
  }

  function draw(t) {
    mouse.on += (mouse.want - mouse.on) * 0.08;
    const wave = still ? -999 : ((t * 0.00007) % 1.5 - 0.25) * (W + H);
    for (const n of nodes) {
      const mx = n.x0 - mouse.x, my = n.y0 - mouse.y, d = Math.hypot(mx, my) || 1;
      const f = Math.exp(-((d / REACH) ** 2)) * mouse.on;
      const g = still ? 0 : Math.exp(-(((n.x0 + n.y0 - wave) / 170) ** 2)) * 0.34;
      const tx = mx / d * f * PUSH + g * 13, ty = my / d * f * PUSH + g * 13;
      n.dx += (tx - n.dx) * 0.12; n.dy += (ty - n.dy) * 0.12;
      n.s += (Math.max(f, g) - n.s) * 0.12;
      n.x = n.x0 + n.dx; n.y = n.y0 + n.dy;
    }
    ctx.clearRect(0, 0, W, H);
    ctx.lineWidth = 1; ctx.strokeStyle = line;
    ctx.beginPath();
    const tris = [];
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
      const a = nodes[j * cols + i], b = nodes[j * cols + i + 1], c = nodes[(j + 1) * cols + i + 1], d = nodes[(j + 1) * cols + i];
      ctx.moveTo(b.x, b.y); ctx.lineTo(a.x, a.y); ctx.lineTo(d.x, d.y);
      if ((i + j) % 2) { ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); tris.push([a, b, c], [a, c, d]); }
      else { ctx.moveTo(b.x, b.y); ctx.lineTo(d.x, d.y); tris.push([a, b, d], [b, c, d]); }
    }
    ctx.stroke();
    for (const [a, b, c] of tris) {
      const s = (a.s + b.s + c.s) / 3;
      if (s < 0.05) continue;
      ctx.fillStyle = `rgba(${HOT[Math.min(HOT.length - 1, Math.floor(s * HOT.length * 1.15))]},${Math.min(0.2, s * 0.3)})`;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.fill();
    }
  }

  setup();
  addEventListener('resize', setup);
  document.addEventListener('themechange', setup);
  if (still) return;
  if (matchMedia('(hover: hover)').matches) {
    addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.want = 1; }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { mouse.want = 0; });
  }
  (function loop(t) {
    if (!document.hidden && t - last > 30) { last = t; draw(t); }
    requestAnimationFrame(loop);
  })(0);
})();
