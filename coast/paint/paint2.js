// ======================================================================
//  The water, the rock we stand on, boats, the lights and the accents.
// ======================================================================
// --- a wave field on the water plane (world x, z): +1 the backs that mirror the pale sky, -1 the faces that hold the deep
function waveAt(x, z) {
  const a = Math.sin(x * 0.55 + z * 0.95 + 1.3 * Math.sin(x * 0.11 + z * 0.07));
  const b = Math.sin(x * -0.31 + z * 1.6 + 2.1);
  const c = Math.sin(x * 0.9 + z * 0.4 + 0.7);
  return clamp(0.55 * a + 0.35 * b + 0.25 * c + 0.6 * (fbm(x / 9, z / 9, 61, 2) - 0.5), -1.3, 1.3);
}
function seaZ(Y) { return F * CAMH / Math.max(Y + 0.5 - CY, 0.5); }
// --- the rock in the near corner: limestone facets in screen space
const ROCK_TOP = [[-20, 1135], [110, 1160], [250, 1205], [370, 1252], [462, 1318], [548, 1392], [612, 1462], [668, 1540], [700, 1610]];
const ROCKS_SMALL = [[805, 1560, 95, 30]];
function rockXAtY(y) {
  for (let k = 0; k < ROCK_TOP.length - 1; k++) { const a = ROCK_TOP[k], b = ROCK_TOP[k + 1]; if (y >= a[1] && y <= b[1]) return a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]); }
  return y < ROCK_TOP[0][1] ? -100 : 700;
}
function rockEdgeY(x) {
  for (let k = 0; k < ROCK_TOP.length - 1; k++) {
    const a = ROCK_TOP[k], b = ROCK_TOP[k + 1];
    if (x >= a[0] && x <= b[0]) { const t = (x - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * t + 7 * (fbm(x / 40, 3.3, 71, 2) - 0.5); }
  }
  return 1e9;
}
const RID = new Int32Array(N).fill(-1);   // rock facet id
const RCELL = [];
(function buildRock() {
  const R = makeRng(909);
  const inMain = (x, y) => y > rockEdgeY(x);
  const inSmall = (x, y) => { for (let k = 0; k < ROCKS_SMALL.length; k++) { const r = ROCKS_SMALL[k]; const dx = (x - r[0]) / r[2], dy = (y - r[1]) / r[3]; if (dx * dx + dy * dy * (dy < 0 ? 1.6 : 0.8) < 1 + 0.25 * (fbm(x / 14, y / 14, 72 + k, 2) - 0.5)) return k + 1; } return 0; };
  // seeds; each facet takes the rock's coherent lie at its seed, turned a little
  for (let k = 0; k < 230; k++) {
    const x = R() * 980 - 20, y = 1120 + R() * 500;
    const sm = inSmall(x, y);
    if (!inMain(x, y) && !sm) continue;
    const big = 0.8 + 1.1 * clamp((1600 - y) / 450 * 0.5 + (700 - x) / 700 * 0.5, 0, 1);
    const n1 = fbm(x / 260, y / 260, 81, 2) - 0.5, n2 = fbm(x / 110, y / 110, 82, 2) - 0.5;
    let nx = 0.05 + 1.3 * n1 + 0.25 * (R() - 0.5), ny = 0.82 + 0.5 * n2 + 0.2 * (R() - 0.5), nz = 0.5 + 0.2 * (R() - 0.5);
    const toWater = sm ? 30 * (R()) : rockXAtY(y) - x;
    if (toWater < 90) { const t = 1 - toWater / 90; nx = lerp(nx, 0.75 + 0.3 * (R() - 0.5), t * 0.85); ny = lerp(ny, 0.25, t * 0.6); }
    // strata: some facets are the risers of ledges, facing us and in half shade
    if (R() < 0.22) { ny *= 0.25; nz = 0.9; nx -= 0.3; }
    const m = Math.hypot(nx, ny, nz); nx /= m; ny /= m; nz /= m;
    RCELL.push({ x, y, nx, ny, nz, big, small: sm });
  }
  // nearest seed per pixel (with a little warp so facet edges are not ruler-straight)
  for (let y = 1100; y < H; y++) for (let x = 0; x < 1000; x++) {
    const sm = inSmall(x, y);
    if (!inMain(x, y) && !sm) continue;
    const wx = x + 9 * (vnoise(x / 30, y / 30, 74) - 0.5), wy = y + 9 * (vnoise(x / 30, y / 30, 75) - 0.5);
    let best = 1e9, bi = -1;
    for (let k = 0; k < RCELL.length; k++) {
      const c = RCELL[k];
      if ((c.small || 0) !== sm) continue;
      const d = ((wx - c.x) * (wx - c.x) + (wy - c.y) * (wy - c.y) * 1.8) / (c.big * c.big);
      if (d < best) { best = d; bi = k; }
    }
    RID[y * W + x] = bi;
  }
})();
const SUNS = [SUN[0], SUN[1], -SUN[2]];       // the sun in screen-facing terms (x right, y up, z toward us)
function rockColour(c, y) {
  const ndl = c.nx * SUNS[0] + c.ny * SUNS[1] + c.nz * SUNS[2];
  const lit = clamp((ndl - 0.25) * 1.6, 0, 1);
  const sunC = [0.97, 0.86, 0.66], halfC = [0.80, 0.62, 0.52], shadeC = [0.40, 0.38, 0.56];
  let col = lit > 0.5 ? [lerp(halfC[0], sunC[0], (lit - 0.5) * 2), lerp(halfC[1], sunC[1], (lit - 0.5) * 2), lerp(halfC[2], sunC[2], (lit - 0.5) * 2)]
    : [lerp(shadeC[0], halfC[0], lit * 2), lerp(shadeC[1], halfC[1], lit * 2), lerp(shadeC[2], halfC[2], lit * 2)];
  if (lit < 0.3 && y > 1350) col = [col[0] * 0.95, col[1] * 1.02 + 0.02, col[2]];
  return { col, lit };
}

function paintRock() {
  // first a brush lay-in so nothing of the ground is left, then knife planes per facet
  for (let k = 0; k < RCELL.length; k++) {
    const c = RCELL[k], { col } = rockColour(c, c.y), fid = k, sz = 40 * c.big;
    for (let j = 0; j < 3; j++) {
      stroke({ path: line(c.x + PR.gauss() * sz * 0.3, c.y + PR.gauss() * sz * 0.3, PR() * 3.14, sz * 1.4, 0), w: sz, col: lin(col.map((v) => v * 0.94)), load: 1.2, press: 0.9, reach: 8,
               end: 'lift', shape: 'flat', relief: 0.2, pickup: 0.3, dry: -0.3, mask: (idx) => RID[idx] === fid ? 1 : 0 });
    }
  }
  for (let k = 0; k < RCELL.length; k++) {
    const c = RCELL[k];
    const { col, lit } = rockColour(c, c.y);
    const fid = k, sz = 30 * c.big;
    const a0 = Math.atan2(-c.ny, c.nx) + Math.PI / 2 + PR.gauss() * 0.3;
    for (let j = 0; j < 6; j++) {
      const x = c.x + PR.gauss() * sz * 0.55, y = c.y + PR.gauss() * sz * 0.45;
      if (RID[IDX(x, y)] !== fid) continue;
      const v = 1 + (PR() - 0.5) * 0.1;
      const cc = lin([clamp(col[0] * v, 0, 1), clamp(col[1] * v, 0, 1), clamp(col[2] * v * (1 + (PR() - 0.5) * 0.06), 0, 1)]);
      stroke({ path: line(x, y, a0 + PR.gauss() * 0.25, sz * (0.9 + PR() * 0.9), 0), w: sz * (0.7 + 0.5 * PR()), col: cc, col2: lin([clamp(col[0] * 1.05, 0, 1), col[1], col[2] * 0.95]), mix2: 0.2,
               load: lit > 0.5 ? 1.2 : 0.85, press: 0.9, shape: 'knife', end: 'stop', reach: 2.5 + PR() * 2, pickup: 0.35, relief: lit > 0.5 ? 1.35 : 0.55,
               mask: (idx) => RID[idx] === fid ? 1 : 0 });
    }
  }
  // cracks along some facet seams, darker where the facet beneath is in shade
  for (let y = 1110; y < H; y += 4) for (let x = 0; x < 1000; x += 4) {
    const i = y * W + x, r = RID[i];
    if (r < 0) continue;
    const rr = RID[i + 4], rd = RID[i + 4 * W];
    if (((rr >= 0 && rr !== r) || (rd >= 0 && rd !== r)) && PR() < 0.07) {
      const lt = rockColour(RCELL[r], y).lit;
      const a = PR() < 0.6 ? -0.25 + PR.gauss() * 0.3 : PR() * Math.PI;
      stroke({ path: line(x, y, a, 14 + PR() * 34, PR.gauss() * 3), w: 2.5 + PR() * 3.5, col: lt > 0.5 ? lin([0.42, 0.30, 0.30]) : lin([0.18, 0.16, 0.26]), load: 0.85, press: 0.7, end: 'flick',
               shape: 'round', reach: 3, pickup: 0.5, relief: 0.3, mask: (idx) => RID[idx] >= 0 ? 1 : 0 });
    }
  }
  // the wet dark foot where the water laps
  for (let y = 1140; y < H; y += 7) {
    const x = rockXAtY(y);
    if (PR() < 0.4) continue;
    stroke({ path: line(x - 6, y + 4, 0.9 + PR.gauss() * 0.3, 18 + PR() * 20, 0), w: 6 + PR() * 7, col: lin([0.30, 0.28, 0.32]), col2: lin([0.20, 0.34, 0.34]), mix2: 0.4, load: 0.7, press: 0.7,
             end: 'lift', shape: 'filbert', reach: 3, pickup: 0.5, relief: 0.35, mask: (idx) => RID[idx] >= 0 ? 1 : 0 });
  }
}

function seaOK(idx) { return MID[idx] === 1 && RID[idx] < 0; }
function paintSea() {
  const deepC = lin([0.05, 0.15, 0.45]), faceC = lin([0.16, 0.50, 0.78]), tqC = lin([0.16, 0.60, 0.66]);
  // 1) the body of the water in perspective bands: troughs deep, faces bright, backs pale with sky
  for (let Y = CY + 1; Y < H + 40;) {
    const z = seaZ(Y);
    const w = clamp(0.42 * F / z, 2.5, 84);
    const dy = Math.max(1.5, w * 0.42);
    const nearT = clamp((Y - CY) / 700, 0, 1);
    for (let X = -60 - PR() * w * 3; X < W + 60;) {
      const len = w * (2.5 + PR() * 5) * (z > 500 ? 1.6 : 1);
      const sx = X + len * 0.5, sy = Y + PR.gauss() * dy * 0.3;
      const i = IDX(sx, sy);
      if (seaOK(i)) {
        const zz = seaZ(sy), xw = (sx - CX) * zz / F;
        const wv = waveAt(xw, zz);
        const base = pc(mcAt(i), { sat: 1.2 });
        const skyC = pc(skyCol(sx, CY - (sy - CY) * 0.25), { sat: 1.1 });
        let c, c2;
        if (wv < -0.5) { c = pmix(base, deepC, 0.42 + 0.25 * nearT); c2 = pmix(c, lin([0.18, 0.14, 0.45]), 0.3); }
        else if (wv < 0.05) { c = pmix(base, deepC, 0.12); c2 = pmix(c, faceC, 0.25); }
        else if (wv < 0.65) { c = pmix(base, faceC, 0.25 + 0.25 * nearT); c2 = pmix(c, tqC, 0.35); }
        else { c = pmix(base, skyC, 0.3 + 0.2 * (1 - nearT)); c2 = pmix(c, faceC, 0.3); }
        c = jitter(c, 0.035);
        // the path rides the swell: a gentle S
        const amp = w * (0.15 + 0.25 * nearT) * (PR() - 0.5) * 2;
        const a = PR.gauss() * (0.015 + 0.05 * nearT);
        const ca = Math.cos(a), sa = Math.sin(a);
        const path = [];
        for (let q = 0; q <= 3; q++) { const t = q / 3 - 0.5, px = t * len, py = amp * Math.sin((t + 0.5) * Math.PI * (1 + PR() * 0.6)); path.push([sx + px * ca - py * sa, sy + px * sa + py * ca]); }
        stroke({ path, w: w * (0.75 + 0.5 * PR()), col: c, col2: jitter(c2, 0.04), mix2: 0.32, load: 0.85 + 0.4 * PR(), press: 0.8 + 0.25 * PR(),
                 reach: 5 + 6 * PR(), end: pickEnd(0.45), tail: 0.3 + 0.4 * PR(), shape: PR() < 0.55 ? 'filbert' : 'flat', relief: 0.5 + 0.5 * nearT, pickup: 0.55,
                 mask: (idx) => seaOK(idx) ? 1 : 0, pr: pres() });
      }
      X += len * (0.42 + 0.4 * PR());
    }
    Y += dy * (0.7 + 0.6 * PR());
  }
  // 2) reflections of the village: vertical touches pulled down from the shore, then broken by ripples
  for (let X = 0; X < W; X += 2) {
    const sy = SHORE_Y[X];
    if (sy < CY - 500 || sy < 0 || PR() > 0.6) continue;
    const dy = 5 + Math.pow(PR(), 1.5) * 170;
    const y = sy + dy, i = IDX(X, y);
    if (!seaOK(i)) continue;
    const c = jitter(pc(mcAt(i), { sat: 1.25 }), 0.04);
    stroke({ path: line(X, y, Math.PI / 2 + PR.gauss() * 0.04, 10 + PR() * 30, PR.gauss() * 1.5), w: 3.5 + PR() * 6, col: c, load: 0.9, press: 0.8, reach: 4, end: 'lift', shape: 'flat',
             relief: 0.55, pickup: 0.45, mask: (idx) => seaOK(idx) ? 1 : 0 });
  }
  for (let k = 0; k < 1100; k++) {
    const X = PR() * W, sy = SHORE_Y[X | 0];
    if (sy < 0) continue;
    const y = sy + 3 + Math.pow(PR(), 1.25) * 180, i = IDX(X, y);
    if (!seaOK(i)) continue;
    const z = seaZ(y), xw = (X - CX) * z / F, wv = waveAt(xw * 1.7, z * 1.7);
    if (Math.abs(wv) < 0.3) continue;
    const base = wv > 0 ? pc(skyCol(X, CY - 250), { sat: 1.1 }) : lin([0.08, 0.22, 0.56]);
    const c = jitter(pmix(pc(mcAt(i)), base, 0.5), 0.05);
    stroke({ path: line(X, y, PR.gauss() * 0.03, 16 + PR() * 44, PR.gauss() * 2), w: 2.5 + PR() * 4, col: c, load: 0.85, press: 0.8, reach: 4, end: pickEnd(0.5), shape: 'filbert',
             relief: 0.5, pickup: 0.45, mask: (idx) => seaOK(idx) ? 1 : 0 });
  }
  // 3) turquoise over the pale bottom near our rock, cut by the darker weed
  for (let k = 0; k < 160; k++) {
    const y = 1150 + PR() * 460, xr = rockXAtY(Math.min(y, 1600));
    const x = xr + 10 + Math.pow(PR(), 1.4) * 380;
    const i = IDX(x, y);
    if (!seaOK(i)) continue;
    const near = clamp(1 - (x - xr) / 380, 0, 1);
    const c = jitter(PR() < 0.75 ? pmix(lin([0.16, 0.60, 0.62]), lin([0.40, 0.80, 0.70]), PR() * near) : lin([0.08, 0.30, 0.40]), 0.05);
    const w = 16 + PR() * 30;
    stroke({ path: line(x, y, 0.45 + PR.gauss() * 0.3, w * (2 + 3 * PR()), PR.gauss() * w * 0.4), w, col: c, col2: lin([0.12, 0.42, 0.56]), mix2: 0.3, load: 0.9, press: 0.85,
             reach: 5, end: pickEnd(0.45), shape: 'filbert', relief: 0.65, pickup: 0.55, opacity: 0.35 + 0.6 * near, mask: (idx) => seaOK(idx) ? 1 : 0 });
  }
}
function rockXAt(y) { // the rock's right edge at a row
  for (let k = 0; k < ROCK_TOP.length - 1; k++) { const a = ROCK_TOP[k], b = ROCK_TOP[k + 1]; if (y >= a[1] && y <= b[1]) return a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]); }
  return y < ROCK_TOP[0][1] ? -100 : 700;
}

