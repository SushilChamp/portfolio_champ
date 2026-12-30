/* ==========================================================================
   SPINE MODELS
   Draws a schematic 3D spine with WebGL. Used twice:
     <canvas class="spine-hero">     the turning spine at the top of the page
     <canvas class="spine-segment">  two vertebrae and a disc, with sliders
   Disc colours are compressive stress from beam theory: P/A + M*y/I.
   It is a schematic for illustration, not patient data.
   ========================================================================== */
const SPINE = {
  halfWidth: 25, halfDepth: 18,     // vertebral body, mm
  bodyHeight: 28, discHeight: 11,   // mm
  maxStress: 2,                     // top of the colour scale, MPa
  bendPerNm: 1.3                    // drawn rotation per Nm, degrees (exaggerated)
};

(() => {
  const { halfWidth: A, halfDepth: B, bodyHeight: BH, discHeight: DH } = SPINE;
  const AREA = Math.PI * A * B * 0.85, INERTIA = Math.PI / 4 * A * B ** 3 * 0.75;
  const RAD = Math.PI / 180;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Geometry: x = side, y = up, z = front ----------------------------------- */
  const quads = [];
  const quad = (list, a, b, c, d) => {
    const uv = [[0, 0], [1, 0], [1, 1], [0, 1]], p = [a, b, c, d];
    for (const i of [0, 1, 2, 0, 2, 3]) list.push(...p[i], ...uv[i]);
  };
  const outline = (phi, k) => {
    const z = Math.sin(phi);
    return [A * k * Math.cos(phi), (z > 0 ? B * z : B * 0.72 * z + 3.5 * Math.max(0, -z - 0.6)) * k];
  };
  function ringSurface(list, rings, seg, make) {
    for (let r = 0; r < rings - 1; r++) for (let s = 0; s < seg; s++) {
      const p = (i, j) => make(i / (rings - 1), 2 * Math.PI * j / seg);
      quad(list, p(r, s), p(r, s + 1), p(r + 1, s + 1), p(r + 1, s));
    }
  }
  // a tube through points [x, y, z, radius side-to-side, radius up-down]
  function tube(list, pts, seg = 10) {
    const rings = pts.map((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      let t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const tl = Math.hypot(...t); t = t.map(v => v / tl);
      const ref = Math.abs(t[1]) > 0.85 ? [0, 0, 1] : [0, 1, 0];
      let u = [t[1] * ref[2] - t[2] * ref[1], t[2] * ref[0] - t[0] * ref[2], t[0] * ref[1] - t[1] * ref[0]];
      const ul = Math.hypot(...u); u = u.map(v => v / ul);
      const v = [u[1] * t[2] - u[2] * t[1], u[2] * t[0] - u[0] * t[2], u[0] * t[1] - u[1] * t[0]];
      return s => { const c = Math.cos(2 * Math.PI * s / seg) * p[3], d = Math.sin(2 * Math.PI * s / seg) * p[4];
        return [p[0] + u[0] * c + v[0] * d, p[1] + u[1] * c + v[1] * d, p[2] + u[2] * c + v[2] * d, -1]; };
    });
    for (let r = 0; r < rings.length - 1; r++) for (let s = 0; s < seg; s++)
      quad(list, rings[r](s), rings[r](s + 1), rings[r + 1](s + 1), rings[r + 1](s));
    const e = pts[pts.length - 1], cap = [e[0], e[1], e[2], -1], last = rings[rings.length - 1];
    for (let s = 0; s < seg; s++) quad(list, last(s), last(s + 1), cap, cap);
  }

  const bone = [];
  const waist = t => 1 - 0.13 * Math.sin(Math.PI * t) ** 1.3;
  ringSurface(bone, 7, 28, (t, phi) => { const [x, z] = outline(phi, waist(t)); return [x, (t - 0.5) * BH, z, -1]; });
  for (const side of [-1, 1]) ringSurface(bone, 4, 28, (t, phi) => {
    const [x, z] = outline(phi, Math.max(0.001, 1 - t)); return [x, side * (BH / 2 - 1.4 * Math.min(1, t * 1.6)), z, -1]; });
  for (const s of [-1, 1]) {
    tube(bone, [[13 * s, 6, -8, 5, 6], [16 * s, 5, -19, 4.5, 6.5], [14 * s, 2, -28, 4, 8], [7 * s, -1, -35, 3.6, 9], [0, -3, -39, 3.4, 9]]);   // arch
    tube(bone, [[15 * s, 5, -19, 5, 5], [27 * s, 6, -23, 3.4, 4.6], [39 * s, 8, -27, 2.8, 4.2], [43 * s, 8, -28, 1.6, 2.6]]);                 // transverse process
    tube(bone, [[16 * s, 3, -23, 5, 5], [18 * s, 13, -25, 5, 4.4], [18 * s, 21, -26, 4, 3.4], [18 * s, 24, -26, 2, 1.8]]);                  // upper facet
    tube(bone, [[12 * s, 0, -31, 4.6, 5], [13 * s, -11, -33, 5, 4.2], [13 * s, -19, -33, 4.4, 3.6], [13 * s, -22, -33, 2, 1.8]]);            // lower facet
  }
  tube(bone, [[0, -3, -36, 4, 8], [0, -5, -44, 3, 8.4], [0, -8, -53, 2.8, 8.6], [0, -11, -61, 3.2, 7], [0, -12, -64, 1.6, 3.6]]);              // spinous process

  const disc = [];
  const bulge = t => 0.97 + 0.07 * Math.sin(Math.PI * t);
  ringSurface(disc, 5, 28, (t, phi) => { const [x, z] = outline(phi, bulge(t)); return [x, 0, z, t]; });

  /* Shaders ---------------------------------------------------------------- */
  const VERT = `#version 300 es
  in vec4 aPos; in vec2 aUv;
  uniform mat4 uLow, uUp, uView; uniform float uHalf;
  out vec3 vP; out vec2 vUv; out float vZ; out float vDisc;
  void main() {
    vec4 w;
    if (aPos.w < 0.0) { w = uLow * vec4(aPos.xyz, 1.0); vDisc = 0.0; }
    else { w = mix(uLow * vec4(aPos.x, uHalf, aPos.z, 1.0), uUp * vec4(aPos.x, -uHalf, aPos.z, 1.0), aPos.w); vDisc = 1.0; }
    vec4 v = uView * w; vP = v.xyz; vUv = aUv; vZ = aPos.z;
    gl_Position = vec4(v.xy, v.z * -0.001, 1.0 - v.z * 0.22);
  }`;
  const FRAG = `#version 300 es
  precision highp float;
  in vec3 vP; in vec2 vUv; in float vZ; in float vDisc;
  uniform vec3 uBone, uShade, uLine, uBands[9]; uniform vec4 uLoad; out vec4 o;
  void main() {
    vec3 n = normalize(cross(dFdx(vP), dFdy(vP)));
    if (n.z < 0.0) n = -n;
    float key = max(0.0, dot(n, normalize(vec3(0.55, 0.6, 0.75)))), rim = pow(1.0 - n.z, 2.0);
    vec3 c = mix(uShade, uBone, clamp(0.16 + 0.95 * key, 0.0, 1.0)) + rim * 0.06;
    if (vDisc > 0.5) {
      float s = uLoad.x + uLoad.y * vZ;
      int b = int(clamp(floor(s / uLoad.z * 9.0), 0.0, 8.0));
      c = uBands[b] * (0.72 + 0.4 * key);
    }
    vec2 e = min(vUv, 1.0 - vUv) / fwidth(vUv);
    float l = 1.0 - smoothstep(0.0, 1.1, min(e.x, e.y));
    o = vec4(mix(c, uLine, l * uLoad.w), 1.0);
  }`;

  const mul = (a, b) => { const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
    return o; };
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const BANDS = ['#2140b4', '#1f74d1', '#18a3cc', '#1fb792', '#66c558', '#b9d23a', '#f3cf2b', '#f3982a', '#de4526'].flatMap(hex);

  /* One view = one canvas --------------------------------------------------- */
  function spineView(canvas, opt) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: true });
    if (!gl) { canvas.classList.add('no-webgl'); return null; }
    const prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog); gl.useProgram(prog);
    const U = {}; for (const n of ['uLow', 'uUp', 'uView', 'uHalf', 'uBone', 'uShade', 'uLine', 'uBands', 'uLoad']) U[n] = gl.getUniformLocation(prog, n);
    const mesh = data => {
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      for (const [name, size, off] of [['aPos', 4, 0], ['aUv', 2, 16]]) {
        const l = gl.getAttribLocation(prog, name); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, 24, off);
      }
      return { vao, n: data.length / 6 };
    };
    const boneMesh = mesh(bone), discMesh = mesh(disc);
    gl.enable(gl.DEPTH_TEST);
    gl.uniform3fv(U.uBands, BANDS); gl.uniform1f(U.uHalf, BH / 2);

    const v = { yaw: opt.yaw, pitch: opt.pitch, moment: 0, load: 400, visible: true, colors() {
      const css = getComputedStyle(document.documentElement);
      for (const [u, n] of [['uBone', '--bone'], ['uShade', '--bone-shade'], ['uLine', '--bone-line']]) gl.uniform3fv(U[u], hex(css.getPropertyValue(n).trim()));
    }, draw() {
      const dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
      if (!w || !h) return;
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      // stack the levels from the bottom up
      const mats = []; let y = 0, z = 0;
      const bend = v.moment * SPINE.bendPerNm * (opt.bend || 1);
      for (let i = 0; i < opt.levels; i++) {
        const a = (opt.curve(i) + bend * (i - (opt.levels - 1) / 2)) * RAD, k = opt.scale(i), up = [Math.cos(a), Math.sin(a)];
        if (i) { y += up[0] * (BH / 2 + DH / 2) * k; z += up[1] * (BH / 2 + DH / 2) * k; }
        mats.push(new Float32Array([k, 0, 0, 0, 0, k * up[0], k * up[1], 0, 0, -k * up[1], k * up[0], 0, 0, y, z, 1]));
        y += up[0] * (BH / 2 + DH / 2) * k; z += up[1] * (BH / 2 + DH / 2) * k;
      }
      const m = mats[0], t = mats[mats.length - 1], cy = (m[13] + t[13]) / 2, cz = (m[14] + t[14]) / 2 + opt.shiftZ;
      const s = Math.min(2 / opt.tall, 2 / opt.wide * w / h);
      const c = Math.cos(v.yaw), n = Math.sin(v.yaw), p = Math.cos(v.pitch), q = Math.sin(v.pitch);
      const rotY = [c, 0, -n, 0, 0, 1, 0, 0, n, 0, c, 0, 0, 0, 0, 1], rotX = [1, 0, 0, 0, 0, p, q, 0, 0, -q, p, 0, 0, 0, 0, 1];
      const scale = [s * h / w, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1], move = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, -cy, -cz, 1];
      gl.uniformMatrix4fv(U.uView, false, mul(scale, mul(rotX, mul(rotY, move))));
      gl.uniform4f(U.uLoad, v.load / AREA, v.moment * 1000 / INERTIA, SPINE.maxStress, opt.line);
      for (let i = 0; i < mats.length; i++) {
        gl.uniformMatrix4fv(U.uLow, false, mats[i]); gl.uniformMatrix4fv(U.uUp, false, mats[Math.min(i + 1, mats.length - 1)]);
        gl.bindVertexArray(boneMesh.vao); gl.drawArrays(gl.TRIANGLES, 0, boneMesh.n);
        if (i < mats.length - 1) { gl.bindVertexArray(discMesh.vao); gl.drawArrays(gl.TRIANGLES, 0, discMesh.n); }
      }
    } };
    v.colors();
    document.addEventListener('themechange', () => { v.colors(); v.draw(); });
    new IntersectionObserver(e => { v.visible = e[0].isIntersecting; }).observe(canvas);
    new ResizeObserver(() => v.draw()).observe(canvas);

    // drag to turn
    let drag = null;
    canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; v.held = true; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => {
      if (!drag) return;
      v.yaw += (e.clientX - drag.x) * 0.009;
      if (e.pointerType === 'mouse') v.pitch = Math.max(-0.5, Math.min(0.7, v.pitch + (e.clientY - drag.y) * 0.005));
      drag = { x: e.clientX, y: e.clientY }; v.draw();
    });
    for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => { drag = null; v.held = false; });

    // the "360 view" button: press for one full turn, arrow keys for small steps
    const button = canvas.parentElement.querySelector('.view-360');
    let spinning = false;
    if (button) {
      button.addEventListener('click', () => {
        if (still) { v.yaw += Math.PI / 4; v.draw(); return; }
        if (spinning) return;
        spinning = v.held = true;
        const t0 = performance.now(); let done = 0;
        requestAnimationFrame(function turn(t) {
          const f = Math.max(0, Math.min(1, (t - t0) / 2200)), e = f * f * (3 - 2 * f);
          v.yaw += (e - done) * 2 * Math.PI; done = e; v.draw();
          if (f < 1) requestAnimationFrame(turn); else spinning = v.held = false;
        });
      });
      button.addEventListener('keydown', e => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault(); v.yaw += e.key === 'ArrowRight' ? 0.2 : -0.2; v.draw();
      });
    }
    return v;
  }


  /* Top of the page */
  const heroCanvas = document.querySelector('.spine-hero');
  const hero = heroCanvas && spineView(heroCanvas, {
    levels: 9, yaw: 0.95, pitch: 0.06, tall: 262, wide: 176, shiftZ: -16, line: 0.34, bend: 0.4,
    scale: i => 1 - 0.035 * i, curve: i => (i < 5 ? 17 - 6.5 * i : -9 + 5 * (i - 4))
  });
  if (hero && !still) {
    let prev = 0;
    (function loop(t) {
      const dt = Math.min(50, t - prev); prev = t;
      if (hero.visible && !document.hidden) {
        if (!hero.held) hero.yaw += dt * 0.00022;
        hero.moment = 5 * Math.sin(t * 0.0007); hero.load = 800;
        hero.draw();
      }
      requestAnimationFrame(loop);
    })(0);
  } else if (hero) { hero.moment = 1; hero.draw(); }

  /* Segment with sliders */
  const box = document.querySelector('.spine-demo');
  const seg = box && spineView(box.querySelector('canvas'), {
    levels: 2, yaw: 1.05, pitch: 0.2, tall: 112, wide: 128, shiftZ: -20, line: 0.4, scale: () => 1, curve: i => 4 - 8 * i
  });
  if (seg) {
    const bend = box.querySelector('#spine-bend'), load = box.querySelector('#spine-load'), out = box.querySelector('.model-readout');
    const say = s => `${Math.abs(s).toFixed(1)} MPa in ${s >= 0 ? 'compression' : 'tension'}`;
    const update = () => {
      seg.moment = Number(bend.value); seg.load = Number(load.value);
      const p = seg.load / AREA, k = seg.moment * 1000 / INERTIA;
      out.textContent = `Front of the disc: ${say(p + k * B)}. Back: ${say(p - k * B * 0.72)}.`;
      seg.draw();
    };
    bend.addEventListener('input', update); load.addEventListener('input', update);
    update();
  }
})();
