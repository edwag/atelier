// ======================================================================
//  THE MOTIF: a small world (a cove, a hill, a village, its church, trees),
//  ray-cast from a rock at the water's edge.  The painter samples it.
// ======================================================================
const F = 2800, CX = 1180, CY = 650, CAMH = 6;
const MR = makeRng(2024);
function proj(x, y, z) { return [CX + F * x / z, CY - F * (y - CAMH) / z]; }
const TL_ = (m) => { if (typeof TLOG === 'function') TLOG(m); };

// --- sun: from the right and a little behind the painter, late morning
const SUN = (() => { const el = 41 * Math.PI / 180, a = 34 * Math.PI / 180; return [Math.cos(el) * Math.cos(a), Math.sin(el), -Math.cos(el) * Math.sin(a)]; })();

// --- the shore (x, z): a cove; land lies to the left of the walk
const SHORE = [[-260, 80], [-150, 120], [-105, 150], [-80, 178], [-62, 205], [-40, 224], [-12, 234], [14, 236], [30, 229], [40, 218], [46, 208], [51, 210], [55, 226], [61, 270], [74, 380], [104, 600], [150, 950], [210, 1450]];
function shoreDist(x, z) {
  let best = 1e9, sgn = 1;
  for (let i = 0; i < SHORE.length - 1; i++) {
    const a = SHORE[i], b = SHORE[i + 1];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const L2 = dx * dx + dz * dz;
    let t = ((x - a[0]) * dx + (z - a[1]) * dz) / L2; t = t < 0 ? 0 : (t > 1 ? 1 : t);
    const px = a[0] + dx * t, pz = a[1] + dz * t;
    const d = Math.hypot(x - px, z - pz);
    if (d < best) { best = d; sgn = (dx * (z - a[1]) - dz * (x - a[0])) > 0 ? 1 : -1; }
  }
  return best * sgn;
}
// --- terrain heightmap on a 1 m grid
const GX0 = -280, GX1 = 280, GZ0 = 70, GZ1 = 1450;
const GW = GX1 - GX0 + 1, GH = GZ1 - GZ0 + 1;
const HM = new Float32Array(GW * GH), DM = new Float32Array(GW * GH);
function crestAt(x) {
  if (x < -90) return 50 + (-90 - x) * 0.05;
  if (x < -20) return lerp(50, 60, (x + 90) / 70);
  if (x < 28) return lerp(60, 40, (x + 20) / 48);
  if (x < 46) return lerp(40, 20, (x - 28) / 18);
  return Math.max(8, 20 - (x - 46) * 1.2);
}
function riseAt(d) { return 1.6 + 0.42 * d + 0.0012 * d * d; }
function smin(a, b, k) { const h = clamp(0.5 + 0.5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h); }
const harbourX = (x) => sstep(-64, -52, x) * (1 - sstep(30, 38, x));
function terrainRaw(x, z, d) {
  if (d < 0) return d * 0.22;
  let t = smin(riseAt(d), crestAt(x), 12);
  t -= Math.max(0, d - 240) * 0.3;
  t += 5 * (fbm(x / 60, z / 60, 31, 3) - 0.5) * sstep(0, 30, d);
  if (d < 8) t = lerp(t, 1.6, harbourX(x) * (1 - sstep(6, 8, d)));      // the quay
  if (d < 6 && harbourX(x) < 0.5) t = Math.min(t, d * 0.6 + 2.5 * (fbm(x / 6, z / 6, 33, 2) - 0.3));
  return t;
}
for (let gz = 0; gz < GH; gz++) for (let gx = 0; gx < GW; gx++) {
  const x = GX0 + gx, z = GZ0 + gz;
  const d = shoreDist(x, z);
  DM[gz * GW + gx] = d;
  HM[gz * GW + gx] = terrainRaw(x, z, d);
}
function gridAt(A, x, z, out) {
  const gx = x - GX0, gz = z - GZ0;
  if (gx < 0 || gz < 0 || gx >= GW - 1 || gz >= GH - 1) return out;
  const ix = gx | 0, iz = gz | 0, fx = gx - ix, fz = gz - iz, i = iz * GW + ix;
  return (A[i] * (1 - fx) + A[i + 1] * fx) * (1 - fz) + (A[i + GW] * (1 - fx) + A[i + GW + 1] * fx) * fz;
}
const hAt = (x, z) => gridAt(HM, x, z, -5), dAt = (x, z) => gridAt(DM, x, z, -60);
function contourPoint(x, dTarget) {
  let lo = 60, hi = 1400;
  for (let k = 0; k < 40; k++) { const m = 0.5 * (lo + hi); if (shoreDist(x, m) < dTarget) lo = m; else hi = m; }
  const z = 0.5 * (lo + hi), e = 0.5;
  const gx = shoreDist(x + e, z) - shoreDist(x - e, z), gz = shoreDist(x, z + e) - shoreDist(x, z - e);
  const gm = Math.hypot(gx, gz) || 1;
  return { x, z, nx: -gx / gm, nz: -gz / gm };
}
TL_('heightmap');