// --- boats: a fishing boat riding at anchor off the headland, small ones at the quay, a far sail
function polyMask(poly) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const p of poly) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
  x0 = Math.floor(x0) - 1; y0 = Math.floor(y0) - 1; x1 = Math.ceil(x1) + 1; y1 = Math.ceil(y1) + 1;
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, M = new Uint8Array(bw * bh);
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
    const px = x0 + x + 0.5, py = y0 + y + 0.5;
    let ins = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i], b = poly[j];
      if ((a[1] > py) !== (b[1] > py) && px < (b[0] - a[0]) * (py - a[1]) / (b[1] - a[1]) + a[0]) ins = !ins;
    }
    M[y * bw + x] = ins ? 1 : 0;
  }
  return (idx) => { const x = idx % W - x0, y = ((idx / W) | 0) - y0; return (x < 0 || y < 0 || x >= bw || y >= bh) ? 0 : M[y * bw + x]; };
}
function boat(xw, zw, lenM, dir, hull, band, opt) {
  opt = opt || {};
  const yW = CY + F * CAMH / zw, s = F / zw;
  const L = lenM * s, Hh = 0.85 * s;
  const cx = CX + F * xw / zw;
  const bowX = cx + dir * L * 0.5, sternX = cx - dir * L * 0.5;
  const X = (t) => lerp(sternX, bowX, t);
  const sheer = (t) => yW - Hh * (1 + 0.5 * Math.pow(t, 2.4)) + Hh * 0.08 * Math.sin(t * Math.PI);
  const keel = (t) => t < 0.82 ? yW : yW - (t - 0.82) / 0.18 * Hh * 1.2;
  const top = [], bot = [];
  for (let k = 0; k <= 12; k++) { const t = k / 12; top.push([X(t), sheer(t)]); bot.push([X(t), keel(t) + (t < 0.82 ? 1 : 0)]); }
  const poly = top.concat(bot.reverse());
  const m = polyMask(poly);
  // reflection: the hull broken and pulled down by the ripples
  const R = makeRng(((xw * 13) | 0) + 77);
  for (let k = 0; k < 14; k++) {
    const t = R(), y = yW + 2 + Math.pow(R(), 0.8) * Hh * 1.8;
    const c = R() < 0.55 ? pmix(lin(hull), lin([0.18, 0.40, 0.70]), 0.35 + 0.3 * R()) : pmix(lin(band), lin([0.12, 0.30, 0.6]), 0.5);
    stroke({ path: line(X(t), y, R.gauss() * 0.03, L * (0.1 + 0.25 * R()), R.gauss()), w: Math.max(2, Hh * (0.18 + 0.2 * R())), col: c, load: 0.8, press: 0.8, reach: 4, end: 'lift', shape: 'flat', relief: 0.45, pickup: 0.5, mask: seaMask });
  }
  // the hull side, laid along its length
  const rows = Math.max(2, Math.round(Hh * 1.3 / Math.max(3, Hh * 0.45)));
  for (let r = 0; r < rows; r++) {
    const f = (r + 0.5) / rows;
    const pts = [];
    for (let k = 0; k <= 4; k++) { const t = -0.04 + k / 4 * 1.08; pts.push([X(t), lerp(sheer(clamp(t, 0, 1)), keel(clamp(t, 0, 1)), f)]); }
    const shadeBelow = f > 0.6;
    const c = shadeBelow ? pmix(lin(hull), lin([0.42, 0.46, 0.72]), 0.35) : jitter(lin(hull), 0.02);
    stroke({ path: pts, w: Hh * 1.3 / rows * 1.5, col: c, col2: lin(hull), mix2: 0.2, load: 1.15, press: 0.9, reach: 12, end: 'stop', shape: 'flat', relief: 1.0, pickup: 0.2, mask: m, wobble: 0.01 });
  }
  // the coloured band under the gunwale, the rail, and a glint of the far gunwale's inside
  const bandPts = [], railPts = [], inPts = [];
  for (let k = 0; k <= 4; k++) { const t = k / 4; bandPts.push([X(t), sheer(t) + Hh * 0.22]); railPts.push([X(t), sheer(t) + 0.5]); inPts.push([X(t * 0.92 + 0.02), sheer(t * 0.92 + 0.02) - Hh * 0.12]); }
  stroke({ path: inPts, w: Math.max(2, Hh * 0.22), col: lin([0.30, 0.20, 0.16]), load: 1, press: 0.8, reach: 12, end: 'lift', shape: 'flat', relief: 0.4 });
  stroke({ path: bandPts, w: Math.max(2, Hh * 0.3), col: lin(band), col2: pmix(lin(band), lin([1, 1, 1]), 0.15), mix2: 0.3, load: 1.05, press: 0.85, reach: 12, end: 'stop', shape: 'flat', relief: 0.8, mask: m });
  stroke({ path: railPts, w: Math.max(1.5, Hh * 0.12), col: lin([0.52, 0.32, 0.16]), load: 1.0, press: 0.7, reach: 14, end: 'flick', shape: 'round', relief: 0.6 });
  return { yW, L, Hh, X, sheer, s };
}
function seaMask(idx) { return MID[idx] === 1 && RID[idx] < 0 ? 1 : 0; }
function paintBoats() {
  const b = boat(23, 100, 6.8, -1, [0.96, 0.95, 0.91], [0.10, 0.36, 0.68]);
  // a little wheelhouse, its shaded side, a mast with a furled sail
  const hx0 = b.X(0.28), hx1 = b.X(0.45), hy = b.sheer(0.36);
  const wh = polyMask([[hx0, hy - b.Hh * 0.1], [hx1, hy - b.Hh * 0.1], [hx1 - 3, hy - b.Hh * 1.05], [hx0 + 2, hy - b.Hh * 1.0]]);
  for (let k = 0; k < 3; k++) stroke({ path: [[Math.min(hx0, hx1) - 4, hy - b.Hh * (0.25 + k * 0.3)], [Math.max(hx0, hx1) + 4, hy - b.Hh * (0.25 + k * 0.3)]], w: b.Hh * 0.45, col: jitter(lin([0.95, 0.93, 0.88]), 0.02), load: 1.2, press: 0.9, reach: 8, end: 'stop', shape: 'flat', relief: 1.1, mask: wh });
  stroke({ path: [[hx0 + (hx1 - hx0) * 0.25, hy - b.Hh * 0.6], [hx0 + (hx1 - hx0) * 0.55, hy - b.Hh * 0.62]], w: b.Hh * 0.28, col: lin([0.14, 0.18, 0.30]), load: 1, press: 0.8, reach: 8, end: 'stop', shape: 'flat', relief: 0.5 });
  stroke({ path: [[Math.max(hx0, hx1) - 2, hy - b.Hh * 0.1], [Math.max(hx0, hx1) - 3, hy - b.Hh * 1.0]], w: 4, col: lin([0.52, 0.56, 0.80]), load: 1, press: 0.8, reach: 8, end: 'stop', shape: 'flat', relief: 0.6 });
  const mx = b.X(0.66), my = b.sheer(0.66);
  stroke({ path: [[mx, my], [mx + 1.5, my - b.Hh * 3.4]], w: 2.6, col: lin([0.40, 0.26, 0.15]), load: 1, press: 0.8, reach: 12, end: 'lift', shape: 'round', relief: 0.5 });
  stroke({ path: [[mx + 1, my - b.Hh * 0.6], [mx + 2, my - b.Hh * 2.6]], w: 5, col: lin([0.86, 0.80, 0.66]), load: 1.1, press: 0.8, reach: 8, end: 'flick', shape: 'filbert', relief: 0.9 });
  // boats at the quay
  boat(-30, 221, 5.4, 1, [0.93, 0.92, 0.88], [0.62, 0.17, 0.12]);
  boat(-12, 228, 4.6, -1, [0.14, 0.32, 0.56], [0.93, 0.91, 0.85]);
  boat(-47, 211, 4.8, 1, [0.93, 0.90, 0.84], [0.16, 0.48, 0.38]);
  // far out on the open sea: one sail catching the sun
  const zf = 1900, sx = CX + F * 600 / zf, sy = CY + F * CAMH / zf;
  stroke({ path: [[sx - 1, sy - 1], [sx + 10, sy - 1]], w: 3, col: lin([0.85, 0.86, 0.86]), load: 1, press: 0.8, reach: 8, end: 'stop', shape: 'flat', relief: 0.5 });
  stroke({ path: [[sx + 4, sy - 3], [sx + 5, sy - 20]], w: 6, col: lin([1.0, 0.98, 0.93]), load: 1.25, press: 0.85, reach: 8, end: 'flick', shape: 'flat', relief: 1.3 });
}

