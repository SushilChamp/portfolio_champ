/* ==========================================================================
   SHOULDER MODEL (the interactive figure in the Research section)

   A small 2D linear-elastic finite element model, solved in the browser.
   A rigid humeral head is pressed into a glenoid with frictionless contact.
   It is a teaching illustration, not the published 3D model.

   Safe to edit: everything in SETTINGS and COLORS.
   To remove the figure: delete <div class="demo shoulder-demo"> in index.html
   and the <script> line that loads this file.
   ========================================================================== */

const SETTINGS = {
  // geometry, mm
  faceHalfWidth: 17,      // half the height of the glenoid face
  dishRadius: 25.5,       // radius of the glenoid surface
  headRadius: 25.3,       // radius of the humeral head
  thickness: 25,          // out-of-plane thickness
  implantThickness: 4,
  inlayHalfWidth: 7.8,    // how far the inlay implant reaches from centre
  vaultDepth: 24,

  // material stiffness: Young's modulus (MPa) and Poisson's ratio
  implant:   { E: 800,  nu: 0.42 },   // UHMWPE
  bone:      { E: 450,  nu: 0.30 },   // cancellous bone
  subchondral: { E: 1500, nu: 0.30 },
  cortical:  { E: 2200, nu: 0.30 },

  maxStress: 4,           // top of the colour scale, MPa
  deformationScale: 12,   // how much the drawn deformation is exaggerated
  maxTilt: 22             // how far the load can be tilted, degrees
};

const COLORS = {
  ink: '#101b3b',
  bands: ['#2140b4', '#1f74d1', '#18a3cc', '#1fb792', '#66c558',
          '#b9d23a', '#f3cf2b', '#f3982a', '#de4526']
};

/* --------------------------------------------------------------------------
   Solver. You should not need to change anything below this line.
   -------------------------------------------------------------------------- */