// --- buildings: oriented boxes, some with tiled roofs ------------------------
const BOX = [];
const MAT = {
  white: [0.86, 0.84, 0.79], white2: [0.83, 0.82, 0.79], cream: [0.84, 0.75, 0.56], ochre: [0.80, 0.56, 0.28],
  rose: [0.80, 0.56, 0.46], stone: [0.56, 0.46, 0.34], tile: [0.62, 0.27, 0.15], church: [0.88, 0.85, 0.78],
};
function addBox(b) { b.id = BOX.length; BOX.push(b); return b; }
function house(px, pz, nx, nz, wd, dp, y0, ht, o) {
  o = o || {};
  const yawJ = o.yaw || 0, c = Math.cos(yawJ), s = Math.sin(yawJ);
  const fx = nx * c - nz * s, fz = nx * s + nz * c;           // facade normal
  const b = {
    cx: px - fx * dp * 0.5, cz: pz - fz * dp * 0.5,
    ex: [-fz, fx], ez: [-fx, -fz], hx: wd * 0.5, hz: dp * 0.5, y0, y1: y0 + ht,
    roof: o.roof || 'flat', rh: o.rh || 0, mat: o.mat || 'white', kind: o.kind || 'house', row: o.row === undefined ? -1 : o.row,
  };
  if (b.ex[0] < 0) b.ex = [-b.ex[0], -b.ex[1]];
  return addBox(b);
}
const TREES = [];  // ellipsoids {cx, cy, cz, rx, ry, rz, kind}
const ROWS = [];
(function buildVillage() {
  const R = MR;
  const rowD = [7, 15.5, 24.5, 33.5, 42.5, 51.5, 60.5, 70, 80, 90];
  const rowX = [[-60, 34], [-70, 38], [-73, 40], [-72, 38], [-70, 34], [-66, 29], [-60, 22], [-52, 14], [-44, 6], [-36, -4]];
  const dens = [1, 0.97, 0.95, 0.93, 0.9, 0.86, 0.8, 0.7, 0.58, 0.45];
  const street = (d) => -34 + 0.42 * d;           // a stair street climbing diagonally
  const street2 = (d) => 12 - 0.2 * d;
  for (let k = 0; k < rowD.length; k++) {
    let x = rowX[k][0] + R() * 3;
    const row = [];
    while (x < rowX[k][1]) {
      const wd = (k === 0 ? 7 : 5.5) + R() * 5;
      const xc = x + wd * 0.5;
      const sx = street(rowD[k]), sx2 = street2(rowD[k]);
      if (Math.abs(xc - sx) < wd * 0.5 + 1.2 || (k > 0 && k < 7 && Math.abs(xc - sx2) < wd * 0.5 + 0.8)) { x += 2.6; continue; }
      if (R() > dens[k]) {
        if (R() < 0.6) {
          const p = contourPoint(xc, rowD[k] + 2 + R() * 3);
          const gy = hAt(p.x, p.z);
          if (R() < 0.35) TREES.push({ cx: p.x, cy: gy + 5.5, cz: p.z, rx: 1.5, ry: 6.2, rz: 1.5, kind: 'cypress' });
          else TREES.push({ cx: p.x, cy: gy + 2.2, cz: p.z, rx: 2.6 + R(), ry: 2.0, rz: 2.6, kind: R() < 0.5 ? 'fig' : 'olive' });
        }
        x += wd * (0.7 + R() * 0.5);
        continue;
      }
      const d = rowD[k] + (k === 0 ? 0 : (R() - 0.5) * 2.4);
      const p = contourPoint(xc, d);
      const gFront = hAt(p.x + p.nx * 3, p.z + p.nz * 3);
      const gHere = hAt(p.x, p.z);
      const tall = k === 0 ? 8 + R() * 3.5 : 5.4 + (R() < (k > 6 ? 0.05 : 0.22) ? 2.8 : 0) + R() * 1.8;
      const dp = (k === 0 ? 8 : 7) + R() * 4;
      const r = R();
      const roof = k === 0 ? (r < 0.3 ? 'gable' : 'flat') : (r < 0.2 ? 'gable' : (r < 0.27 ? 'hip' : 'flat'));
      const mr = R();
      const mat = k === 0 ? (mr < 0.16 ? 'ochre' : mr < 0.3 ? 'cream' : mr < 0.38 ? 'rose' : 'white')
        : (mr < 0.05 ? 'ochre' : mr < 0.09 ? 'cream' : (mr < 0.11 && k < 6) ? 'rose' : (mr < 0.6 ? 'white' : 'white2'));
      const base = Math.min(gFront, gHere) - 0.8;
      const top = gHere + tall;
      const b = house(p.x, p.z, p.nx, p.nz, wd, dp, base, top - base, { yaw: (R() - 0.5) * 0.3, roof, rh: 1.5 + R() * 0.8, mat, row: k });
      row.push(b);
      if (roof === 'flat' && R() < 0.33) {
        const cw = 2.3 + R() * 1.3, side = (R() - 0.5) * (wd - cw) * 0.8, back = (R() - 0.1) * b.hz * 0.8;
        addBox({ cx: b.cx + b.ex[0] * side + b.ez[0] * back, cz: b.cz + b.ex[1] * side + b.ez[1] * back, ex: b.ex, ez: b.ez, hx: cw * 0.5, hz: cw * 0.5,
                 y0: b.y1 - 0.2, y1: b.y1 + 2.2, roof: 'flat', rh: 0, mat: b.mat, kind: 'cube', row: k });
      }
      x += wd + (R() < 0.12 ? 1.2 + R() * 2.5 : 0);
    }
    ROWS.push(row);
  }
  // the church: nave with its gable toward the sea, a bell tower with a small dome
  {
    const xc = -8, d = 50;
    const p = contourPoint(xc, d);
    const g = hAt(p.x, p.z);
    const cxn = p.x - p.nx * 9, czn = p.z - p.nz * 9;
    for (const b of BOX) if (Math.hypot(b.cx - cxn, b.cz - czn) < 13.5 || Math.hypot(b.cx - (cxn + 8), b.cz - czn) < 7) b.dead = true;
    const nave = house(p.x, p.z, p.nx, p.nz, 10.5, 19, g - 3, 12, { roof: 'gable_front', rh: 3.0, mat: 'church', kind: 'church' });
    const tx = p.x + nave.ex[0] * 7.4 - p.nx * 2.5, tz = p.z + nave.ex[1] * 7.4 - p.nz * 2.5;
    const tw = addBox({ cx: tx, cz: tz, ex: nave.ex, ez: nave.ez, hx: 2.4, hz: 2.4, y0: g - 3, y1: g + 16.5, roof: 'dome', rh: 0, mat: 'church', kind: 'tower' });
    addBox({ cx: tx, cz: tz, ex: nave.ex, ez: nave.ez, hx: 1.7, hz: 1.7, y0: g + 16.4, y1: g + 17.5, roof: 'flat', rh: 0, mat: 'church', kind: 'drum' });
    tw.domeY = g + 17.5; tw.domeR = 1.8;
    for (const t of TREES) if (Math.hypot(t.cx - cxn, t.cz - czn) < 16) t.dead = true;
  }
  // a small white chapel out on the headland, alone toward the open sea
  { const p = contourPoint(47, 22); house(p.x, p.z, p.nx, p.nz, 5, 7, hAt(p.x, p.z) - 1.2, 5.6, { mat: 'white', kind: 'chapel' }); }
  // the harbour mole
  { const a = -0.42; addBox({ cx: 14, cz: 221, ex: [Math.cos(a), Math.sin(a)], ez: [-Math.sin(a), Math.cos(a)], hx: 13, hz: 2.2, y0: -2, y1: 1.3, roof: 'flat', rh: 0, mat: 'stone', kind: 'mole' }); }
  // trees on the hill: cypresses, umbrella pines, olive groves
  for (let k = 0; k < 9; k++) {
    const x = -95 + R() * 130, d = 60 + R() * 70;
    const p = contourPoint(x, d); const g = hAt(p.x, p.z);
    TREES.push({ cx: p.x, cy: g + 5.8, cz: p.z, rx: 1.5, ry: 6.5 + R() * 1.5, rz: 1.5, kind: 'cypress' });
  }
  for (let k = 0; k < 9; k++) {
    const x = k < 5 ? -120 + R() * 60 : 20 + R() * 32, d = k < 5 ? 40 + R() * 120 : 18 + R() * 40;
    const p = contourPoint(x, d); const g = hAt(p.x, p.z);
    TREES.push({ cx: p.x, cy: g + 9 + R() * 2, cz: p.z, rx: 5 + R() * 1.5, ry: 2.0, rz: 4.5, kind: 'pine' });
  }
  for (let k = 0; k < 160; k++) {
    const x = -150 + R() * 230, d = 12 + R() * 150;
    const p = contourPoint(x, d); if (p.z > 700) continue;
    const g = hAt(p.x, p.z);
    TREES.push({ cx: p.x, cy: g + 1.7, cz: p.z, rx: 2.2 + R() * 0.8, ry: 1.7, rz: 2.2, kind: 'olive' });
  }
})();
for (let i = BOX.length - 1; i >= 0; i--) if (BOX[i].dead) BOX.splice(i, 1);
// one house turns its face to the sun: the wall that burns
let DAZZLE = null;
(function () {
  let best = null, bs = -1;
  for (const b of BOX) {
    if (b.kind !== 'house' || b.row < 2 || b.row > 3) continue;
    const X = proj(b.cx, b.y1, b.cz)[0];
    if (X < 640 || X > 900) continue;
    const sc = b.hx;
    if (sc > bs) { bs = sc; best = b; }
  }
  if (!best) return;
  // facade normal currently -ez; rotate the box so its facade faces halfway between the painter and the sun
  const fx0 = -best.ez[0], fz0 = -best.ez[1];
  const fcx = best.cx + fx0 * best.hz, fcz = best.cz + fz0 * best.hz;   // facade centre
  const tx = SUN[0] * 0.75 - 0.25 * fcx / Math.hypot(fcx, fcz), tz = SUN[2] * 0.75 - 0.25 * fcz / Math.hypot(fcx, fcz);
  const tm = Math.hypot(tx, tz), nx = tx / tm, nz = tz / tm;
  best.ez = [-nx, -nz]; best.ex = [-nz, nx]; if (best.ex[0] < 0) best.ex = [-best.ex[0], -best.ex[1]];
  best.cx = fcx - nx * best.hz; best.cz = fcz - nz * best.hz;
  best.mat = 'white'; best.roof = 'flat'; best.dazzle = true;
  DAZZLE = best;
  for (const c of BOX) if (c.kind === 'cube' && Math.hypot(c.cx - best.cx, c.cz - best.cz) < best.hx + 2) c.dead = true;
})();
for (let i = BOX.length - 1; i >= 0; i--) if (BOX[i].dead) BOX.splice(i, 1);
BOX.forEach((b, i) => b.id = i);
for (let i = TREES.length - 1; i >= 0; i--) {
  const t = TREES[i];
  if (t.dead) { TREES.splice(i, 1); continue; }
  for (const b of BOX) {
    const rx = t.cx - b.cx, rz = t.cz - b.cz;
    const lx = rx * b.ex[0] + rz * b.ex[1], lz = rx * b.ez[0] + rz * b.ez[1];
    if (Math.abs(lx) < b.hx + t.rx * 0.6 && Math.abs(lz) < b.hz + t.rz * 0.6 && t.cy - t.ry < b.y1) { TREES.splice(i, 1); break; }
  }
}
TREES.forEach((t, i) => t.id = i);
TL_('village ' + BOX.length + ' boxes, ' + TREES.length + ' trees');

