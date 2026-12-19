
// ======================================================================
//  A small oil studio, written from scratch: linen, ground, a loaded
//  bristle brush (and a knife), wet pickup, drying, raking light.
// ======================================================================
const W = CANVAS_W, H = CANVAS_H, N = W * H;

// ---------- seeded randomness -------------------------------------------
function makeRng(seed) {
  let a = (0x9E3779B9 ^ seed) >>> 0, b = (0x243F6A88 + seed * 7) >>> 0,
      c = (0xB7E15162 ^ Math.imul(seed, 13)) >>> 0, d = Math.imul(seed, 0x85EBCA6B) >>> 0;
  const r = function () {
    a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
    let t = (a + b) | 0; a = b ^ (b >>> 9); b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11); d = (d + 1) | 0; t = (t + d) | 0; c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
  for (let i = 0; i < 24; i++) r();
  r.range = (lo, hi) => lo + (hi - lo) * r();
  r.gauss = () => { let s = 0; for (let i = 0; i < 4; i++) s += r(); return (s - 2) * 1.732; };
  r.pick = (arr) => arr[Math.floor(r() * arr.length) % arr.length];
  r.int = (n) => Math.floor(r() * n) % n;
  return r;
}
function hash2(x, y, s) {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(s | 0, 0x9E3779B1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const fx = x - xi, fy = y - yi;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
function fbm(x, y, s, oct) {
  let sum = 0, amp = 1, tot = 0, f = 1;
  for (let o = 0; o < oct; o++) { sum += amp * vnoise(x * f, y * f, s + o * 101); tot += amp; amp *= 0.5; f *= 2.03; }
  return sum / tot;
}
function noise1(n, step, rng) { // smooth 1-D noise array, about unit spread, zero mean
  const k = Math.max(2, Math.ceil(n / step) + 3), raw = new Float32Array(k);
  for (let i = 0; i < k; i++) raw[i] = rng() * 2 - 1;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const f = i / step, j = Math.floor(f), t = f - j, u = t * t * (3 - 2 * t);
    out[i] = (raw[j] * (1 - u) + raw[j + 1] * u) * 1.7;
  }
  return out;
}
const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
function sstep(a, b, x) { let t = (x - a) / (b - a); t = t < 0 ? 0 : (t > 1 ? 1 : t); return t * t * (3 - 2 * t); }

// ---------- colour ------------------------------------------------------
function s2l(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
function l2s(c) { c = c < 0 ? 0 : c; return c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055; }
function lin(rgb) { return [s2l(rgb[0]), s2l(rgb[1]), s2l(rgb[2])]; }
function hex(h) { const v = parseInt(h.slice(1), 16); return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255]; }
// Kubelka-Munk single-constant mixing of opaque paints (linear reflectance)
function kmK(R) { R = R < 0.004 ? 0.004 : (R > 0.996 ? 0.996 : R); return (1 - R) * (1 - R) / (2 * R); }
function kmR(k) { return 1 + k - Math.sqrt(k * k + 2 * k); }
function kmMix(a, b, t) { // a, b linear rgb, t share of b
  return [kmR(kmK(a[0]) * (1 - t) + kmK(b[0]) * t), kmR(kmK(a[1]) * (1 - t) + kmK(b[1]) * t), kmR(kmK(a[2]) * (1 - t) + kmK(b[2]) * t)];
}
// a painter's mix: K-M with a little optical (linear) mixing so tints keep chroma
function pmix(a, b, t) { const k = kmMix(a, b, t); return [lerp(k[0], lerp(a[0], b[0], t), 0.3), lerp(k[1], lerp(a[1], b[1], t), 0.3), lerp(k[2], lerp(a[2], b[2], t), 0.3)]; }
function scale3(a, f) { return [a[0] * f, a[1] * f, a[2] * f]; }

// ---------- the canvas ----------------------------------------------------
const CR = new Float32Array(N), CG = new Float32Array(N), CB = new Float32Array(N);  // linear film colour
const HT = new Float32Array(N);    // paint height
const HB = new Float32Array(N);    // local mean height (refreshed at drying)
const WET = new Float32Array(N);   // wetness 0..1
const GRAIN = new Float32Array(N); // linen weave height 0..1
const OWN = new Int32Array(N);     // last stroke that claimed a pixel
const SR = new Float32Array(N), SG = new Float32Array(N), SB = new Float32Array(N), SW = new Float32Array(N); // snapshot
let SID = 0;

function makeLinen(seed, pitch) {
  const rng = makeRng(seed);
  function threads(n) {
    const e = [], th = [];
    let p = -rng() * pitch;
    while (p < n + 3 * pitch) { e.push(p); th.push(clamp(1 + 0.35 * rng.gauss(), 0.5, 1.6)); p += pitch * (0.55 + 0.9 * rng()); }
    return { e, th };
  }
  const TX = threads(W + 8), TY = threads(H + 8);
  const wanderX = noise1(H, pitch * 6, rng), wanderY = noise1(W, pitch * 6, rng);
  function locate(T, v) { // binary search
    let lo = 0, hi = T.e.length - 2;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (T.e[m] <= v) lo = m; else hi = m - 1; }
    const f = clamp((v - T.e[lo]) / (T.e[lo + 1] - T.e[lo]), 0, 1);
    return [lo, f, T.th[lo]];
  }
  for (let y = 0; y < H; y++) {
    const wx = wanderX[y] * 0.45 * pitch;
    for (let x = 0; x < W; x++) {
      const [ix, fx, tx] = locate(TX, x + 4 + wx);
      const [iy, fy, ty] = locate(TY, y + 4 + wanderY[x] * 0.45 * pitch);
      const cx = Math.sin(Math.PI * fx), cy = Math.sin(Math.PI * fy);
      const over = ((ix + iy) & 1) === 0;
      const g = over ? Math.pow(cx, 0.6) * (0.55 + 0.45 * cy) * tx : Math.pow(cy, 0.6) * (0.55 + 0.45 * cx) * ty;
      const slub = Math.max(0, vnoise(x / (pitch * 3), y / (pitch * 9), seed + 5) - 0.78) * 2.2;
      GRAIN[y * W + x] = clamp(g * 0.75 + slub + 0.2 * (vnoise(x / 1.7, y / 1.7, seed + 2) - 0.5), 0, 1.3);
    }
  }
}