function buildModel(type, S) {
  const nx = 48, ny = 20;                       // elements across / deep
  const cols = nx + 1, rows = ny + 1;
  const id = (i, j) => i * rows + j;            // depth runs fastest: small bandwidth
  const nNodes = cols * rows, nDof = nNodes * 2;
  const X = new Float64Array(nNodes), Y = new Float64Array(nNodes);
  const a = S.faceHalfWidth, R = S.dishRadius;
  const proud = type === 'onlay' ? S.implantThickness : 0;
  const implantRows = 4;
  const rim = Math.sqrt(R * R - a * a);
  const dish = x => Math.sqrt(R * R - x * x) - rim;     // depth of the dish at x

  // y is positive going down (into the bone); 0 is the rim of the native face
  for (let i = 0; i < cols; i++) {
    const s = -1 + 2 * i / nx;
    for (let j = 0; j < rows; j++) {
      const t = j <= implantRows
        ? (j / implantRows) * S.implantThickness
        : S.implantThickness + (S.vaultDepth - S.implantThickness) * Math.pow((j - implantRows) / (ny - implantRows), 1.15);
      const f = t / S.vaultDepth;
      // the vault narrows towards the neck of the scapula, then flares slightly
      const half = a * (1 - 0.30 * Math.sin(Math.min(1, f * 1.05) * Math.PI / 2) ** 1.4);
      const x = s * half;
      X[id(i, j)] = x;
      Y[id(i, j)] = dish(s * a) * (1 - f) + t - proud * (1 - f);
    }
  }

  // materials
  const elems = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const sMid = Math.abs(-1 + 2 * (i + 0.5) / nx) * a;
    const edge = i === 0 || i === nx - 1;
    const peg = sMid < 1.8 && j < 9;
    const inPlate = j < implantRows && (type === 'onlay' || sMid < S.inlayHalfWidth);
    let mat = 'bone';
    if (inPlate || peg) mat = 'implant';
    else if (edge) mat = 'cortical';
    else if (type === 'inlay' ? j < 2 : j < implantRows + 1) mat = 'subchondral';
    elems.push({ n: [id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)], mat, i, j });
  }

  // element stiffness (plane strain, 2x2 Gauss)
  const D = {};
  for (const m of ['implant', 'bone', 'subchondral', 'cortical']) {
    const { E, nu } = S[m], c = E / ((1 + nu) * (1 - 2 * nu));
    D[m] = { a: c * (1 - nu), b: c * nu, g: c * (1 - 2 * nu) / 2, nu };
  }
  const shape = (e, xi, eta) => {
    const dN = [[-(1 - eta), -(1 - xi)], [1 - eta, -(1 + xi)], [1 + eta, 1 + xi], [-(1 + eta), 1 - xi]];
    let a11 = 0, a12 = 0, a21 = 0, a22 = 0;
    for (let k = 0; k < 4; k++) {
      const d = dN[k], x = X[e.n[k]], y = Y[e.n[k]];
      a11 += d[0] * x / 4; a12 += d[0] * y / 4; a21 += d[1] * x / 4; a22 += d[1] * y / 4;
    }
    const det = a11 * a22 - a12 * a21;
    const B = dN.map(d => [(a22 * d[0] - a12 * d[1]) / 4 / det, (-a21 * d[0] + a11 * d[1]) / 4 / det]);
    return { det: Math.abs(det), B };
  };

  const bw = 2 * (rows + 2);                    // half bandwidth
  const K = new Float64Array(nDof * bw);        // lower band, row-wise: K[r*bw + (r-c)]
  const gp = 1 / Math.sqrt(3);
  for (const e of elems) {
    const m = D[e.mat];
    for (const [xi, eta] of [[-gp, -gp], [gp, -gp], [gp, gp], [-gp, gp]]) {
      const { det, B } = shape(e, xi, eta), w = det * S.thickness;
      for (let p = 0; p < 4; p++) for (let q = 0; q < 4; q++) {
        const [px, py] = B[p], [qx, qy] = B[q];
        const k = [
          [px * m.a * qx + py * m.g * qy, px * m.b * qy + py * m.g * qx],
          [py * m.b * qx + px * m.g * qy, py * m.a * qy + px * m.g * qx]];
        for (let u = 0; u < 2; u++) for (let v = 0; v < 2; v++) {
          const r = 2 * e.n[p] + u, c = 2 * e.n[q] + v;
          if (r >= c) K[r * bw + r - c] += w * k[u][v];
        }
      }
    }
  }
  // fix the bottom of the vault
  for (let i = 0; i < cols; i++) for (let u = 0; u < 2; u++) {
    const r = 2 * id(i, ny) + u;
    K[r * bw] += 1e12;
  }

  // banded Cholesky
  for (let r = 0; r < nDof; r++) {
    const c0 = Math.max(0, r - bw + 1);
    for (let c = c0; c <= r; c++) {
      let sum = K[r * bw + r - c];
      for (let k = Math.max(c0, c - bw + 1); k < c; k++) sum -= K[r * bw + r - k] * K[c * bw + c - k];
      K[r * bw + r - c] = r === c ? Math.sqrt(sum) : sum / K[c * bw];
    }
  }
  const solve = f => {
    for (let r = 0; r < nDof; r++) {
      let s = f[r];
      for (let c = Math.max(0, r - bw + 1); c < r; c++) s -= K[r * bw + r - c] * f[c];
      f[r] = s / K[r * bw];
    }
    for (let r = nDof - 1; r >= 0; r--) {
      let s = f[r];
      for (let c = r + 1; c < Math.min(nDof, r + bw); c++) s -= K[c * bw + c - r] * f[c];
      f[r] = s / K[r * bw];
    }
    return f;
  };

  // surface nodes, inward normals, and the displacement caused by a unit push on each
  const surf = [];
  for (let i = 0; i < cols; i++) {
    const n = id(i, 0), s = (-1 + 2 * i / nx) * a;
    const nxn = s / R, nyn = Math.sqrt(1 - nxn * nxn);
    surf.push({ n, nx: nxn, ny: nyn, s,
      implantShare: type === 'onlay' ? 1
        : Math.abs(s) < S.inlayHalfWidth - 0.36 ? 1 : Math.abs(s) < S.inlayHalfWidth + 0.36 ? 0.5 : 0 });
  }
  const unit = surf.map(p => {
    const f = new Float64Array(nDof);
    f[2 * p.n] = p.nx; f[2 * p.n + 1] = p.ny;
    return solve(f);
  });
  const F = surf.map(p => unit.map(u => u[2 * p.n] * p.nx + u[2 * p.n + 1] * p.ny));

  return { S, type, X, Y, nNodes, nDof, elems, surf, unit, F, D, shape, rows, cols, nx, ny, id };
}

