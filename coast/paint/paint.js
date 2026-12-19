// ======================================================================
//  THE PAINTER: reads the motif and lays oil paint, pass by pass.
// ======================================================================
const PR = makeRng(4321);
const LOG = (m) => { if (typeof TLOG === 'function') TLOG(m); };
const CAT = new Uint8Array(N);
for (let i = 0; i < N; i++) { const id = MID[i]; CAT[i] = (id === 0 || id === 3 || id === 4) ? 0 : (id === 1 ? 1 : 2); }
// the motif seen through half-closed eyes
const BLR = new Float32Array(N), BLG = new Float32Array(N), BLB = new Float32Array(N);
(function () {
  const a = new Float32Array(N);
  for (let c = 0; c < 3; c++) {
    for (let i = 0; i < N; i++) a[i] = MC[i * 3 + c];
    boxBlur(a, c === 0 ? BLR : (c === 1 ? BLG : BLB), 9, TMP);
  }
})();
const IDX = (x, y) => clamp(Math.round(y), 0, H - 1) * W + clamp(Math.round(x), 0, W - 1);
function mcAt(i) { return [MC[i * 3], MC[i * 3 + 1], MC[i * 3 + 2]]; }
function blurAt(i) { return [BLR[i], BLG[i], BLB[i]]; }
const lum = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];

// motif colour (sRGB) -> paint (linear): bolder chroma, warm lights, coloured shade
function pc(c, o) {
  o = o || {};
  const l = lum(c);
  const sat = o.sat === undefined ? 1.3 : o.sat;
  let r = l + (c[0] - l) * sat, g = l + (c[1] - l) * sat, b = l + (c[2] - l) * sat;
  const t = clamp((l - 0.62) / 0.35, -1, 1);
  if (t > 0) { r += 0.03 * t; g += 0.012 * t; b -= 0.035 * t; }
  else { r += 0.02 * t; g += 0.0 * t; b -= 0.05 * t; r -= 0.01 * t; }
  const v = o.val || 1;
  return lin([clamp(r * v, 0, 1), clamp(g * v, 0, 1), clamp(b * v, 0, 1)]);
}
function jitter(c, a) { // linear colour, small hue/value wobble
  const v = 1 + (PR() - 0.5) * 2 * a, h = (PR() - 0.5) * a;
  return [c[0] * v * (1 + h), c[1] * v, c[2] * v * (1 - h)];
}
// masks: stroke only where the motif is this face / this kind of thing (soft by a half pixel)
function maskId(fid, ox, oy) {
  const off = oy * W + ox;
  return (idx) => {
    const j = idx + off; if (j < 0 || j >= N - W - 1) return 0;
    return ((MID[j] === fid) + (MID[j + 1] === fid) + (MID[j + W] === fid) + (MID[j + W + 1] === fid)) * 0.25;
  };
}
function maskCat(cat, ox, oy) {
  const off = oy * W + ox;
  return (idx) => {
    const j = idx + off; if (j < 0 || j >= N - W - 1) return 0;
    return ((CAT[j] === cat) + (CAT[j + 1] === cat) + (CAT[j + W] === cat) + (CAT[j + W + 1] === cat)) * 0.25;
  };
}
const ji = () => (PR() < 0.5 ? (PR() < 0.5 ? -1 : 1) : 0);
function line(x, y, a, len, bend) {
  const ca = Math.cos(a), sa = Math.sin(a), b = bend || 0;
  return [[x - ca * len * 0.5, y - sa * len * 0.5], [x - sa * b, y + ca * b], [x + ca * len * 0.5, y + sa * len * 0.5]];
}
function sampleAlong(path, test) {
  let r = 0, g = 0, b = 0, n = 0;
  for (let k = 0; k < path.length; k++) {
    const p = path[k];
    const q = k < path.length - 1 ? [(p[0] + path[k + 1][0]) / 2, (p[1] + path[k + 1][1]) / 2] : null;
    for (const s of q ? [p, q] : [p]) {
      const i = IDX(s[0], s[1]);
      if (!test || test(i)) { r += MC[i * 3]; g += MC[i * 3 + 1]; b += MC[i * 3 + 2]; n++; }
    }
  }
  return n ? [r / n, g / n, b / n] : null;
}
const ENDS = ['stop', 'lift', 'flick'];
function pickEnd(pf) { const r = PR(); return r < (pf || 0.25) ? 'flick' : (r < 0.62 ? 'lift' : 'stop'); }
function pickShape() { const r = PR(); return r < 0.45 ? 'flat' : (r < 0.9 ? 'filbert' : 'round'); }
function pres() { const k = PR(); return k < 0.33 ? [0.7, 1.05, 1.0, 0.85] : (k < 0.66 ? [1.0, 0.95, 0.9, 0.7] : [0.8, 1.0, 1.1, 0.9]); }