// --- windows, doors, shutters: placed on the facades in the world, a few, not all
function paintOpenings() {
  const R = makeRng(515);
  for (const b of BOX) {
    if (b.kind !== 'house' && b.kind !== 'church' && b.kind !== 'chapel' && b.kind !== 'tower') continue;
    for (const face of [0, 1, 3]) {
      const fid = 10000 + b.id * 16 + face, f = FACES.get(fid);
      if (!f || f.px.length < 260) continue;
      const lit = f.lit;
      const half = face === 0 ? b.hx : b.hz;
      const ground = Math.max(b.y0 + 0.8, hAt(b.cx - b.ez[0] * b.hz, b.cz - b.ez[1] * b.hz) + 0.2);
      const storeys = Math.max(1, Math.floor((b.y1 - ground - 0.4) / 2.9));
      const cols = Math.max(1, Math.floor((half * 2 - 1.2) / 2.8));
      for (let s = 0; s < storeys; s++) for (let c = 0; c < cols; c++) {
        if (R() > (b.kind === 'tower' ? 0.9 : (lit > 0.15 ? 0.32 : 0.14))) continue;
        const u = -half + 1.4 + (c + 0.5) * (half * 2 - 2.8) / cols + (R() - 0.5) * 0.3;
        const yy = ground + 1.5 + s * 2.9 + (s === 0 && R() < 0.4 ? -0.4 : 0);
        let wx, wz;
        if (face === 0) { wx = b.cx + b.ex[0] * u - b.ez[0] * (b.hz + 0.05); wz = b.cz + b.ex[1] * u - b.ez[1] * (b.hz + 0.05); }
        else { const sg = face === 1 ? 1 : -1; wx = b.cx + b.ex[0] * sg * (b.hx + 0.05) + b.ez[0] * u; wz = b.cz + b.ex[1] * sg * (b.hx + 0.05) + b.ez[1] * u; }
        const p = proj(wx, yy, wz), pt = proj(wx, yy + (s === 0 && R() < 0.5 ? 2.0 : 1.25), wz);
        const i = IDX(p[0], p[1]);
        if (MID[i] !== fid || MID[IDX(pt[0], pt[1])] !== fid) continue;
        const hpx = Math.abs(p[1] - pt[1]) * 0.85, wpx = Math.max(2.2, hpx * 0.62 * (face === 0 ? 1 : 0.6));
        if (MID[IDX(p[0] - wpx, p[1])] !== fid || MID[IDX(p[0] + wpx, p[1])] !== fid) continue;
        let col;
        if (lit > 0.15) {
          const r = R();
          col = r < 0.42 ? lin([0.10, 0.14, 0.26]) : (r < 0.7 ? lin([0.10, 0.36, 0.52]) : (r < 0.85 ? lin([0.16, 0.42, 0.30]) : lin([0.42, 0.20, 0.14])));
        } else col = pmix(pc(mcAt(i)), lin([0.12, 0.13, 0.30]), 0.6);
        stroke({ path: [[p[0], p[1]], [pt[0] + (R() - 0.5) * 0.6, pt[1] + hpx * 0.15]], w: wpx, col, load: 0.95, press: 0.85, reach: 6, end: R() < 0.5 ? 'stop' : 'lift', shape: R() < 0.5 ? 'flat' : 'filbert', relief: 0.4, pickup: 0.35, wobble: 0.04, mask: maskId(fid, 0, 0) });
      }
    }
  }
  // the belfry: dark arched openings near the top of the tower
  const tw = BOX.find((b) => b.kind === 'tower');
  if (tw) for (const face of [0, 1]) {
    const u = 0, yy = tw.y1 - 2.6;
    let wx, wz;
    if (face === 0) { wx = tw.cx - tw.ez[0] * (tw.hz + 0.05); wz = tw.cz - tw.ez[1] * (tw.hz + 0.05); }
    else { wx = tw.cx + tw.ex[0] * (tw.hx + 0.05); wz = tw.cz + tw.ex[1] * (tw.hx + 0.05); }
    const p = proj(wx, yy, wz), pt = proj(wx, yy + 2.0, wz);
    if (MID[IDX(p[0], p[1])] < 10000) continue;
    stroke({ path: [[p[0], p[1]], [pt[0], pt[1]]], w: Math.abs(p[1] - pt[1]) * (face === 0 ? 0.55 : 0.35), col: lin([0.12, 0.12, 0.25]), load: 1, press: 0.8, reach: 6, end: 'flick', shape: 'filbert', relief: 0.4 });
  }
}
// --- bougainvillea and a little life on the walls
function paintFlowers() {
  const R = makeRng(717);
  let placed = 0;
  for (const b of BOX) {
    if (b.kind !== 'house' || b.row > 3 || b.dazzle || R() > 0.3) continue;
    const fid = 10000 + b.id * 16, f = FACES.get(fid);
    if (!f || f.px.length < 1500 || f.lit < 0.2) continue;
    const u = (R() < 0.5 ? -1 : 1) * b.hx * (0.55 + 0.3 * R());
    const wx = b.cx + b.ex[0] * u - b.ez[0] * (b.hz + 0.3), wz = b.cz + b.ex[1] * u - b.ez[1] * (b.hz + 0.3);
    const g = Math.max(b.y0 + 0.5, hAt(wx, wz));
    const s = F / wz, top = proj(wx, g + 3.4 + R() * 1.2, wz);
    if (MID[IDX(top[0], top[1])] !== fid) continue;
    // leaves first, then the flowers cascading from a ledge, wider above, trailing below
    for (let k = 0; k < 34; k++) {
      const leaf = k < 12;
      const t = Math.pow(R(), 0.8);
      const x = top[0] + R.gauss() * s * (1.3 - 0.6 * t), y = top[1] + t * s * 2.6 + R.gauss() * s * 0.25;
      const c = leaf ? lin([0.10 + 0.08 * R(), 0.26 + 0.1 * R(), 0.10]) : (R() < 0.55 ? lin([0.78, 0.08, 0.40]) : (R() < 0.6 ? lin([0.90, 0.26, 0.55]) : lin([0.60, 0.05, 0.30])));
      stroke({ path: line(x, y, Math.PI / 2 + R.gauss() * 0.8, s * (0.35 + R() * 0.5), 0), w: s * (0.28 + R() * 0.3), col: c, load: 1.1, press: 0.85, reach: 3, end: R() < 0.5 ? 'flick' : 'stop',
               shape: 'round', relief: 0.9, pickup: 0.25, wobble: 0.1 });
    }
    if (++placed >= 3) break;
  }
}