// a toned ground rubbed thin over white priming: uneven, warm
function ground(col, seed, var_) {
  const c = lin(col);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    const n = fbm(x / 260, y / 260, seed, 4) - 0.5, rub = vnoise(x / 9, y / 70, seed + 9) - 0.5;
    const f = (0.9 + 0.16 * GRAIN[i]) * (1 + var_ * (n * 0.9 + rub * 0.3));
    CR[i] = c[0] * f; CG[i] = c[1] * f; CB[i] = c[2] * f;
    HT[i] = 0; WET[i] = 0; HB[i] = 0;
  }
}

function boxBlur(src, dst, r, tmp) {
  // separable box blur, run twice (approx gaussian)
  for (let pass = 0; pass < 2; pass++) {
    const a = pass === 0 ? src : dst;
    for (let y = 0; y < H; y++) {
      let acc = 0; const o = y * W;
      for (let x = -r; x <= r; x++) acc += a[o + clamp(x, 0, W - 1)];
      for (let x = 0; x < W; x++) {
        tmp[o + x] = acc / (2 * r + 1);
        acc += a[o + Math.min(x + r + 1, W - 1)] - a[o + Math.max(x - r, 0)];
      }
    }
    for (let x = 0; x < W; x++) {
      let acc = 0;
      for (let y = -r; y <= r; y++) acc += tmp[clamp(y, 0, H - 1) * W + x];
      for (let y = 0; y < H; y++) {
        dst[y * W + x] = acc / (2 * r + 1);
        acc += tmp[Math.min(y + r + 1, H - 1) * W + x] - tmp[Math.max(y - r, 0) * W + x];
      }
    }
  }
}
const TMP = new Float32Array(N);
function dryCanvas(keep) { // the film sets: no more pickup; refresh the local mean height
  const k = keep || 0;
  for (let i = 0; i < N; i++) WET[i] *= k;
  boxBlur(HT, HB, 4, TMP);
}