function denseSolve(A, b) {
  const n = b.length;
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]];
    for (let r = i + 1; r < n; r++) {
      const f = A[r][i] / A[i][i];
      if (!f) continue;
      for (let c = i; c < n; c++) A[r][c] -= f * A[i][c];
      b[r] -= f * b[i];
    }
  }
  for (let i = n - 1; i >= 0; i--) {
    for (let c = i + 1; c < n; c++) b[i] -= A[i][c] * b[c];
    b[i] /= A[i][i];
  }
  return b;
}

// Press the head in with force `load` (N), tilted by `tilt` degrees from the glenoid axis.
function solveContact(M, tilt, load) {
  const { S, surf, F, unit, nDof, X, Y } = M, m = surf.length;
  const th = tilt * Math.PI / 180, dirX = Math.sin(th), dirY = Math.cos(th);
  // start with the head just touching the dish where the load points
  const slack = S.dishRadius - S.headRadius;
  const dishY = -Math.sqrt(S.dishRadius ** 2 - S.faceHalfWidth ** 2) - (M.type === 'onlay' ? S.implantThickness : 0);
  const cx = slack * dirX, cy = dishY + slack * dirY;
  const gap = surf.map(p => Math.hypot(X[p.n] - cx, Y[p.n] - cy) - S.headRadius);

  // active-set search for the nodes in contact
  let active = surf.map((_, i) => i).sort((i, j) => gap[i] - gap[j]).slice(0, 5).sort((i, j) => i - j);
  let p = new Float64Array(m), delta = [0, 0];
  for (let iter = 0; iter < 60 && load > 0; iter++) {
    const k = active.length;
    const A = active.map(i => [...active.map(j => F[i][j]), -surf[i].nx, -surf[i].ny]);
    A.push([...active.map(j => surf[j].nx), 0, 0], [...active.map(j => surf[j].ny), 0, 0]);
    const x = denseSolve(A, [...active.map(i => -gap[i]), load * dirX, load * dirY]);
    delta = [x[k], x[k + 1]];
    const neg = active.filter((_, a) => x[a] < 0);
    if (neg.length) active = active.filter((_, a) => x[a] >= 0);
    p.fill(0);
    if (!neg.length) {
      active.forEach((i, a) => { p[i] = x[a]; });
      const add = [];
      for (let i = 0; i < m; i++) if (!active.includes(i)) {
        let u = 0;
        for (const j of active) u += F[i][j] * p[j];
        if (gap[i] + u - delta[0] * surf[i].nx - delta[1] * surf[i].ny < -1e-7) add.push(i);
      }
      if (!add.length) break;
      active = active.concat(add).sort((i, j) => i - j);
    }
  }

  const u = new Float64Array(nDof);
  let implant = 0, total = 0;
  for (let i = 0; i < m; i++) if (p[i] > 0) {
    const w = unit[i], pi = p[i];
    for (let d = 0; d < nDof; d++) u[d] += pi * w[d];
    implant += pi * surf[i].implantShare; total += pi;
  }

  // von Mises stress, averaged to the nodes
  const vm = new Float64Array(M.nNodes), cnt = new Float64Array(M.nNodes);
  for (const e of M.elems) {
    const { B } = e.c || (e.c = M.shape(e, 0, 0));
    let ex = 0, ey = 0, g = 0;
    for (let k = 0; k < 4; k++) {
      const ux = u[2 * e.n[k]], uy = u[2 * e.n[k] + 1];
      ex += B[k][0] * ux; ey += B[k][1] * uy; g += B[k][1] * ux + B[k][0] * uy;
    }
    const d = M.D[e.mat];
    const sx = d.a * ex + d.b * ey, sy = d.b * ex + d.a * ey, sz = d.nu * (sx + sy), t = d.g * g;
    e.vm = Math.sqrt(0.5 * ((sx - sy) ** 2 + (sy - sz) ** 2 + (sz - sx) ** 2) + 3 * t * t);
    for (const n of e.n) { vm[n] += e.vm; cnt[n]++; }
  }
  for (let n = 0; n < vm.length; n++) vm[n] /= cnt[n];
  return { u, vm, cx, cy, delta, p, share: total ? implant / total : 1 };
}