// ---------- faces of the motif -----------------------------------------------------------
const FACES = new Map();
for (let i = 0; i < N; i++) {
  const id = MID[i];
  if (id < 5000) continue;
  let f = FACES.get(id);
  if (!f) { f = { id, px: [], x0: 1e9, y0: 1e9, x1: -1, y1: -1, z: 0, lit: 0 }; FACES.set(id, f); }
  const x = i % W, y = (i / W) | 0;
  f.px.push(i); if (x < f.x0) f.x0 = x; if (x > f.x1) f.x1 = x; if (y < f.y0) f.y0 = y; if (y > f.y1) f.y1 = y;
  f.z += MZ[i]; f.lit += MLIT[i];
}
for (const f of FACES.values()) { f.z /= f.px.length; f.lit /= f.px.length; }
LOG('faces ' + FACES.size);

// ---------- passes --------------------------------------------------------------------------
function layIn() {
  // dead colour: big lean strokes after the motif seen through half-closed eyes; every pixel covered
  for (const pass of [0, 1]) {
    const sp = pass === 0 ? 50 : 20;
    for (let y = -sp; y < H + sp; y += sp) for (let x = -sp; x < W + sp; x += sp) {
      const sx = x + PR() * sp, sy = y + PR() * sp;
      const i = IDX(sx, sy), cat = CAT[i];
      if (pass === 1 && cat !== 2) continue;
      if (cat === 3) continue;
      const a = cat === 0 ? -0.3 + PR() * 0.5 : (cat === 1 ? PR.gauss() * 0.03 : PR.gauss() * 0.3);
      const w = pass === 1 ? 26 : (cat === 0 ? 84 : (cat === 1 ? 70 : 40)), len = w * (1.6 + PR());
      const c = pc(blurAt(i), { sat: 1.1, val: 0.97 });
      stroke({ path: line(sx, sy, a, len, PR.gauss() * 6), w: w * (0.8 + 0.4 * PR()), col: c, load: 1.2, press: 0.9, reach: 14, end: 'lift', shape: 'flat',
               relief: 0.1, thick: 0.6, pickup: 0.2, dry: -0.4, mask: maskCat(cat, ji(), ji()), wobble: 0.04 });
    }
  }
}

function paintSky() {
  const sp = 40;
  for (let y = -10; y < CY + 20; y += sp) for (let x = -20; x < W + 20; x += sp * 1.4) {
    const sx = x + PR() * sp * 1.4, sy = y + PR() * sp;
    const i = IDX(sx, sy);
    if (MID[i] !== 0) continue;
    const hzn = clamp((sy - 100) / (CY - 100), 0, 1);
    const a = lerp(PR() < 0.6 ? -0.28 : 0.18, -0.03, hzn) + PR.gauss() * 0.07;
    const w = 50 + PR() * 44, len = w * (2.8 + PR() * 2.6);
    const path = line(sx, sy, a, len, PR.gauss() * w * 0.08);
    const c0 = sampleAlong(path, (k) => MID[k] === 0) || mcAt(i);
    const c = jitter(pc(c0, { sat: 1.12 }), 0.015);
    const c2 = jitter(pc(c0, { sat: 1.2, val: PR() < 0.5 ? 1.03 : 0.97 }), 0.015);
    stroke({ path, w, col: c, col2: c2, mix2: 0.35, load: 0.9 + 0.3 * PR(), press: 0.85, reach: 6 + 5 * PR(), end: pickEnd(0.15), shape: PR() < 0.6 ? 'flat' : 'filbert',
             relief: 0.28, pickup: 0.6, mask: maskId(0, ji(), ji()), pr: pres() });
  }
  // a thin warm haze lying over the open sea
  for (let k = 0; k < 14; k++) {
    const x = 1700 + PR() * 750, y = 470 + PR() * 150;
    if (MID[IDX(x, y)] !== 0) continue;
    stroke({ path: line(x, y, PR.gauss() * 0.03, 160 + PR() * 220, -PR() * 5), w: 10 + PR() * 14, col: lin([0.93, 0.91, 0.86]), col2: lin([0.84, 0.88, 0.92]), mix2: 0.4,
             load: 0.6, press: 0.6, reach: 4, end: 'lift', tail: 0.5, shape: 'flat', relief: 0.35, pickup: 0.6, opacity: 0.7, mask: maskId(0, 0, 0) });
  }
}