// --- the lights: after the film has set, the sun laid on thick
function paintLights() {
  const faces = [...FACES.values()].filter((f) => f.id >= 10000 && (f.lit > 0.55 || (BOX[Math.floor((f.id - 10000) / 16)].dazzle && (f.id - 10000) % 16 === 0)) && f.px.length > 40);
  for (const f of faces) {
    const fid = f.id, bi = Math.floor((fid - 10000) / 16), face = (fid - 10000) % 16, b = BOX[bi];
    if (face >= 5 || b.kind === 'mole') continue;
    const dz = !!b.dazzle && face === 0;
    const fw = f.x1 - f.x0 + 1, fh = f.y1 - f.y0 + 1, area = f.px.length;
    const w = clamp(Math.min(fw, fh) * 0.6, 3, 30);
    const n = dz ? Math.round(area / (w * w * 1.2)) : Math.max(1, Math.round(area / (w * w * 5) * (f.lit - 0.35) * 2.5));
    const strength = clamp((f.lit - 0.42) / 0.35, 0, 1);
    for (let k = 0; k < n; k++) {
      const i = f.px[(PR() * area) | 0];
      const x = i % W, y = (i / W) | 0;
      const c0 = mcAt(i);
      if (lum(c0) < 0.72) continue;
      const vert = PR() < 0.7;
      const len = vert ? clamp(fh * (0.4 + 0.5 * PR()), w, w * 4) : clamp(fw * (0.4 + 0.5 * PR()), w, w * 4);
      const a = vert ? Math.PI / 2 + PR.gauss() * 0.04 : faceAxis(b, face) + PR.gauss() * 0.04;
      let c = pc(c0, { sat: 1.2, val: 1.03 });
      if (dz) c = pmix(lin([1.0, 0.985, 0.94]), lin([1.0, 0.95, 0.82]), PR() * 0.35);
      else c = jitter(pmix(lin([0.96, 0.91, 0.80]), lin([0.99, 0.96, 0.88]), strength), 0.015);
      stroke({ path: line(x, y, a, len, PR.gauss() * 1.5), w: w * (0.8 + 0.4 * PR()), col: c, col2: lin([1.0, 0.95, 0.84]), mix2: 0.15, load: dz ? 1.35 : 1.0 + 0.2 * strength,
               press: 0.85, reach: 6, end: PR() < 0.5 ? 'stop' : 'lift', shape: 'flat', relief: dz ? 1.7 : 1.2, pickup: 0.15, mask: maskId(fid, ji(), ji()), wobble: 0.02 });
    }
  }
  // light on the water: a few bold strokes of pale sky on the backs of the swell, loaded, running dry at the end
  const R = makeRng(818);
  const spots = [[1480, 1000, 0.9], [1720, 1080, 1.1], [1250, 1170, 1.3], [2080, 1150, 1.2], [1600, 1330, 1.6], [950, 1060, 0.9], [2230, 960, 0.8], [1160, 905, 0.65], [1960, 1440, 1.7], [880, 1350, 1.4]];
  for (const [x, y, s] of spots) {
    const xx = x + R.gauss() * 30 * s, yy = y + R.gauss() * 6 * s;
    if (!seaMask(IDX(xx, yy))) continue;
    const c = pmix(lin([0.80, 0.90, 0.94]), lin([0.97, 0.95, 0.86]), R() * 0.7);
    const len = (90 + R() * 120) * s;
    stroke({ path: [[xx - len / 2, yy], [xx, yy - (2 + R() * 4) * s], [xx + len / 2, yy + R.gauss() * 3 * s]], w: (7 + R() * 5) * s, col: c, col2: lin([0.50, 0.78, 0.88]), mix2: 0.3, load: 1.0, press: 0.8,
             reach: 4, end: 'lift', tail: 0.45, shape: 'flat', relief: 1.1, pickup: 0.25, mask: seaMask });
  }
  // the foam where the water meets the rock
  for (let y = 1140; y < H; y += 6) {
    const x = rockXAtY(y);
    if (x < 0 || x > 1000) continue;
    if (R() < 0.45) continue;
    const c = pmix(lin([0.95, 0.96, 0.95]), lin([0.70, 0.86, 0.88]), R() * 0.5);
    stroke({ path: line(x + 6 + R() * 18, y, 0.5 + R.gauss() * 0.4, 18 + R() * 40, R.gauss() * 4), w: 5 + R() * 9, col: c, load: 0.7, press: 0.7, reach: 3, end: 'flick', shape: 'filbert', relief: 0.9, pickup: 0.3, dry: 0.05,
             mask: (idx) => RID[idx] < 0 ? 1 : 0 });
  }
}

// ======================================================================
function paintAll() {
  makeLinen(11, 3.2);
  ground(hex('#c69a72'), 3, 0.22);
  for (let i = 0; i < N; i++) if (RID[i] >= 0) CAT[i] = 3;
  LOG('ground');
  layIn(); LOG('lay-in');
  dryCanvas(0.6);
  paintSky(); LOG('sky');
  paintFar(); LOG('far');
  paintTerrain(); LOG('terrain');
  // the village and its trees, from the back to the front
  const list = [...FACES.values()].sort((a, b) => b.z - a.z);
  for (const f of list) { if (f.id >= 10000) paintFace(f); else paintTree(f); }
  LOG('village');
  paintSea(); LOG('sea');
  paintRock(); LOG('rock');
  dryCanvas(0);
  paintBoats();
  paintOpenings();
  paintFlowers();
  paintLights(); LOG('lights');
}
