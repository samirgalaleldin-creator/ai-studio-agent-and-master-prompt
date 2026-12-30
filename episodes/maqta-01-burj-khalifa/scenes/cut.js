// One engineer's section through the tower and the ground, in metres. Ground level is 0 and depth is positive.
// Heights and depths share one scale. props.keys: [progress, x in metres, depth in metres, pixels per metre].
import { clamp, lerp, prog, ease, rng, noise1, hash, font, fit, rgba, mix, safe } from '/studio/engine/lib.js';
// Depths below ground from Poulos and Bunce (2008), Table 1 and page 5: ground +2.50 m DMD, raft base -7.55 m, pile length 47.45 m.
const RT = 6.35, RB = 10.05, TIP = 57.5, DIA = 1.5, HW = 54, RED = '#FF5A36', BONE = '#EFE7D8';
const PILES = Array.from({ length: 15 }, (_, i) => -49 + i * 7);
export function draw(ctx, c) {
  if (c.props.mode === 'falaj') return falaj(ctx, c);
  const { W, H, props: p } = c, u = c.local / Math.max(1, c.frames - 1), k = p.keys; let i = 1; while (i < k.length - 1 && u > k[i][0]) i++;
  const [a, x0, d0, s0] = k[i - 1], [b, x1, d1, s1] = k[i], q = ease.smooth(prog(u, a, b)), s = Math.exp(lerp(Math.log(s0), Math.log(s1), q)), w = Math.abs(s1 - s0) > .5 ? (s - s0) / (s1 - s0) : q, cx = lerp(x0, x1, w), cd = lerp(d0, d1, w);
  const cy = H * .46, v = { s, u, X: m => W / 2 + (m - cx) * s, Y: d => cy + (d - cd) * s, MX: x => cx + (x - W / 2) / s, D: y => cd + (y - cy) / s, cx, cd };
  const show = p.fade ? 1 - prog(u, ...p.fade) : p.hide ? 1 - prog(u, ...p.hide) : p.appear ? prog(u, ...p.appear) : p.built, raft = p.raftIn ? ease.inOut(prog(u, ...p.raftIn)) : p.raftDone || show, piles = i => p.pilesIn ? ease.inOut(prog(u, p.pilesIn[0] + hash(i + 3) * .16, p.pilesIn[1] - .16 + hash(i + 3) * .16)) : show;
  sky(ctx, c, v); tower(ctx, c, v, show); ground(ctx, c, v);
  foundation(ctx, c, v, raft, piles); notes(ctx, c, v, show); title(ctx, c, v);
}
function sky(ctx, c, v) {
  const g = ctx.createLinearGradient(0, 0, 0, c.H); g.addColorStop(0, '#9CC3CC'); g.addColorStop(.6, '#DCE4D6'); g.addColorStop(1, '#F4E3C0'); ctx.fillStyle = g; ctx.fillRect(0, 0, c.W, c.H);
  const y = v.Y(0), a = clamp(1 - v.s / 12); if (a <= 0) return;
  // A low, hazy skyline: generic blocks, for scale only
  for (const [L, col] of [[0, '#BFD0CC'], [1, '#A9C0BF']]) { ctx.fillStyle = rgba(col, a); for (let i = 0; i < 26; i++) { const w = 16 + hash(i + L * 60) * 26, h = (24 + hash(i + 9 + L * 60) ** 2 * (L ? 130 : 210)), m = -420 + i * 38 + L * 17; ctx.fillRect(v.X(m), y - h * v.s, w * v.s, h * v.s + 2); } }
}
// [height, half-width left, half-width right]: simplified setbacks, spiralling up
const STEP = [[0, 54, 54], [70, 54, 47], [120, 47, 47], [165, 47, 40], [215, 39, 40], [265, 39, 32], [315, 31, 32], [365, 31, 25], [412, 24, 25], [455, 24, 18], [500, 17, 18], [545, 17, 12], [585, 10, 12], [610, 9, 8], [640, 6, 6], [690, 3.6, 3.6], [740, 1.9, 1.9], [828, .5, .5]];
function tower(ctx, c, v, a) {
  if (a <= 0 || v.Y(0) < 0) return; const { X, Y, s } = v; ctx.save(); ctx.globalAlpha = a;
  for (let i = 0; i < STEP.length - 1; i++) {
    const [h, l, r] = STEP[i], h2 = STEP[i + 1][0], y = Y(-h2), hh = (h2 - h) * s + 1; if (y > c.H || y + hh < 0) continue;
    const bays = i > 13 ? 1 : 6; for (let j = 0; j < bays; j++) { const f = (j + .5) / bays, x = X(lerp(-l, r, j / bays)), w = (l + r) / bays * s + .6, core = Math.abs(f - .5) < .18; ctx.fillStyle = rgba(mix(core ? '#C9DEE2' : f < .5 ? '#8FB0BC' : '#3F6577', core ? '#5E8797' : '#234657', clamp(f * .7 + .1))); ctx.fillRect(x, y, w, hh); }
    if (i < 14) { ctx.fillStyle = 'rgba(20,45,58,.55)'; ctx.fillRect(X(-l), y, (l + r) * s, Math.max(1, .9 * s)); ctx.fillStyle = 'rgba(238,248,248,.4)'; for (let j = 1; j < 6; j++) ctx.fillRect(X(lerp(-l, r, j / 6)), y, Math.max(1, .35 * s), hh); }
  }
  if (s > 6) { const f = clamp((s - 6) / 8), top = Math.max(0, Y(-40)); ctx.fillStyle = `rgba(16,40,52,${.55 * f})`; for (let h = 0; h < 90; h += 4) { const y = Y(-h); if (y < -20 || y > c.H) continue; ctx.fillRect(X(-54), y - .7 * s, 108 * s, .7 * s); } ctx.fillStyle = `rgba(240,250,250,${.5 * f})`; for (let m = -54; m <= 54; m += 4.5) ctx.fillRect(X(m) - .12 * s, top, .24 * s, Y(0) - top); }
  ctx.restore();
}
const edge = (m, d, n) => d + (noise1(m / 9 + n * 40) - .5) * 1.8 + (noise1(m / 2.1 + n * 17) - .5) * .5;
function ground(ctx, c, v) {
  const { W, H } = c, { X, Y, MX, D, s } = v; if (Y(0) > H) return;
  const L = [[0, '#E6B96E', '#DDA658'], [3.7, '#C56A40', '#B65A37'], [9.8, '#D9984F', '#CC8544'], [16, '#B5563A', '#A54A34'], [26.5, '#C9805A', '#B96E4C'], [31, '#94432F', '#743327'], [71, '#5E2A22', '#4A201B'], [93.5, '#3E1A17', '#2E1311']];
  L.forEach(([d, a, b], n) => { const yy = Y(d); if (yy > H + 60) return; const g = ctx.createLinearGradient(0, yy, 0, Y(L[n + 1]?.[0] ?? d + 60)); g.addColorStop(0, a); g.addColorStop(1, b); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, H + 9); for (let x = 0; x <= W + 12; x += 12) ctx.lineTo(x, n ? Y(edge(MX(x), d, n)) : yy); ctx.lineTo(W + 12, H + 9); ctx.fill(); });
  // Bedding lines in the rock
  if (s > 4) for (let d = Math.max(9, Math.floor(D(0) / 2.2) * 2.2); d < Math.min(110, D(H)); d += 2.2) { const n = Math.round(d / 2.2); if (d > 9.8 && d < 16) continue; if (hash(n) < .3) continue; ctx.strokeStyle = `rgba(${hash(n + 5) > .5 ? '255,214,170' : '40,12,8'},${(.1 + hash(n + 9) * .13) * clamp((s - 4) / 8)})`; ctx.lineWidth = clamp(s * .12, 1.5, 14); ctx.beginPath(); for (let x = -20; x <= W + 20; x += 20) ctx.lineTo(x, Y(edge(MX(x), d, n + 7))); ctx.stroke(); }
  // Grains: two sizes cross-fade as the camera zooms, so texture never pops
  const base = Math.log2(46 / s); for (const o of [Math.floor(base), Math.floor(base) + 1]) {
    const cell = 2 ** o, al = 1 - Math.abs(o - base), x0 = Math.floor(MX(0) / cell), x1 = Math.ceil(MX(W) / cell), y0 = Math.max(0, Math.floor(D(0) / cell)), y1 = Math.ceil(D(H) / cell);
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const h = hash((i + 5000) * 131 + (j + 77) * 7919 + (o + 20) * 104729), m = (i + h) * cell, d = (j + hash(h * 1e6)) * cell; if (d < .15) continue; const sand = d < 3.7 || d > 9.8 && d < 16; if (!sand && h > .5) continue; const r = (sand ? 1.6 + h * 2.6 : 1.5 + h * 5) * (.8 + al * .5); ctx.fillStyle = h * 7 % 1 > .5 ? `rgba(255,226,178,${al * (sand ? .5 : .22)})` : `rgba(58,20,10,${al * (sand ? .3 : .26)})`; ctx.beginPath(); ctx.ellipse(X(m), Y(d), r * (sand ? 1 : 1.7), r * (sand ? 1 : .8), 0, 0, 7); ctx.fill(); }
  }
  ctx.strokeStyle = '#3A2114'; ctx.lineWidth = clamp(s * .12, 3, 7); ctx.beginPath(); ctx.moveTo(0, Y(0)); ctx.lineTo(W, Y(0)); ctx.stroke();
}
function concrete(ctx, v, x, y, w, h, seed) {
  if (w <= 0 || h <= 0) return; ctx.fillStyle = BONE; ctx.fillRect(x, y, w, h);
  if (v.s > 11) { ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); const cell = Math.max(.32, 22 / v.s), a = clamp((v.s - 11) / 20), m0 = Math.floor(v.MX(Math.max(0, x)) / cell), m1 = Math.ceil(v.MX(Math.min(1080, x + w)) / cell), d0 = Math.floor(v.D(Math.max(0, y)) / cell), d1 = Math.ceil(v.D(Math.min(1920, y + h)) / cell); for (let j = d0; j <= d1; j++) for (let i = m0; i <= m1; i++) { const q = hash((i + 900) * 613 + (j + 900) * 9973 + seed), r = cell * v.s * (.1 + q * .22); ctx.fillStyle = q > .5 ? `rgba(150,140,126,${.5 * a})` : `rgba(196,184,166,${.75 * a})`; ctx.beginPath(); ctx.ellipse(v.X((i + q) * cell), v.Y((j + hash(q * 1e6)) * cell), r * 1.25, r, q * 6, 0, 7); ctx.fill(); } ctx.restore(); }
}
function foundation(ctx, c, v, raft, piles) {
  const { X, Y, s } = v, dia = Math.max(DIA * s, 2.2), sink = c.props.friction ? Math.sin(c.t * 2) * 2 : 0;
  // A second row, further back
  if (s > 8 && s < 90) PILES.forEach((m, i) => { const q = piles(i + 40) * clamp((90 - s) / 40); if (q > 0) { ctx.fillStyle = `rgba(239,216,190,${.3 * q})`; ctx.fillRect(X(m + 3.5) - dia * .42, Y(RB), dia * .84, (TIP - RB) * s * piles(i + 40)); } });
  PILES.forEach((m, i) => { const q = piles(i), x = X(m) - dia / 2; if (q <= 0 || x > c.W || x + dia < 0) return; const h = (TIP - RB) * s * q; ctx.fillStyle = 'rgba(40,12,6,.35)'; ctx.fillRect(x - Math.max(1.5, s * .05), Y(RB), dia + Math.max(3, s * .1), h + s * .08); concrete(ctx, v, x, Y(RB) + sink, dia, h, i * 3); ctx.fillStyle = 'rgba(90,60,40,.28)'; ctx.fillRect(x + dia * .74, Y(RB), dia * .26, h);
    if (s > 100) { ctx.strokeStyle = 'rgba(96,72,58,.7)'; ctx.lineWidth = s * .035; for (const f of [.18, .5, .82]) { ctx.beginPath(); ctx.moveTo(x + dia * f, 0); ctx.lineTo(x + dia * f, c.H); ctx.stroke(); } ctx.lineWidth = s * .018; for (let d = Math.floor(v.D(0) / .5) * .5; d < v.D(c.H); d += .5) { ctx.beginPath(); ctx.moveTo(x + dia * .13, Y(d)); ctx.lineTo(x + dia * .87, Y(d)); ctx.stroke(); } } });
  if (raft > 0) { const w = HW * 2 * s * raft; concrete(ctx, v, X(0) - w / 2, Y(RT), w, (RB - RT) * s, 77); ctx.strokeStyle = '#4A2C1C'; ctx.lineWidth = clamp(s * .06, 1.5, 4); ctx.strokeRect(X(0) - w / 2, Y(RT), w, (RB - RT) * s); if (c.props.built) { ctx.fillStyle = '#C9BBA5'; for (let m = -48; m <= 48; m += 8) ctx.fillRect(X(m) - .5 * s, Y(0), s, RT * s); } }
}
function arrow(ctx, x, y, len, w, col, up = true) { const k = up ? -1 : 1; ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - w * .28, y); ctx.lineTo(x + w * .28, y); ctx.lineTo(x + w * .28, y + k * (len - w)); ctx.lineTo(x + w * .8, y + k * (len - w)); ctx.lineTo(x, y + k * len); ctx.lineTo(x - w * .8, y + k * (len - w)); ctx.lineTo(x - w * .28, y + k * (len - w)); ctx.closePath(); ctx.fill(); }
function tag(ctx, text, x, y, px, { fill = '#FFF6E6', bg = 'rgba(28,18,12,.86)', align = 'center', a = 1 } = {}) {
  if (a <= 0) return; ctx.save(); ctx.globalAlpha = a; font(ctx, px, { weight: 700, body: true, text }); const w = ctx.measureText(text).width + px * .9, x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x; ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(x0, y - px * .95, w, px * 1.65, 10); ctx.fill(); ctx.textAlign = 'center'; ctx.fillStyle = fill; ctx.fillText(text, x0 + w / 2, y + px * .2); ctx.restore();
}
function dim(ctx, x, y0, y1, p, col = RED) { if (p <= 0) return; const y = lerp(y0, y1, p); ctx.strokeStyle = col; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y); ctx.moveTo(x - 24, y0); ctx.lineTo(x + 24, y0); ctx.moveTo(x - 24, y); ctx.lineTo(x + 24, y); ctx.stroke(); }
function notes(ctx, c, v, show) {
  const { X, Y, s, u } = v, p = c.props, e = (a, b) => ease.out(prog(u, a, b));
  if (p.height) { const a = 1 - prog(u, .5, .58); if (a > 0) { ctx.save(); ctx.globalAlpha = a; const q = ease.inOut(prog(u, .06, .34)); dim(ctx, X(74), Y(0), Y(-828), q); tag(ctx, p.height, X(74) + 30, lerp(Y(0), Y(-828), .5), 64, { align: 'left', fill: '#fff', bg: RED, a: a * e(.2, .32) }); ctx.restore(); } }
  if (p.layers) { p.layers.forEach((t, i) => tag(ctx, t, c.W * .5, Y([1.85, 21, 43][i]) + 8, 50, { a: e(.04 + i * .2, .14 + i * .2) })); tag(ctx, 'أعماق الطبقات من دراسة الأساس، والرسم مبسّط', c.W * .5, Y(21) + 96, 28, { bg: 'rgba(28,18,12,.5)', a: e(.3, .4) }); }
  if (p.raft) { const q = e(.66, .8); dim(ctx, X(0) + 120, Y(RT), Y(RB), q); tag(ctx, p.raft, X(0) - 60, (Y(RT) + Y(RB)) / 2 + 8, 72, { fill: '#fff', bg: RED, a: q }); }
  if (p.depth) { const q = ease.inOut(prog(u, .66, .84)); dim(ctx, X(0), Y(RB), Y(TIP), q); tag(ctx, p.depth, X(0), (Y(RB) + Y(TIP)) / 2, 66, { fill: '#fff', bg: RED, a: e(.74, .84) }); }
  if (p.tip) { const a = e(.42, .55); PILES.forEach((m, i) => { const x = X(m); if (x < -60 || x > c.W + 60) return; ctx.globalAlpha = a; arrow(ctx, x, Y(TIP) + 74, 58, 26, '#FFD9A0'); ctx.globalAlpha = 1; const b = e(.6, .75); for (let d = TIP - 4; d > TIP - 22; d -= 3.4) for (const k of [-1, 1]) { if (Y(d) < 520) continue; ctx.globalAlpha = b; arrow(ctx, x + k * (DIA * s * .5 + 34), Y(d) - ((c.t * 34 + d * 9) % 26), 92, 36, RED); ctx.globalAlpha = 1; } }); tag(ctx, p.tip, X(0), Y(TIP) + 122, 46, { a }); }
  if (p.friction) {
    const a = e(.26, .36), x = X(0), hw = DIA * s / 2; for (let n = 0; n < 5; n++) { const y = 640 + n * 165, g = e(.32 + n * .05, .42 + n * .05); for (const k of [-1, 1]) { ctx.globalAlpha = g; arrow(ctx, x + k * (hw + 74), y + 66 - Math.sin(c.t * 3 - n * .6) * 12, 96 + n * 26, 58 + n * 7, RED); } } ctx.globalAlpha = a; arrow(ctx, x, 470 + Math.sin(c.t * 2) * 8, 150, 92, '#33241B', false); ctx.globalAlpha = 1;
    // Grains caught between pile and rock
    const r = rng(8); for (let n = 0; n < 90; n++) { const k = n % 2 ? 1 : -1, y = r() * c.H, o = r() * 26; ctx.fillStyle = rgba(r() > .5 ? '#FFD9A0' : '#6B2C1C', .85 * clamp((s - 70) / 60)); ctx.beginPath(); ctx.arc(x + k * (hw + o), y + Math.sin(c.t * 2 + n) * 3, 4 + r() * 8, 0, 7); ctx.fill(); }
    tag(ctx, 'وزن البرج', x + hw + 170, 540, 48, { a }); tag(ctx, 'احتكاك', x - hw - 236, 900, 54, { bg: RED, a: e(.5, .6) });
  }
  if (p.tests) {
    // Table 4: diameter and length of trial piles TP4, TP1, TP5, TP2, TP6, TP3, TP7A. Only the three wide ones carried the doubled load shown.
    const mine = [[.9, 47.1], [1.5, 45.15], [.9, 47.05], [1.5, 55.15], [.9, 36.51], [1.5, 35.15], [.9, 37.51]], t0 = 3.2;
    mine.forEach(([w, len], i) => { const g = ease.inOut(prog(u, .2 + i * .02, .32 + i * .02)), x = X(-24.6 + i * 7.7), big = w > 1, h = len * s; if (g <= 0) return; concrete(ctx, v, x - w * s / 2, Y(t0), w * s, h * g, i * 9);
      const b = e(.48, .56), f = e(.56, .68); if (!big) { ctx.fillStyle = `rgba(110,48,32,${.45 * b})`; ctx.fillRect(x - w * s / 2 - 1, Y(t0), w * s + 2, h * g); return; }
      ctx.strokeStyle = rgba(RED, b); ctx.lineWidth = 5; ctx.strokeRect(x - w * s / 2 - 3, Y(t0), w * s + 6, h * g); ctx.globalAlpha = b; arrow(ctx, x, Y(t0) - 78, 74, 50, '#33241B', false); for (let d = t0 + 5; d < t0 + len - 3; d += 7) for (const k of [-1, 1]) { ctx.globalAlpha = f; arrow(ctx, x + k * (w * s * .5 + 22), Y(d) + 40 - ((c.t * 26 + d * 5) % 16), 60, 24, RED); } ctx.globalAlpha = 1; });
    tag(ctx, p.tests, X(-1.5), Y(30), 60, { a: e(.26, .36) * (1 - prog(u, .5, .56)) }); tag(ctx, p.load, X(-1.5), Y(12), 54, { a: e(.52, .6) }); tag(ctx, p.tip2, X(-1.5), Y(52), 44, { a: e(.68, .78) });
  }
  if (p.gauge) { const g = e(.38, .5); if (g > 0) { const y = 960; ctx.save(); ctx.globalAlpha = g; ctx.fillStyle = 'rgba(28,18,12,.94)'; ctx.beginPath(); ctx.roundRect(100, y, 820, 400, 16); ctx.fill(); ctx.restore(); [[310, 230, '#A8947E'], [710, 140, RED]].forEach(([gx, len, col], i) => { const q = ease.inOut(prog(u, .46 + i * .08, .74 + i * .06)); ctx.fillStyle = `rgba(255,246,230,${.7 * g})`; ctx.fillRect(gx - 130, y + 94, 260, 4); if (q > 0) arrow(ctx, gx, y + 98, 66 + (len - 66) * q, 74, col, false); tag(ctx, p.gauge[i], gx, y + 56, 48, { bg: 'rgba(0,0,0,0)', a: g }); }); tag(ctx, p.foot, 510, y + 368, 28, { bg: 'rgba(0,0,0,0)', a: g }); } }
  if (p.glow) { const a = e(.3, .42); if (a > 0) { const x = X(0), y = Y(RB), y1 = Y(TIP), R = Math.max(230, 60 * s), g = ctx.createRadialGradient(x, (y + y1) / 2, 10, x, (y + y1) / 2, R); g.addColorStop(0, rgba(RED, .55 * a)); g.addColorStop(1, rgba(RED, 0)); ctx.save(); ctx.beginPath(); ctx.rect(0, Y(0), c.W, c.H); ctx.clip(); ctx.fillStyle = g; ctx.fillRect(x - R, y - R, R * 2, R * 3); ctx.restore(); ctx.globalAlpha = a; const n = 5, gap = 18 * s; for (let i = 0; i < n; i++) for (const d of s > 5 ? [22, 38, 54] : [TIP]) arrow(ctx, x + (i - 2) * Math.max(gap, 30), Y(d) + 10 - ((c.t * 26 + i * 7) % 14), clamp(11 * s, 62, 100), clamp(4.6 * s, 18, 44), s > 5 ? RED : '#FFE3C2'); ctx.globalAlpha = 1; } }
}
function title(ctx, c, v) {
  const s = safe(c.W, c.H), rtlX = s.r + 40, wide = v.s > 6, f = fit(ctx, c.props.title, wide ? s.r - s.l : 540, wide ? 160 : 460, wide ? 100 : 118, { weight: 700, lead: 1.32 }), out = c.props.fade ? 1 - prog(v.u, .5, .6) : 1, late = c.props.glow ? ease.out(prog(v.u, .5, .62)) : 1;
  const enter = i => c.still || c.local === 0 && c.shot.id === 'S01' ? 1 : ease.out(prog(c.t, i * .08 - .2, .35 + i * .08)); font(ctx, f.px, { weight: 700, text: c.props.title });
  // Over busy ground or glass the title sits on a plate; over open sky it stands alone.
  const plate = clamp(prog(v.s, 5, 9)); if (plate > 0) { const w = Math.max(...f.lines.map(l => ctx.measureText(l).width)) + 72; ctx.globalAlpha = out * enter(0); ctx.fillStyle = `rgba(28,18,12,${.92 * plate})`; ctx.beginPath(); ctx.roundRect(rtlX - w + 36, s.t - 6, w, f.lines.length * f.px * f.lead + 46, 14); ctx.fill(); }
  f.lines.forEach((l, i) => { const p = enter(i); ctx.globalAlpha = p * out; ctx.fillStyle = rgba(mix('#1E2F38', '#FFF6E6', plate)); font(ctx, f.px, { weight: 700, text: l }); ctx.fillText(l, rtlX, s.t + f.px + 6 + i * f.px * f.lead + (1 - p) * 24); }); ctx.globalAlpha = 1;
}
// Closing picture: a falaj in section. Shafts from the surface, one gently sloping tunnel, water moving by gravity.
function falaj(ctx, c) {
  const { W, H, t } = c, top = x => 850 + (noise1(x / 260 + 3) - .5) * 130 + (noise1(x / 90) - .5) * 26, tun = x => 1180 + (W - x) * .055, z = 1 + t / c.dur * .03; ctx.save(); ctx.translate(W / 2, 1000); ctx.scale(z, z); ctx.translate(-W / 2, -1000);
  const g = ctx.createLinearGradient(0, 0, 0, 900); g.addColorStop(0, '#173A4A'); g.addColorStop(.75, '#D98A5B'); g.addColorStop(1, '#F6CE93'); ctx.fillStyle = g; ctx.fillRect(-60, -60, W + 120, H + 120);
  const e = ctx.createLinearGradient(0, 800, 0, H); e.addColorStop(0, '#E0A457'); e.addColorStop(.25, '#B8683A'); e.addColorStop(1, '#4A2018'); ctx.fillStyle = e; ctx.beginPath(); ctx.moveTo(-60, H + 60); for (let x = -60; x <= W + 60; x += 12) ctx.lineTo(x, top(x)); ctx.lineTo(W + 60, H + 60); ctx.fill();
  const r = rng(4); for (let i = 0; i < 900; i++) { const x = r() * W, y = 860 + r() * (H - 860), k = r(); if (y < top(x) + 10) continue; ctx.fillStyle = k > .5 ? 'rgba(255,222,170,.28)' : 'rgba(50,18,8,.25)'; ctx.beginPath(); ctx.ellipse(x, y, 2 + k * 4, 1.5 + k * 2, 0, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#24110C'; for (let i = 0; i < 5; i++) { const x = 130 + i * 205; ctx.fillRect(x - 19, top(x) - 4, 38, tun(x) - top(x)); } ctx.strokeStyle = '#24110C'; ctx.lineWidth = 92; ctx.beginPath(); ctx.moveTo(-70, tun(-70)); ctx.lineTo(W + 70, tun(W + 70)); ctx.stroke();
  for (let i = 0; i < 5; i++) { const x = 130 + i * 205, y = top(x); ctx.fillStyle = '#F2C688'; ctx.beginPath(); ctx.ellipse(x, y + 2, 58, 19, 0, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#24110C'; ctx.fillRect(x - 19, y - 14, 38, 18); const b = ctx.createLinearGradient(0, y, 0, tun(x) + 30); b.addColorStop(0, 'rgba(255,224,164,.55)'); b.addColorStop(1, 'rgba(255,224,164,.05)'); ctx.fillStyle = b; ctx.fillRect(x - 15, y, 30, tun(x) - y + 26); }
  ctx.strokeStyle = '#2FB6B4'; ctx.lineWidth = 32; ctx.beginPath(); ctx.moveTo(-70, tun(-70) + 29); ctx.lineTo(W + 70, tun(W + 70) + 29); ctx.stroke(); ctx.strokeStyle = 'rgba(226,255,250,.85)'; ctx.lineWidth = 4; ctx.lineCap = 'round'; for (let i = 0; i < 16; i++) { const x = W + 80 - ((i * 83 + t * 230) % (W + 200)), y = tun(x) + 18 + hash(i) * 22; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 46, y + 2.5); ctx.stroke(); } ctx.restore();
  const s = safe(W, H), p = ease.out(prog(t, -.3, .3)), q = ease.out(prog(t, .5, 1)); ctx.fillStyle = `rgba(255,246,230,${p})`; font(ctx, 230, { weight: 700, text: 'م' }); ctx.fillText(c.props.title, s.r + 20, s.t + 210); font(ctx, 60, { weight: 600, text: 'م' }); ctx.fillStyle = `rgba(255,246,230,${q})`; ctx.fillText(c.props.next, s.r + 20, s.t + 370);
}