function paintFar() {
  for (const fid of [3, 4]) {
    const sp = 10;
    for (let y = 150; y < CY + 4; y += sp) for (let x = 0; x < W; x += sp * 2.5) {
      const sx = x + PR() * sp * 2.5, sy = y + PR() * sp;
      const i = IDX(sx, sy);
      if (MID[i] !== fid) continue;
      const w = 10 + PR() * 12;
      const path = line(sx, sy, PR.gauss() * 0.06, w * (3 + 3 * PR()), PR.gauss() * 2);
      const c = jitter(pc(sampleAlong(path, (k) => MID[k] === fid) || mcAt(i), { sat: 1.15 }), 0.03);
      stroke({ path, w, col: c, load: 0.8, press: 0.8, reach: 6, end: 'lift', shape: 'flat', relief: 0.3, pickup: 0.5, mask: maskId(fid, ji(), 0) });
    }
  }
}

function paintTerrain() {
  // the hill: short strokes along the contours, dabs for scrub, bigger toward the left (nearer)
  const pts = [];
  for (let i = 0; i < N; i += 1) if (MID[i] === 2) pts.push(i);
  const n = Math.round(pts.length / 95);
  for (let k = 0; k < n; k++) {
    const i = pts[(PR() * pts.length) | 0];
    const x = i % W, y = (i / W) | 0;
    const z = MZ[i], sc = clamp(260 / z, 0.6, 1.8);
    const w = (7 + PR() * 9) * sc;
    // contour direction from the blurred value field
    const i1 = IDX(x + 6, y), i0 = IDX(x - 6, y), j1 = IDX(x, y + 6), j0 = IDX(x, y - 6);
    const gx = BLR[i1] + BLG[i1] - BLR[i0] - BLG[i0], gy = BLR[j1] + BLG[j1] - BLR[j0] - BLG[j0];
    let a = Math.hypot(gx, gy) > 0.04 ? Math.atan2(gy, gx) + Math.PI / 2 : 0;
    if (Math.cos(a) < 0) a += Math.PI;
    a = clamp(((a + Math.PI) % (2 * Math.PI)) - Math.PI, -0.6, 0.6) * 0.6 + PR.gauss() * 0.2;
    const len = w * (1.4 + PR() * 2.2);
    const path = line(x, y, a, len, PR.gauss() * w * 0.3);
    const c0 = sampleAlong(path, (q) => MID[q] === 2) || mcAt(i);
    const l = lum(c0);
    const c = jitter(pc(c0, { sat: 1.35 }), 0.05);
    stroke({ path, w, col: c, col2: jitter(c, 0.08), mix2: 0.3, load: 0.7 + 0.4 * l, press: 0.85, reach: 4, end: pickEnd(0.3), shape: pickShape(),
             relief: 0.3 + 0.7 * l, pickup: 0.45, mask: maskId(2, ji(), ji()), pr: pres() });
  }
}