// ---------- path -----------------------------------------------------------
function catmull(pts, step) {
  const out = [];
  const P = pts.length === 1 ? [pts[0], [pts[0][0] + 0.5, pts[0][1]]] : pts;
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(i - 1, 0)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(i + 2, P.length - 1)];
    const seg = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const k = Math.max(2, Math.ceil(seg / (step * 0.5)));
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(P[P.length - 1]);
  // resample by arc length
  const cum = [0];
  for (let i = 1; i < out.length; i++) cum.push(cum[i - 1] + Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]));
  const L = Math.max(cum[cum.length - 1], 0.5);
  const n = Math.max(3, Math.ceil(L / step) + 1);
  const X = new Float32Array(n), Y = new Float32Array(n);
  let k = 0;
  for (let i = 0; i < n; i++) {
    const s = L * i / (n - 1);
    while (k < cum.length - 2 && cum[k + 1] < s) k++;
    const d = cum[k + 1] - cum[k], t = d > 1e-9 ? (s - cum[k]) / d : 0;
    const a = out[k], b = out[Math.min(k + 1, out.length - 1)];
    X[i] = a[0] + (b[0] - a[0]) * t; Y[i] = a[1] + (b[1] - a[1]) * t;
  }
  return { X, Y, L, n, ds: L / (n - 1) };
}

// ---------- the stroke -------------------------------------------------------
// scratch pixel list
let PL_cap = 1 << 20;
let PL_i = new Int32Array(PL_cap), PL_s = new Float32Array(PL_cap), PL_u = new Float32Array(PL_cap);
let PL_n = 0;
function plPush(i, s, u) {
  if (PL_n >= PL_cap) {
    PL_cap *= 2;
    const a = new Int32Array(PL_cap); a.set(PL_i); PL_i = a;
    const b = new Float32Array(PL_cap); b.set(PL_s); PL_s = b;
    const c = new Float32Array(PL_cap); c.set(PL_u); PL_u = c;
  }
  PL_i[PL_n] = i; PL_s[PL_n] = s; PL_u[PL_n] = u; PL_n++;
}
function rasterTri(ax, ay, as, au, bx, by, bs, bu, cx, cy, cs, cu, sid, clip) {
  let x0 = Math.floor(Math.min(ax, bx, cx)), x1 = Math.ceil(Math.max(ax, bx, cx));
  let y0 = Math.floor(Math.min(ay, by, cy)), y1 = Math.ceil(Math.max(ay, by, cy));
  if (x0 < clip[0]) x0 = clip[0]; if (y0 < clip[1]) y0 = clip[1];
  if (x1 > clip[2]) x1 = clip[2]; if (y1 > clip[3]) y1 = clip[3];
  const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  if (Math.abs(area) < 1e-7) return;
  const ia = 1 / area, eps = -1e-3;
  for (let y = y0; y < y1; y++) {
    const py = y + 0.5;
    for (let x = x0; x < x1; x++) {
      const px = x + 0.5;
      const w0 = ((bx - px) * (cy - py) - (by - py) * (cx - px)) * ia;
      if (w0 < eps) continue;
      const w1 = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) * ia;
      if (w1 < eps) continue;
      const w2 = 1 - w0 - w1;
      if (w2 < eps) continue;
      const idx = y * W + x;
      if (OWN[idx] === sid) continue;
      OWN[idx] = sid;
      plPush(idx, w0 * as + w1 * bs + w2 * cs, w0 * au + w1 * bu + w2 * cu);
    }
  }
}

const BR = makeRng(777); // the hand's own randomness (stroke-level)
function headShape(shape, u) {
  const au = Math.abs(u);
  if (shape === 'flat' || shape === 'knife') return 0.03 * Math.pow(au, 6);
  if (shape === 'filbert') return 0.3 * au * au;
  return 0.5 * (1 - Math.sqrt(Math.max(0, 1 - au * au))); // round
}