/* --------------------------------------------------------------------------
   Drawing and controls
   -------------------------------------------------------------------------- */

function startShoulderModel() {
  const root = document.querySelector('.shoulder-demo');
  if (!root) return;
  const canvas = root.querySelector('canvas'), ctx = canvas.getContext('2d');
  const tiltInput = root.querySelector('#model-tilt'), loadInput = root.querySelector('#model-load');
  const readout = root.querySelector('.model-readout');
  const S = SETTINGS, view = { x0: -26, x1: 26, y0: -33, y1: 24 };
  const models = {};
  const state = { type: 'inlay', tilt: Number(tiltInput.value), load: Number(loadInput.value) };
  tiltInput.max = S.maxTilt; tiltInput.min = -S.maxTilt;

  let W, H, k, ox, oy, queued = false;
  const px = (x, y) => [ox + x * k, oy + y * k];

  function resize() {
    const r = canvas.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    W = r.width; H = r.height;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    k = Math.min(W / (view.x1 - view.x0), H / (view.y1 - view.y0));
    ox = W / 2; oy = H - view.y1 * k;
    draw();
  }

  // keep the part of polygon `pts` ([x, y, value]) at or above `level`
  function clip(pts, level) {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      if (a[2] >= level) out.push(a);
      if ((a[2] >= level) !== (b[2] >= level)) {
        const t = (level - a[2]) / (b[2] - a[2]);
        out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), level]);
      }
    }
    return out;
  }
  const trace = pts => { ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); };

  function draw() {
    if (!W) return;
    const M = models[state.type] || (models[state.type] = buildModel(state.type, S));
    const r = solveContact(M, state.tilt, state.load), n = COLORS.bands.length;
    ctx.clearRect(0, 0, W, H);

    const css = getComputedStyle(document.documentElement), color = n => css.getPropertyValue(n).trim();
    // humeral head. The swing is exaggerated so it can be seen.
    const swing = state.tilt * 1.5 * Math.PI / 180, dx = Math.sin(swing), dy = Math.cos(swing);
    const [hx, hy] = px(r.cx, r.cy), rad = S.headRadius * k;
    ctx.save();
    ctx.translate(hx, hy); ctx.rotate(-swing);
    ctx.strokeStyle = ctx.fillStyle = color('--metal'); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, rad, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, rad, 0.08, Math.PI - 0.08); ctx.closePath(); ctx.fill();
    const len = (6 + 13 * state.load / Number(loadInput.max)) * k;   // load arrow
    ctx.strokeStyle = ctx.fillStyle = color('--on-metal'); ctx.lineWidth = 3; ctx.lineCap = 'round';
    const tip = rad - 4 * k;
    ctx.beginPath(); ctx.moveTo(0, tip - len); ctx.lineTo(0, tip - 6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, tip); ctx.lineTo(-7, tip - 12); ctx.lineTo(7, tip - 12); ctx.fill();
    ctx.restore();

    // stress contours on the deformed mesh
    const P = new Array(M.nNodes);
    for (let i = 0; i < M.nNodes; i++) {
      const [x, y] = px(M.X[i] + r.u[2 * i] * S.deformationScale, M.Y[i] + r.u[2 * i + 1] * S.deformationScale);
      P[i] = [x, y, r.vm[i]];
    }
    ctx.lineJoin = 'round'; ctx.lineWidth = 0.8;
    for (let b = 0; b < n; b++) {
      const level = b === 0 ? -1 : S.maxStress * b / n;
      ctx.beginPath();
      for (const e of M.elems) {
        const q = e.n.map(i => P[i]);
        for (const tri of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) {
          const c = clip(tri, level);
          if (c.length > 2) { trace(c); ctx.closePath(); }
        }
      }
      ctx.fillStyle = ctx.strokeStyle = COLORS.bands[b];
      ctx.fill(); ctx.stroke();
    }

    // mesh lines
    ctx.strokeStyle = 'rgba(16,27,59,.28)'; ctx.lineWidth = 0.6;
    ctx.beginPath();
    for (let i = 0; i < M.cols; i++) trace(Array.from({ length: M.rows }, (_, j) => P[M.id(i, j)]));
    for (let j = 0; j < M.rows; j++) trace(Array.from({ length: M.cols }, (_, i) => P[M.id(i, j)]));
    ctx.stroke();

    // outline of the implant
    ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2.2;
    ctx.beginPath();
    const isImplant = (i, j) => i >= 0 && j >= 0 && i < M.nx && j < M.ny && M.elems[i * M.ny + j].mat === 'implant';
    for (const e of M.elems) if (e.mat === 'implant') {
      const { i, j, n: q } = e;
      if (!isImplant(i, j - 1)) trace([P[q[0]], P[q[1]]]);
      if (!isImplant(i + 1, j)) trace([P[q[1]], P[q[2]]]);
      if (!isImplant(i, j + 1)) trace([P[q[2]], P[q[3]]]);
      if (!isImplant(i - 1, j)) trace([P[q[3]], P[q[0]]]);
    }
    ctx.stroke();

    const share = Math.round(r.share * 100);
    readout.textContent = share === 100
      ? 'The implant carries all of the contact load.'
      : `The implant carries ${share}% of the contact load. The bone around it carries ${100 - share}%.`;
  }

  const update = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; draw(); }); } };

  tiltInput.addEventListener('input', () => { state.tilt = Number(tiltInput.value); update(); });
  loadInput.addEventListener('input', () => { state.load = Number(loadInput.value); update(); });
  root.querySelectorAll('input[name="implant"]').forEach(el =>
    el.addEventListener('change', () => { state.type = el.value; update(); }));

  // drag the humeral head like a joystick
  let drag = null;
  canvas.addEventListener('pointerdown', e => {
    drag = { x: e.clientX, tilt: state.tilt };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (!drag) return;
    const t = drag.tilt - (e.clientX - drag.x) / k * 1.3;
    state.tilt = Math.max(-S.maxTilt, Math.min(S.maxTilt, t));
    tiltInput.value = state.tilt;
    update();
  });
  for (const ev of ['pointerup', 'pointercancel']) canvas.addEventListener(ev, () => { drag = null; });

  new ResizeObserver(resize).observe(canvas);
  document.addEventListener('themechange', draw);

  // the load ramps up once, the first time the model scrolls into view
  const ramp = () => {
    const target = state.load, t0 = performance.now();
    let cancelled = false;
    root.addEventListener('pointerdown', () => { cancelled = true; }, { once: true });
    const step = t => {
      if (cancelled) { state.load = Number(loadInput.value); update(); return; }
      const f = Math.min(1, (t - t0) / 1100);
      state.load = target * (1 - (1 - f) ** 3) || 1;
      draw();
      if (f < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const seen = new IntersectionObserver(e => { if (e[0].isIntersecting) { seen.disconnect(); ramp(); } }, { threshold: 0.4 });
    seen.observe(canvas);
  }
}

if (typeof document !== 'undefined') startShoulderModel();