// screen direction of a box face's horizontal edge
function faceAxis(b, face) {
  const p0 = proj(b.cx, b.y1, b.cz);
  let ax = face === 0 || face === 2 ? b.ex : b.ez;
  const p1 = proj(b.cx + ax[0] * 2, b.y1, b.cz + ax[1] * 2);
  let a = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
  if (Math.cos(a) < 0) a += Math.PI;
  return a;
}
function faceSpan(fid, x, y0, y1) { // first and last row of a face in one column
  let a = -1, b = -1;
  for (let y = y0; y <= y1; y++) if (MID[y * W + x] === fid) { if (a < 0) a = y; b = y; }
  return [a, b];
}
function faceRow(fid, y, x0, x1) {
  let a = -1, b = -1;
  for (let x = x0; x <= x1; x++) if (MID[y * W + x] === fid) { if (a < 0) a = x; b = x; }
  return [a, b];
}
function shadeWhite(c, tv) {
  // whitewash in shade: blue-violet, cooler and deeper up high, warmer at the foot where the street throws light back
  const cool = lin([0.42, 0.47, 0.80]), violet = lin([0.55, 0.50, 0.78]), warm = lin([0.78, 0.62, 0.62]);
  let k = pmix(c, PR() < 0.5 ? cool : violet, 0.42 + 0.12 * PR());
  if (tv > 0.55) k = pmix(k, warm, (tv - 0.55) * 0.7);
  return k;
}
function paintFace(f) {
  const fid = f.id, bi = Math.floor((fid - 10000) / 16), face = (fid - 10000) % 16, b = BOX[bi];
  const area = f.px.length;
  if (area < 4) return;
  const fw = f.x1 - f.x0 + 1, fh = f.y1 - f.y0 + 1;
  const roof = face >= 5 || face === 7, top = face === 4;
  const whitewash = (b.mat === 'white' || b.mat === 'white2' || b.mat === 'church' || b.mat === 'stone') && !roof;
  const shade = f.lit < 0.12;
  const vertical = !roof && !top && (fh > fw * 0.6 ? PR() < 0.85 : PR() < 0.45);
  const hAx = faceAxis(b, (roof || top) ? 0 : face);
  const lay = (x, y, a, len, w, c, extra) => {
    const l = lum(c.src);
    stroke(Object.assign({ path: line(x, y, a, len, PR.gauss() * w * 0.12), w, col: c.col, col2: c.col2, mix2: 0.3, load: 0.85 + 0.45 * l, press: 0.9, reach: 7,
             end: PR() < 0.55 ? 'stop' : 'lift', tail: 0.25, shape: w < 6 ? 'round' : (PR() < 0.65 ? 'flat' : 'filbert'),
             relief: shade ? 0.35 : (0.35 + 0.75 * l * l), pickup: 0.45, mask: maskId(fid, ji(), ji()), wobble: 0.025, pr: pres() }, extra || {}));
  };
  const colour = (path, y) => {
    const src = sampleAlong(path, (q) => MID[q] === fid) || mcAt(f.px[0]);
    let col = jitter(pc(src, { sat: 1.3 }), 0.03);
    let litS = 0, nS = 0;
    for (const p of path) { const q = IDX(p[0], p[1]); if (MID[q] === fid) { litS += MLIT[q]; nS++; } }
    litS = nS ? litS / nS : f.lit;
    if (whitewash && b.kind !== 'mole') {
      if (litS < 0.1) col = shadeWhite(col, clamp((y - f.y0) / Math.max(fh, 1), 0, 1));
      else {
        const t = clamp((litS - 0.3) / 0.42, 0, 1);
        const C1 = lin([0.90, 0.82, 0.68]), C2 = lin([0.97, 0.93, 0.84]);
        col = jitter(pmix(C1, C2, t), 0.025);
        if (b.dazzle && face === 0) col = jitter(lin([1.0, 0.985, 0.95]), 0.01);
      }
    }
    return { src: col.map(l2s), col, col2: jitter(col, 0.06) };
  };
  if (vertical) {
    const wt = clamp(Math.min(fw * 0.5, fh * 0.6), 2.5, 22);
    const nc = Math.max(1, Math.round(fw / wt));
    const w = fw / nc * 1.45;
    for (let j = 0; j < nc; j++) {
      const x = Math.round(f.x0 + (j + 0.5) * fw / nc + PR.gauss() * w * 0.08);
      const [ya, yb] = faceSpan(fid, clamp(x, f.x0, f.x1), f.y0, f.y1);
      if (ya < 0) continue;
      const span = yb - ya + 1;
      const pieces = Math.max(1, Math.round(span / (w * 4.5)));
      for (let q = 0; q < pieces; q++) {
        const y0 = ya + span * q / pieces - w * 0.3, y1 = ya + span * (q + 1) / pieces + w * 0.3;
        const path = line(x, (y0 + y1) / 2, Math.PI / 2 + PR.gauss() * 0.03, y1 - y0, 0);
        lay(x, (y0 + y1) / 2, Math.PI / 2 + PR.gauss() * 0.03, y1 - y0 + w * 0.2, w * (0.8 + 0.5 * PR()), colour(path, (y0 + y1) / 2));
      }
    }
  } else {
    const wt = clamp(Math.min(fh * 0.5, fw * 0.6), 2.5, 20);
    const nr = Math.max(1, Math.round(fh / wt));
    const w = fh / nr * 1.4;
    for (let j = 0; j < nr; j++) {
      const y = Math.round(f.y0 + (j + 0.5) * fh / nr + PR.gauss() * w * 0.08);
      const [xa, xb] = faceRow(fid, clamp(y, f.y0, f.y1), f.x0, f.x1);
      if (xa < 0) continue;
      const span = xb - xa + 1;
      const pieces = Math.max(1, Math.round(span / (w * 5)));
      for (let q = 0; q < pieces; q++) {
        const x0 = xa + span * q / pieces - w * 0.3, x1 = xa + span * (q + 1) / pieces + w * 0.3;
        const a = hAx + PR.gauss() * 0.03;
        const cx = (x0 + x1) / 2, cy = y + Math.tan(a) * 0;
        const path = line(cx, cy, a, x1 - x0, 0);
        lay(cx, cy, a, (x1 - x0) / Math.max(Math.cos(a), 0.3) + w * 0.2, w * (0.9 + 0.2 * PR()), colour(path, cy));
      }
    }
  }
  // a few loose touches across the plane: the hand does not tile
  const extra = Math.min(6, Math.round(area / 2500));
  for (let k = 0; k < extra; k++) {
    const i = f.px[(PR() * area) | 0], x = i % W, y = (i / W) | 0;
    const w = clamp(Math.sqrt(area) * 0.18, 3, 16);
    const a = vertical ? Math.PI / 2 + PR.gauss() * 0.1 : hAx + PR.gauss() * 0.1;
    const path = line(x, y, a, w * (1.5 + PR() * 2), 0);
    lay(x, y, a, w * (1.5 + PR() * 2), w, colour(path, y), { end: 'lift', load: 0.8 });
  }
}
function paintTree(f) {
  const t = TREES[f.id - 5000];
  if (!t) return;
  const fid = f.id, area = f.px.length;
  if (area < 6) return;
  const fw = f.x1 - f.x0 + 1, fh = f.y1 - f.y0 + 1;
  const cxs = (f.x0 + f.x1) / 2;
  if (t.kind === 'cypress') {
    const w = Math.max(3, fw * 0.45);
    const nn = Math.max(3, Math.round(area / (w * w * 2)));
    for (let k = 0; k < nn; k++) {
      const i = f.px[(PR() * area) | 0]; const x = i % W, y = (i / W) | 0;
      const c0 = mcAt(i);
      const c = jitter(pc(c0, { sat: 1.3, val: 0.95 }), 0.06);
      const right = x > cxs + fw * 0.1 && MLIT[i] > 0;
      stroke({ path: line(x, y, Math.PI / 2 + PR.gauss() * 0.12, w * (1.5 + PR() * 2), PR.gauss() * 2), w: w * (0.7 + 0.5 * PR()), col: right ? pmix(c, lin([0.35, 0.42, 0.16]), 0.35) : c,
               load: 0.9, press: 0.9, reach: 4, end: PR() < 0.6 ? 'flick' : 'lift', shape: 'filbert', relief: 0.5, pickup: 0.35, mask: maskId(fid, ji(), ji()) });
    }
  } else if (t.kind === 'pine') {
    // the canopy: flat sweeps, dark beneath, lit above; then the trunk under it
    const w = Math.max(4, fh * 0.35);
    const nn = Math.max(4, Math.round(area / (w * w * 2.5)));
    for (let k = 0; k < nn; k++) {
      const i = f.px[(PR() * area) | 0]; const x = i % W, y = (i / W) | 0;
      const c = jitter(pc(mcAt(i), { sat: 1.3 }), 0.06);
      stroke({ path: line(x, y, PR.gauss() * 0.15, w * (2 + PR() * 2.5), -PR() * 3), w: w * (0.7 + 0.5 * PR()), col: c, load: 0.9, press: 0.9, reach: 4, end: pickEnd(0.4),
               shape: 'filbert', relief: 0.55, pickup: 0.35, mask: maskId(fid, ji(), ji()) });
    }
  } else {
    // olive and fig: a few round dabs, silver-green in the light, dark beneath
    const w = Math.max(3, Math.min(fw, fh) * 0.6);
    const nn = Math.max(2, Math.round(area / (w * w * 1.4)));
    for (let k = 0; k < nn; k++) {
      const i = f.px[(PR() * area) | 0]; const x = i % W, y = (i / W) | 0;
      const c = jitter(pc(mcAt(i), { sat: 1.25 }), 0.07);
      const a = PR() * Math.PI;
      stroke({ path: line(x, y, a, w * (0.7 + PR() * 0.9), PR.gauss() * w * 0.3), w: w * (0.7 + 0.4 * PR()), col: c, load: 0.95, press: 0.9, reach: 3, end: PR() < 0.5 ? 'flick' : 'stop',
               shape: 'round', relief: 0.6, pickup: 0.3, mask: maskId(fid, ji(), ji()) });
    }
  }
}

LOG('painter ready');