/*  stroke(o):
    path   control points [[x,y],...]
    w      brush width px
    col    linear rgb; col2 (opt) second paint loaded in clumps, mix2 share
    load   paint on the brush (0.1 starved .. 1.4 heavy)
    press  pressure (0.3 light .. 1.2 hard); pressure profile via o.pr [array]
    reach  how far a load runs, in brush widths
    shape  'flat' | 'filbert' | 'round' | 'knife'
    end    'stop' | 'lift' | 'flick'
    start  'press' | 'glide'
    relief height scale; pickup 0..1; smear in widths; dry adds breakup
    mask   optional (idx)=>0..1 clip
*/
function stroke(o) {
  const sid = ++SID;
  const rng = BR;
  const w = o.w;
  const shape = o.shape || 'filbert';
  const knife = shape === 'knife';
  // the hand: a little lateral wander (not for the knife)
  const path = catmull(o.path, 1.0);
  const n = path.n, X = path.X, Y = path.Y, L = path.L, ds = path.ds;
  if (L < 0.8) return;
  const TX = new Float32Array(n), TY = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.max(i - 2, 0), b = Math.min(i + 2, n - 1);
    let tx = X[b] - X[a], ty = Y[b] - Y[a];
    const m = Math.hypot(tx, ty) || 1; TX[i] = tx / m; TY[i] = ty / m;
  }
  const wob = o.wobble === undefined ? 0.06 : o.wobble;
  if (wob > 0 && !knife) {
    const wn = noise1(n, Math.max(6, 2.5 * w / ds), rng);
    for (let i = 0; i < n; i++) { X[i] += -TY[i] * wn[i] * wob * w; Y[i] += TX[i] * wn[i] * wob * w; }
  }
  // pressure & width profile along the path
  const end = o.end || 'stop', start = o.start || 'press';
  const press = o.press === undefined ? 0.8 : o.press;
  const PR = new Float32Array(n), HW = new Float32Array(n);
  const pn = noise1(n, Math.max(4, 1.8 * w / ds), rng);
  const tl = end === 'flick' ? clamp(o.tail || 0.55, 0.1, 0.9) : (end === 'lift' ? clamp(o.tail || 0.35, 0.05, 0.9) : 0);
  for (let i = 0; i < n; i++) {
    const s = i * ds, t = s / L;
    let p = press;
    if (o.pr) { const f = t * (o.pr.length - 1), j = Math.min(Math.floor(f), o.pr.length - 2); p *= lerp(o.pr[j], o.pr[j + 1], f - j); }
    if (start === 'press' && !knife) p *= 0.75 + 0.25 * sstep(0, 0.35 * w, s);
    let wf = 1 + (knife ? 0.015 : 0.12) * pn[i];
    if (tl > 0) {
      const e = sstep(1 - tl, 1, t);
      if (end === 'flick') { wf *= 1 - 0.93 * Math.pow(e, 0.8); p *= 1 - 0.75 * e; }
      else { wf *= 1 - 0.55 * e; p *= 1 - 0.6 * e; }
    }
    PR[i] = p;
    const splay = knife ? 1 : 1 + 0.22 * (Math.min(p, 1.3) - 0.7);
    HW[i] = 0.5 * w * wf * splay * (o.widths ? o.widths(t) : 1);
  }
  // per-bristle properties (clumps of bristles across the head)
  const NB = knife ? 24 : Math.max(5, Math.round(w / 1.7));
  const HOLD = new Float32Array(NB), GROOVE = new Float32Array(NB), RS = new Float32Array(NB), RE = new Float32Array(NB);
  const PCK = new Float32Array(NB), BRr = new Float32Array(NB), BRg = new Float32Array(NB), BRb = new Float32Array(NB);
  const clumpN = noise1(NB, Math.max(1.5, NB / 6), rng), grooveN = noise1(NB, knife ? 6 : 1.6, rng), mixN = noise1(NB, Math.max(1.2, NB / 7), rng);
  const col = o.col, col2 = o.col2 || o.col, mix2 = o.col2 ? (o.mix2 === undefined ? 0.35 : o.mix2) : 0;
  const vj = o.vjit === undefined ? 0.035 : o.vjit;
  for (let b = 0; b < NB; b++) {
    const ub = NB > 1 ? (b / (NB - 1)) * 2 - 1 : 0, au = Math.abs(ub);
    const belly = shape === 'round' ? Math.sqrt(Math.max(0.08, 1 - au * au)) : (shape === 'filbert' ? 1 - 0.3 * au * au : 1 - 0.1 * Math.pow(au, 4));
    HOLD[b] = clamp(belly * (1 + (knife ? 0.05 : 0.2) * clumpN[b]), 0.25, 1.5);
    GROOVE[b] = clamp(1 + (knife ? 0.08 : 0.3) * grooveN[b] + (knife ? 0.04 * (rng() - 0.5) : 0.38 * (rng() - 0.5)), 0.35, 1.8);
    RS[b] = rng() * (knife ? 0.05 : 0.22);
    RE[b] = knife ? rng() * 0.06 : Math.pow(rng(), 1.5) * (end === 'stop' ? 0.25 : 0.7);
    PCK[b] = clamp(0.45 + 0.5 * grooveN[(b + 3) % NB] + 0.5 * (rng() - 0.5), 0, 1);
    let m = clamp(mix2 + 1.1 * Math.min(mix2, 1 - mix2) * mixN[b], 0, 1);
    let c = m > 0 ? pmix(col, col2, m) : col;
    const v = 1 + 1.3 * vj * (rng() * 2 - 1) + (knife ? 0 : 0.6 * vj * grooveN[b]);
    BRr[b] = c[0] * v; BRg[b] = c[1] * v; BRb[b] = c[2] * v;
  }
  // edges along the stroke
  const eStep = Math.max(3, 0.7 * w / ds);
  const EL = noise1(n, eStep, rng), ER = noise1(n, eStep, rng);
  const EL2 = noise1(n, Math.max(2, 0.22 * w / ds), rng), ER2 = noise1(n, Math.max(2, 0.22 * w / ds), rng);
  const WARP = noise1(NB + 4, 2.2, rng);
  const hAng = knife ? rng.gauss() * 0.25 : rng.gauss() * (shape === 'flat' ? 0.4 : 0.25);
  const eAng = rng.gauss() * (end === 'stop' ? 0.35 : 0.2);
  const th0 = Math.abs(Math.tan(hAng)), te0 = Math.abs(Math.tan(eAng)), thS = Math.tan(hAng), teS = Math.tan(eAng);
  const seedC = (rng() * 1e6) | 0;
  const eAmp = knife ? 0.012 : (o.edgeJag === undefined ? 0.06 : o.edgeJag);
  // ribbon footprint
  const clip = o.clip || [0, 0, W, H];
  PL_n = 0;
  const ext = 1.22;
  for (let i = 0; i < n - 1; i++) {
    const j = i + 1;
    const nxi = -TY[i], nyi = TX[i], nxj = -TY[j], nyj = TX[j];
    const hi = HW[i] * ext + 1.2, hj = HW[j] * ext + 1.2;
    const ui = hi / Math.max(HW[i], 0.3), uj = hj / Math.max(HW[j], 0.3);
    const Lx0 = X[i] + nxi * hi, Ly0 = Y[i] + nyi * hi, Rx0 = X[i] - nxi * hi, Ry0 = Y[i] - nyi * hi;
    const Lx1 = X[j] + nxj * hj, Ly1 = Y[j] + nyj * hj, Rx1 = X[j] - nxj * hj, Ry1 = Y[j] - nyj * hj;
    const si = i * ds, sj = j * ds;
    rasterTri(Lx0, Ly0, si, ui, Rx0, Ry0, si, -ui, Rx1, Ry1, sj, -uj, sid, clip);
    rasterTri(Lx0, Ly0, si, ui, Rx1, Ry1, sj, -uj, Lx1, Ly1, sj, uj, sid, clip);
  }
  // round the start a touch beyond s=0 is not needed: the head shape trims inward.
  // snapshot under the footprint
  for (let k = 0; k < PL_n; k++) { const i = PL_i[k]; SR[i] = CR[i]; SG[i] = CG[i]; SB[i] = CB[i]; SW[i] = WET[i]; }

  const load = o.load === undefined ? 0.9 : o.load;
  const reachPx = (o.reach === undefined ? 6 : o.reach) * w * (1 + 1.4 * clamp(1 - (o.load === undefined ? 0.9 : o.load), 0, 1));
  const dry = o.dry || 0;
  const relief = o.relief === undefined ? 1 : o.relief;
  const pickup = o.pickup === undefined ? 0.35 : o.pickup;
  const smear = (o.smear === undefined ? 0.6 : o.smear) * w;
  const ridge = o.ridge === undefined ? (knife ? 0.9 : 0.45) : o.ridge;
  const blob = o.blob === undefined ? (start === 'press' ? 0.35 : 0) : o.blob;
  const lip = o.lip === undefined ? (end === 'stop' ? (knife ? 0.6 : 0.3) : 0.05) : o.lip;
  const tooth = o.tooth === undefined ? 1 : o.tooth;
  const opa = o.opacity === undefined ? 1 : o.opacity;
  const thickness = o.thick === undefined ? 1 : o.thick;
  const streakL = Math.max(4, (knife ? 3.0 : 1.4) * w);
  const seedA = (rng() * 1e6) | 0;
  const mask = o.mask || null;
  const scrape = o.scrape === undefined ? (knife ? 0.7 : 0.35) : o.scrape;
  const hs = headShape(shape, 0); // unused baseline
  const tailShape = end === 'stop' ? (shape === 'filbert' ? 0.18 : (shape === 'round' ? 0.35 : 0.02)) : 0.05;

  for (let k = 0; k < PL_n; k++) {
    const idx = PL_i[k], s = PL_s[k], u = PL_u[k];
    let j = Math.round(s / ds); j = j < 0 ? 0 : (j > n - 1 ? n - 1 : j);
    const hw = HW[j], pr = PR[j];
    const au = Math.abs(u), uc = u < -1 ? -1 : (u > 1 ? 1 : u);
    // side edge, wavering
    const tj = j / (n - 1);
    const edge = 1 + eAmp * (u > 0 ? EL[j] : ER[j]) + (knife ? 0.004 : 0.022 + 0.05 * (tl > 0 ? sstep(1 - tl, 1, tj) : 0)) * (u > 0 ? EL2[j] : ER2[j]);
    const soft = (knife ? 0.45 : 0.7) / Math.max(hw, 0.5);
    let cs = 1 - sstep(edge - soft, edge + soft, au);
    if (cs <= 0) continue;
    // bristle
    let bf = (uc + 1) * 0.5 * (NB - 1);
    if (!knife) { const wq = bf + 1, wi = Math.floor(wq), wt = wq - wi; bf = clamp(bf + 0.55 * (WARP[wi] * (1 - wt) + WARP[wi + 1] * wt), 0, NB - 1); }
    let bi = Math.floor(bf); if (bi > NB - 2) bi = NB - 2; if (bi < 0) bi = 0;
    let fr = bf - bi; fr = fr * fr * (3 - 2 * fr);
    const b1 = bi + 1;
    const hold = HOLD[bi] + (HOLD[b1] - HOLD[bi]) * fr;
    const groove = GROOVE[bi] + (GROOVE[b1] - GROOVE[bi]) * fr;
    // ragged head and tail
    const s0 = headShape(shape, uc) * w + (RS[bi] + (RS[b1] - RS[bi]) * fr) * w * 0.5 + (th0 + thS * uc) * hw;
    const s1 = L - tailShape * uc * uc * w - (RE[bi] + (RE[b1] - RE[bi]) * fr) * w * (end === 'stop' ? 0.35 : 0.9) - (te0 + teS * uc) * hw * (end === 'stop' ? 1 : 0.4);
    if (s1 <= s0) continue;
    const ca = sstep(s0 - 0.6, s0 + 0.8, s) * (1 - sstep(s1 - 0.8, s1 + 0.6, s));
    if (ca <= 0) continue;
    const sd = s > s0 ? s - s0 : 0;
    const ld = load * hold * Math.exp(-sd / (reachPx * (0.75 + 0.35 * hold)));
    const pp = 0.45 + 0.55 * Math.min(pr, 1.3);
    // where the paint catches: tooth, ridges of older paint, streaks along the pull
    const h = HT[idx], rel = h - HB[idx];
    const g = GRAIN[idx];
    const streak = vnoise(s / streakL, bf * (knife ? 0.35 : 0.55), seedA) - 0.5;
    const fine = vnoise(s / 3.1, bf * 1.7, seedA + 3) - 0.5;
    const streak2 = vnoise(s / (streakL * 0.45), bf * 1.3, seedA + 7) - 0.5;
    const catchv = tooth * 0.22 * g * Math.exp(-h * 3) + (2.6 + 2.5 * (1 - pp)) * clamp(rel, -0.12, 0.22) + 0.55 * streak + 0.32 * streak2 + 0.07 * fine;
    const thr = 0.95 - 1.55 * ld * pp + dry;
    let cov = sstep(-0.09, 0.09, catchv - thr + 0.25);
    cov *= cs * ca;
    if (mask) cov *= mask(idx);
    if (cov < 0.004) continue;
    // paint on the bristle, dirtied by what it picks up behind it
    let pr_ = BRr[bi] + (BRr[b1] - BRr[bi]) * fr, pg_ = BRg[bi] + (BRg[b1] - BRg[bi]) * fr, pb_ = BRb[bi] + (BRb[b1] - BRb[bi]) * fr;
    if (!knife) {
      const vv = 1 + 2.2 * vj * (vnoise(bf * 0.8, s / (0.9 * w + 2), seedC) - 0.5);
      const m2 = mix2 > 0 ? 0.5 * (vnoise(bf * 0.35, s / (1.6 * w + 2), seedC + 1) - 0.45) : 0;
      if (m2 > 0) { pr_ += (col2[0] - pr_) * m2; pg_ += (col2[1] - pg_) * m2; pb_ += (col2[2] - pb_) * m2; }
      pr_ *= vv; pg_ *= vv; pb_ *= vv;
    } else {
      const vv = 1 + 1.6 * vj * (vnoise(bf * 0.25, s / (4 * w), seedC) - 0.5);
      pr_ *= vv; pg_ *= vv; pb_ *= vv;
    }
    const pick = PCK[bi] + (PCK[b1] - PCK[bi]) * fr;
    if (pickup > 0) {
      const sb = s - smear * (0.35 + 0.65 * pick);
      let ur, ug, ub, uw;
      if (sb > 0) {
        let jb = Math.round(sb / ds); jb = jb < 0 ? 0 : (jb > n - 1 ? n - 1 : jb);
        const qx = Math.round(X[jb] - TY[jb] * u * HW[jb] - 0.5), qy = Math.round(Y[jb] + TX[jb] * u * HW[jb] - 0.5);
        if (qx >= 0 && qy >= 0 && qx < W && qy < H) {
          const q = qy * W + qx;
          if (OWN[q] === sid) { ur = SR[q]; ug = SG[q]; ub = SB[q]; uw = SW[q]; }
          else { ur = CR[q]; ug = CG[q]; ub = CB[q]; uw = WET[q]; }
        } else { ur = SR[idx]; ug = SG[idx]; ub = SB[idx]; uw = SW[idx]; }
      } else { ur = SR[idx]; ug = SG[idx]; ub = SB[idx]; uw = SW[idx]; }
      const lf = ld / (load * hold + 1e-6);
      const pk = pickup * uw * pick * (0.3 + 0.7 * (1 - lf)) * (0.6 + 0.4 * Math.min(pr, 1.2));
      if (pk > 0.01) {
        pr_ = kmR(kmK(pr_) * (1 - pk) + kmK(ur) * pk) * 0.7 + (pr_ * (1 - pk) + ur * pk) * 0.3;
        pg_ = kmR(kmK(pg_) * (1 - pk) + kmK(ug) * pk) * 0.7 + (pg_ * (1 - pk) + ug * pk) * 0.3;
        pb_ = kmR(kmK(pb_) * (1 - pk) + kmK(ub) * pk) * 0.7 + (pb_ * (1 - pk) + ub * pk) * 0.3;
      }
    }
    // thickness laid here
    const ldc = ld < 1.3 ? ld : 1.3;
    let across = 1 - 0.22 * Math.min(pr, 1.2) * (1 - uc * uc) + ridge * Math.exp(-((au - 0.9) * (au - 0.9)) / 0.012) * Math.min(ld, 1);
    let th = (0.12 + 0.55 * ldc) * groove * across * thickness;
    th += blob * Math.exp(-sd / (0.32 * w)) * ldc + lip * Math.exp(-((s1 - s) * (s1 - s)) / (0.03 * w * w + 1)) * Math.min(ld, 1);
    const op = opa * (0.55 + 0.45 * (1 - Math.exp(-7 * th)));
    const a = cov * op;
    CR[idx] = CR[idx] * (1 - a) + pr_ * a;
    CG[idx] = CG[idx] * (1 - a) + pg_ * a;
    CB[idx] = CB[idx] * (1 - a) + pb_ * a;
    const flat = scrape * cov * Math.min(pr, 1.2) * SW[idx];
    HT[idx] = h + (HB[idx] * 0.85 - h) * (flat > 0.9 ? 0.9 : flat) + cov * th * relief * 0.5;
    if (WET[idx] < cov) WET[idx] = cov;
  }
}