// ---------- ray casting -----------------------------------------------------------
let _t0, _t1, _f0;
function _slab(o, d, lo, hi, fa, fb) {
  if (Math.abs(d) < 1e-12) return (o >= lo && o <= hi);
  let ta = (lo - o) / d, tb = (hi - o) / d, fa_ = fa;
  if (ta > tb) { const t = ta; ta = tb; tb = t; fa_ = fb; }
  if (ta > _t0) { _t0 = ta; _f0 = fa_; }
  if (tb < _t1) _t1 = tb;
  return _t0 <= _t1;
}
function roofY(b, lx, lz) {
  if (b.roof === 'gable') return b.y1 + b.rh * (1 - Math.abs(lz) / b.hz);
  if (b.roof === 'gable_front') return b.y1 + b.rh * (1 - Math.abs(lx) / b.hx);
  return b.y1 + b.rh * Math.min(1 - Math.abs(lz) / b.hz, 1 - Math.abs(lx) / b.hx);
}
const HIT = { t: 0, face: 0 };
function hitBox(b, ox, oy, oz, dx, dy, dz, tmax) {
  const rx = ox - b.cx, rz = oz - b.cz;
  const lox = rx * b.ex[0] + rz * b.ex[1], loz = rx * b.ez[0] + rz * b.ez[1];
  const ldx = dx * b.ex[0] + dz * b.ex[1], ldz = dx * b.ez[0] + dz * b.ez[1];
  const pitched = !(b.roof === 'flat' || b.roof === 'dome');
  const top = b.y1 + (pitched ? b.rh : 0);
  _t0 = 1e-4; _t1 = tmax; _f0 = -1;
  if (!_slab(lox, ldx, -b.hx, b.hx, 3, 1)) return null;
  if (!_slab(oy, dy, b.y0, top, -2, 4)) return null;
  if (!_slab(loz, ldz, -b.hz, b.hz, 0, 2)) return null;
  if (!pitched) { HIT.t = _t0; HIT.face = _f0; return HIT; }
  const t0 = _t0, t1 = _t1, f0 = _f0;
  if (oy + dy * t0 <= b.y1 + 1e-6) { HIT.t = t0; HIT.face = f0; return HIT; }
  const n = 20, dt = (t1 - t0) / n;
  for (let k = 0; k <= n; k++) {
    const tt = t0 + k * dt;
    if (oy + dy * tt <= roofY(b, lox + ldx * tt, loz + ldz * tt)) {
      let a = Math.max(t0, tt - dt), c = tt;
      for (let r = 0; r < 8; r++) { const m = 0.5 * (a + c); if (oy + dy * m <= roofY(b, lox + ldx * m, loz + ldz * m)) c = m; else a = m; }
      const xx = lox + ldx * c, zz = loz + ldz * c;
      let face;
      if (k === 0 && ((b.roof === 'gable' && (f0 === 1 || f0 === 3)) || (b.roof === 'gable_front' && (f0 === 0 || f0 === 2)))) face = f0;
      else if (b.roof === 'gable') face = zz < 0 ? 5 : 6;
      else if (b.roof === 'gable_front') face = xx < 0 ? 5 : 6;
      else face = (1 - Math.abs(zz) / b.hz) < (1 - Math.abs(xx) / b.hx) ? (zz < 0 ? 5 : 6) : (xx < 0 ? 8 : 9);
      HIT.t = c; HIT.face = face; return HIT;
    }
  }
  return null;
}
function boxNormal(b, face) {
  const ex = b.ex, ez = b.ez;
  const nrm = (v) => { const m = Math.hypot(v[0], v[1], v[2]); return [v[0] / m, v[1] / m, v[2] / m]; };
  switch (face) {
    case 0: return [-ez[0], 0, -ez[1]];
    case 2: return [ez[0], 0, ez[1]];
    case 1: return [ex[0], 0, ex[1]];
    case 3: return [-ex[0], 0, -ex[1]];
    case 4: return [0, 1, 0];
    case 5: case 6: {
      const s = face === 5 ? -1 : 1;
      if (b.roof === 'gable_front') { const k = b.rh / b.hx; return nrm([s * ex[0] * k, 1, s * ex[1] * k]); }
      const k = b.rh / b.hz; return nrm([s * ez[0] * k, 1, s * ez[1] * k]);
    }
    case 8: case 9: { const s = face === 8 ? -1 : 1; const k = b.rh / b.hx; return nrm([s * ex[0] * k, 1, s * ex[1] * k]); }
  }
  return [0, -1, 0];
}
function hitDome(b, ox, oy, oz, dx, dy, dz) {
  const lx = ox - b.cx, ly = oy - b.domeY, lz = oz - b.cz, r = b.domeR;
  const B = lx * dx + ly * dy + lz * dz, C = lx * lx + ly * ly + lz * lz - r * r, D = B * B - C;
  if (D < 0) return -1;
  const t = -B - Math.sqrt(D);
  if (t < 0 || oy + dy * t < b.domeY) return -1;
  return t;
}
function hitTree(t, ox, oy, oz, dx, dy, dz) {
  const lx = (ox - t.cx) / t.rx, ly = (oy - t.cy) / t.ry, lz = (oz - t.cz) / t.rz;
  const ddx = dx / t.rx, ddy = dy / t.ry, ddz = dz / t.rz;
  const A = ddx * ddx + ddy * ddy + ddz * ddz, B = lx * ddx + ly * ddy + lz * ddz, C = lx * lx + ly * ly + lz * lz - 1;
  const D = B * B - A * C;
  if (D < 0) return -1;
  const tt = (-B - Math.sqrt(D)) / A;
  return tt > 0.01 ? tt : -1;
}
// screen tiles
const TILE = 32, TW = Math.ceil(W / TILE), TH = Math.ceil(H / TILE);
const TLB = Array.from({ length: TW * TH }, () => []), TLT = Array.from({ length: TW * TH }, () => []);
function tileAdd(list, obj, pts) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const q of pts) { const p = proj(q[0], q[1], q[2]); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  obj.sb = [x0, y0, x1, y1];
  for (let ty = Math.max(0, Math.floor(y0 / TILE)); ty <= Math.min(TH - 1, Math.floor(y1 / TILE)); ty++)
    for (let tx = Math.max(0, Math.floor(x0 / TILE)); tx <= Math.min(TW - 1, Math.floor(x1 / TILE)); tx++) list[ty * TW + tx].push(obj);
}
for (const b of BOX) {
  const top = b.y1 + (b.rh || 0) + (b.roof === 'dome' ? 4 : 0), pts = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const yy of [b.y0, top])
    pts.push([b.cx + b.ex[0] * sx * b.hx + b.ez[0] * sz * b.hz, yy, b.cz + b.ex[1] * sx * b.hx + b.ez[1] * sz * b.hz]);
  tileAdd(TLB, b, pts);
}
for (const t of TREES) {
  const pts = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) pts.push([t.cx + sx * t.rx, t.cy + sy * t.ry, t.cz + sz * t.rz]);
  tileAdd(TLT, t, pts);
}
// world xz grid for shadow rays
const SHG = 8, SHX0 = -280, SHZ0 = 70, SHW = Math.ceil(560 / SHG) + 2, SHH = Math.ceil(1380 / SHG) + 2;
const SHL = Array.from({ length: SHW * SHH }, () => []);
function shAdd(o, cx, cz, r) {
  for (let gz = Math.floor((cz - r - SHZ0) / SHG); gz <= Math.floor((cz + r - SHZ0) / SHG); gz++)
    for (let gx = Math.floor((cx - r - SHX0) / SHG); gx <= Math.floor((cx + r - SHX0) / SHG); gx++)
      if (gx >= 0 && gz >= 0 && gx < SHW && gz < SHH) SHL[gz * SHW + gx].push(o);
}
for (const b of BOX) shAdd(b, b.cx, b.cz, Math.hypot(b.hx, b.hz) + 1);
for (const t of TREES) shAdd(t, t.cx, t.cz, Math.max(t.rx, t.rz) + 1);
const SEENB = new Int32Array(BOX.length + 8), SEENT = new Int32Array(TREES.length + 8); let STAMP = 0;
const isTree = (o) => o.rx !== undefined;
function sunBlocked(px, py, pz, selfB, selfT) {
  const hl = Math.hypot(SUN[0], SUN[2]);
  const stamp = ++STAMP;
  for (let s = 0; s < 40; s += SHG * 0.5) {
    const x = px + SUN[0] / hl * s, z = pz + SUN[2] / hl * s;
    const gx = Math.floor((x - SHX0) / SHG), gz = Math.floor((z - SHZ0) / SHG);
    if (gx < 0 || gz < 0 || gx >= SHW || gz >= SHH) continue;
    const L = SHL[gz * SHW + gx];
    for (let k = 0; k < L.length; k++) {
      const o = L[k];
      if (isTree(o)) {
        if (SEENT[o.id] === stamp || o === selfT) continue; SEENT[o.id] = stamp;
        if (hitTree(o, px, py, pz, SUN[0], SUN[1], SUN[2]) > 0) return true;
      } else {
        if (SEENB[o.id] === stamp || o === selfB) continue; SEENB[o.id] = stamp;
        const h = hitBox(o, px, py, pz, SUN[0], SUN[1], SUN[2], 80);
        if (h && h.t > 0.02) return true;
        if (o.roof === 'dome' && hitDome(o, px, py, pz, SUN[0], SUN[1], SUN[2]) > 0) return true;
      }
    }
  }
  for (let s = 3; s < 90; s += 3) {
    const x = px + SUN[0] * s, y = py + SUN[1] * s, z = pz + SUN[2] * s;
    if (y < hAt(x, z) - 0.4) return true;
  }
  return false;
}