// ---------- the finished canvas under a raking light ------------------------------
function renderToCanvas(ctx, opts) {
  const o = opts || {};
  const az = (o.az === undefined ? 135 : o.az) * Math.PI / 180, el = (o.el === undefined ? 32 : o.el) * Math.PI / 180;
  const lx = Math.cos(el) * Math.cos(az), ly = -Math.cos(el) * Math.sin(az), lz = Math.sin(el);
  const k = o.relief === undefined ? 1.8 : o.relief, gloss = o.gloss === undefined ? 0.05 : o.gloss;
  const weave = o.weave === undefined ? 0.35 : o.weave;
  const img = ctx.createImageData(W, H), D = img.data;
  const hvx = lx, hvy = ly, hvz = lz + 1, hm = Math.hypot(hvx, hvy, hvz);
  const Hx = hvx / hm, Hy = hvy / hm, Hz = hvz / hm;
  const Z = TMP;
  for (let i = 0; i < N; i++) { const h = HT[i]; Z[i] = k * h + weave * 0.6 * GRAIN[i] * Math.exp(-h / 0.08); }
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const xa = x > 0 ? i - 1 : i, xb = x < W - 1 ? i + 1 : i, ya = y > 0 ? i - W : i, yb = y < H - 1 ? i + W : i;
      const gx = (Z[xb] - Z[xa]) * 0.5, gy = (Z[yb] - Z[ya]) * 0.5;
      const inv = 1 / Math.sqrt(gx * gx + gy * gy + 1);
      const nx = -gx * inv, ny = -gy * inv, nz = inv;
      const lam = nx * lx + ny * ly + nz * lz;
      const shade = clamp(0.62 + 0.38 * lam / lz, 0.45, 1.35);
      let sp = nx * Hx + ny * Hy + nz * Hz;
      sp = sp > 0 ? Math.pow(sp, 36) : 0;
      sp = Math.max(0, sp - Math.pow(Hz, 36) - 0.08) * clamp(HT[i] / 0.15, 0, 1);
      const r = CR[i] * shade + gloss * sp, g = CG[i] * shade + gloss * sp, b = CB[i] * shade + gloss * sp;
      const j = i * 4;
      D[j] = Math.round(clamp(l2s(r), 0, 1) * 255);
      D[j + 1] = Math.round(clamp(l2s(g), 0, 1) * 255);
      D[j + 2] = Math.round(clamp(l2s(b), 0, 1) * 255);
      D[j + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}