// ---------- motif buffers ---------------------------------------------------------------
const MC = new Float32Array(N * 3);   // motif colour, sRGB 0..1
const MID = new Int32Array(N);       // 0 sky, 1 sea, 2 terrain, 3 far hills, 4 far cape, 5000+tree, 10000+box*16+face
const MZ = new Float32Array(N);      // depth
const MLIT = new Float32Array(N);    // direct sun 0..1
const MNX = new Float32Array(N), MNY = new Float32Array(N);
const TZ = new Float32Array(N), TXw = new Float32Array(N);
(function terrainColumns() {
  for (let X = 0; X < W; X++) {
    const dxr = (X + 0.5 - CX) / F;
    let ytop = H, z = 72;
    while (z < 1450 && ytop > 0) {
      const x = dxr * z;
      const h = hAt(x, z);
      const hh = h > 0 ? h : 0;
      const Y = CY - F * (hh - CAMH) / z;
      if (Y < ytop) {
        const ya = Math.max(0, Math.ceil(Y - 0.5));
        if (h > 0) for (let y = ya; y < ytop; y++) { const i = y * W + X; TZ[i] = z; TXw[i] = x; }
        ytop = Math.min(ytop, ya);
      }
      z += Math.max(0.2, z * 0.0014);
    }
  }
})();
TL_('columns');
function skyCol(X, Y) {
  const e = (CY - Y) / F;
  const t = clamp(e / 0.26, 0, 1);
  const hor = [0.87, 0.87, 0.82], mid = [0.68, 0.81, 0.91], top = [0.45, 0.67, 0.89];
  const c = t < 0.33 ? [lerp(hor[0], mid[0], t / 0.33), lerp(hor[1], mid[1], t / 0.33), lerp(hor[2], mid[2], t / 0.33)]
    : [lerp(mid[0], top[0], (t - 0.33) / 0.67), lerp(mid[1], top[1], (t - 0.33) / 0.67), lerp(mid[2], top[2], (t - 0.33) / 0.67)];
  const warm = 0.05 * sstep(1100, 2400, X) * (1 - t);
  return [c[0] + warm, c[1] + warm * 0.6, c[2] - warm * 0.5];
}
function farRidgeY(X) {
  const base = 330 - 55 * Math.exp(-Math.pow((X - 250) / 500, 2)) - 18 * Math.exp(-Math.pow((X - 1100) / 260, 2));
  return lerp(base, CY + 30, sstep(900, 1700, X)) + 12 * (fbm(X / 160, 0.5, 77, 3) - 0.5);
}
function farCapeY(X) { return CY - 1 - 26 * sstep(1950, 2330, X) * (0.8 + 0.2 * fbm(X / 80, 1.5, 78, 2)); }
const toneK = 1 / 2.35;
function tone(r, g, b, out, i) {
  out[i] = clamp(l2s(Math.pow(Math.max(r, 0) * toneK, 0.8)), 0, 1);
  out[i + 1] = clamp(l2s(Math.pow(Math.max(g, 0) * toneK, 0.8)), 0, 1);
  out[i + 2] = clamp(l2s(Math.pow(Math.max(b, 0) * toneK, 0.8)), 0, 1);
}
const AMB = [0.42, 0.58, 1.0];
(function shadeMotif() {
  for (let Y = 0; Y < H; Y++) {
    for (let X = 0; X < W; X++) {
      const i = Y * W + X;
      const dxr = (X + 0.5 - CX) / F, dyr = -(Y + 0.5 - CY) / F, m = Math.hypot(dxr, dyr, 1);
      const dx = dxr / m, dy = dyr / m, dz = 1 / m;
      const ti = Math.floor(Y / TILE) * TW + Math.floor(X / TILE);
      let best = 1e9, bb = null, bf = -1, bt = null;
      const lb = TLB[ti];
      for (let k = 0; k < lb.length; k++) {
        const b = lb[k];
        if (X < b.sb[0] - 1 || X > b.sb[2] + 1 || Y < b.sb[1] - 1 || Y > b.sb[3] + 1) continue;
        const h = hitBox(b, 0, CAMH, 0, dx, dy, dz, best);
        if (h && h.t < best) { best = h.t; bb = b; bf = h.face; }
        if (b.roof === 'dome') { const t = hitDome(b, 0, CAMH, 0, dx, dy, dz); if (t > 0 && t < best) { best = t; bb = b; bf = 7; } }
      }
      const lt = TLT[ti];
      for (let k = 0; k < lt.length; k++) {
        const t = lt[k];
        if (X < t.sb[0] - 1 || X > t.sb[2] + 1 || Y < t.sb[1] - 1 || Y > t.sb[3] + 1) continue;
        const tt = hitTree(t, 0, CAMH, 0, dx, dy, dz);
        if (tt > 0 && tt < best) { best = tt; bt = t; bb = null; }
      }
      const tz = TZ[i];
      const tTer = tz > 0 ? tz / dz : 1e9;
      let id, zdep, lit = 0;
      const o3 = i * 3;
      if ((bb || bt) && best < tTer) {
        const px = dx * best, py = CAMH + dy * best, pz = dz * best;
        let nrm, alb;
        if (bt) {
          nrm = [(px - bt.cx) / (bt.rx * bt.rx), (py - bt.cy) / (bt.ry * bt.ry), (pz - bt.cz) / (bt.rz * bt.rz)];
          const q = Math.hypot(nrm[0], nrm[1], nrm[2]); nrm = [nrm[0] / q, nrm[1] / q, nrm[2] / q];
          alb = bt.kind === 'cypress' ? [0.05, 0.09, 0.05] : bt.kind === 'pine' ? [0.08, 0.13, 0.06] : bt.kind === 'fig' ? [0.14, 0.24, 0.07] : [0.20, 0.24, 0.14];
          id = 5000 + bt.id;
        } else {
          if (bf === 7) { nrm = [px - bb.cx, py - bb.domeY, pz - bb.cz]; const q = Math.hypot(nrm[0], nrm[1], nrm[2]); nrm = [nrm[0] / q, nrm[1] / q, nrm[2] / q]; }
          else nrm = boxNormal(bb, bf);
          alb = MAT[bb.mat] || MAT.white;
          if (bf >= 5) alb = bb.kind === 'tower' ? [0.70, 0.40, 0.22] : MAT.tile;
          if (bb.kind === 'mole') alb = bf === 4 ? [0.86, 0.78, 0.62] : [0.74, 0.66, 0.54];
          id = 10000 + bb.id * 16 + (bf < 0 ? 4 : bf);
        }
        const ndl = nrm[0] * SUN[0] + nrm[1] * SUN[1] + nrm[2] * SUN[2];
        const vis = ndl > 0 ? (sunBlocked(px + nrm[0] * 0.06, py + nrm[1] * 0.06, pz + nrm[2] * 0.06, bb, bt) ? 0 : 1) : 0;
        const hy = bb ? clamp((py - bb.y0) / 10, 0, 1) : 0.5;
        const sky = 0.5 + 0.5 * nrm[1], bounce = (0.5 - 0.5 * nrm[1]) * (1.0 - 0.5 * hy);
        const sunE = 3.0 * Math.max(0, ndl) * vis;
        tone(alb[0] * (sunE + 0.6 * sky * AMB[0] + 0.6 * bounce), alb[1] * (sunE * 0.93 + 0.6 * sky * AMB[1] + 0.6 * bounce * 0.8),
             alb[2] * (sunE * 0.76 + 0.6 * sky * AMB[2] + 0.6 * bounce * 0.55), MC, o3);
        zdep = pz; lit = vis * Math.max(0, ndl);
        MNX[i] = nrm[0]; MNY[i] = nrm[1];
      } else if (tz > 0) {
        const x = TXw[i], z = tz, h = hAt(x, z), d = dAt(x, z), e = 0.7;
        const gx = (hAt(x + e, z) - hAt(x - e, z)) / (2 * e), gz = (hAt(x, z + e) - hAt(x, z - e)) / (2 * e);
        const nm = Math.hypot(gx, 1, gz), nrm = [-gx / nm, 1 / nm, -gz / nm];
        const ndl = nrm[0] * SUN[0] + nrm[1] * SUN[1] + nrm[2] * SUN[2];
        const vis = ndl > 0 ? (sunBlocked(x, h + 0.2, z, null, null) ? 0 : 1) : 0;
        const n1 = fbm(x / 26, z / 26, 41, 3), n2 = fbm(x / 8, z / 8, 43, 2);
        const inVil = (x > -78 && x < 42 && d > 5 && d < 96) ? 1 : 0;
        let alb;
        if (d < 8 && harbourX(x) > 0.5) alb = [0.66, 0.58, 0.46];
        else if (d < 5) alb = [0.44, 0.39, 0.32];
        else {
          const tdry = clamp((n1 - 0.40) * 3 + 0.3 * sstep(30, 0, d), 0, 1);
          const green = [0.10, 0.16, 0.06], dry = [0.50, 0.40, 0.20];
          alb = [lerp(green[0], dry[0], tdry), lerp(green[1], dry[1], tdry), lerp(green[2], dry[2], tdry)];
          if (inVil) alb = [lerp(alb[0], 0.56, 0.55), lerp(alb[1], 0.47, 0.55), lerp(alb[2], 0.34, 0.55)];
          if (n2 > 0.68 && !inVil) alb = [alb[0] * 0.7, alb[1] * 0.8, alb[2] * 0.7];
        }
        const sky = 0.5 + 0.5 * nrm[1], sunE = 3.0 * Math.max(0, ndl) * vis;
        let r = alb[0] * (sunE + 0.62 * sky * AMB[0] + 0.12), g = alb[1] * (sunE * 0.94 + 0.62 * sky * AMB[1] + 0.1), b = alb[2] * (sunE * 0.8 + 0.62 * sky * AMB[2] + 0.07);
        const hz = clamp((z - 320) / 1100, 0, 0.55), hc = [0.62 * 1.6, 0.70 * 1.6, 0.86 * 1.6];
        r = lerp(r, hc[0], hz); g = lerp(g, hc[1], hz); b = lerp(b, hc[2], hz);
        tone(r, g, b, MC, o3);
        id = 2; zdep = z; lit = vis * Math.max(0, ndl);
        MNX[i] = nrm[0]; MNY[i] = nrm[1];
      } else if (Y < CY) {
        let c;
        if (Y > farRidgeY(X) && X < 2000) {
          const sh = sstep(0.45, 0.62, fbm(X / 110 + 3, Y / 70, 93, 3));
          const c1 = [0.66, 0.72, 0.85], c2 = [0.76, 0.77, 0.83];
          c = [lerp(c1[0], c2[0], sh), lerp(c1[1], c2[1], sh), lerp(c1[2], c2[2], sh)];
          id = 3; zdep = 2500;
        } else if (Y > farCapeY(X)) { c = [0.67, 0.69, 0.80]; id = 4; zdep = 6000; }
        else { c = skyCol(X, Y); id = 0; zdep = 1e5; }
        MC[o3] = c[0]; MC[o3 + 1] = c[1]; MC[o3 + 2] = c[2];
      } else {
        id = 1; zdep = F * CAMH / Math.max(Y + 0.5 - CY, 0.01);
      }
      MID[i] = id; MZ[i] = zdep; MLIT[i] = lit;
    }
  }
})();
TL_('shade');
// the sea: colour by distance, shallows, reflections of the town
const SHORE_Y = new Float32Array(W).fill(-1);
for (let X = 0; X < W; X++) for (let Y = H - 1; Y >= 0; Y--) { if (MID[Y * W + X] !== 1) { SHORE_Y[X] = Y; break; } }
(function seaMotif() {
  for (let Y = CY; Y < H; Y++) for (let X = 0; X < W; X++) {
    const i = Y * W + X;
    if (MID[i] !== 1) continue;
    const z = MZ[i], x = (X + 0.5 - CX) * z / F, d = dAt(x, z);
    const far = clamp((z - 60) / 700, 0, 1);
    const deep = [0.11, 0.33, 0.63], mid = [0.17, 0.45, 0.74], farc = [0.21, 0.41, 0.72], hor = [0.18, 0.32, 0.62];
    let c = far < 0.5 ? [lerp(deep[0], mid[0], far * 2), lerp(deep[1], mid[1], far * 2), lerp(deep[2], mid[2], far * 2)]
      : [lerp(mid[0], farc[0], far * 2 - 1), lerp(mid[1], farc[1], far * 2 - 1), lerp(mid[2], farc[2], far * 2 - 1)];
    if (z > 2000) { const t = sstep(2000, 9000, z); c = [lerp(c[0], hor[0], t), lerp(c[1], hor[1], t), lerp(c[2], hor[2], t)]; }
    const fres = 0.08 + 0.38 * sstep(60, 900, z);
    const sk = skyCol(X, CY - (Y - CY));
    c = [lerp(c[0], sk[0], fres), lerp(c[1], sk[1], fres), lerp(c[2], sk[2], fres)];
    const sh = d > -60 ? Math.exp(d / 10) : 0;
    const tq = [0.22, 0.66, 0.64];
    c = [lerp(c[0], tq[0], 0.7 * sh), lerp(c[1], tq[1], 0.7 * sh), lerp(c[2], tq[2], 0.7 * sh)];
    const sy = SHORE_Y[X];
    if (sy > 0 && Y > sy && sy > CY - 400) {
      const dy = Y - sy;
      const ry = Math.round(sy - dy * 1.0 + 2.5 * Math.sin(Y * 0.8 + X * 0.03));
      const rx = clamp(Math.round(X + 3 * Math.sin(Y * 0.31 + X * 0.002)), 0, W - 1);
      if (ry > 0) {
        const j = ry * W + rx;
        if (MID[j] !== 0 && MID[j] !== 3) {
          const fade = Math.exp(-dy / 80) * 0.6;
          c = [lerp(c[0], MC[j * 3] * 0.8, fade), lerp(c[1], MC[j * 3 + 1] * 0.84, fade), lerp(c[2], MC[j * 3 + 2] * 0.9, fade)];
        }
      }
    }
    MC[i * 3] = c[0]; MC[i * 3 + 1] = c[1]; MC[i * 3 + 2] = c[2];
  }
})();
TL_('sea');
function showMotif(ctx) {
  const img = ctx.createImageData(W, H), D = img.data;
  for (let i = 0; i < N; i++) { D[i * 4] = MC[i * 3] * 255; D[i * 4 + 1] = MC[i * 3 + 1] * 255; D[i * 4 + 2] = MC[i * 3 + 2] * 255; D[i * 4 + 3] = 255; }
  ctx.putImageData(img, 0, 0);
}
