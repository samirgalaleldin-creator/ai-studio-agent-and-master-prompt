// One continuous descent. Depth and zoom come from props.keys: [progress, metres, pixels per metre].
// The depth ruler, sea surface, Titanic, seafloor and Everest are drawn to the same metre scale.
import { clamp, lerp, prog, ease, rng, noise1, hash, font, fit, rgba, mix, safe } from '/studio/engine/lib.js';
const WATER = [[-60, '#F6C98A'], [0, '#46C4C4'], [40, '#1593AE'], [120, '#0B5D8A'], [220, '#083A63'], [500, '#05213F'], [1000, '#030F20'], [2000, '#020912'], [11000, '#01050B']];
const water = d => { for (let i = 1; i < WATER.length; i++) if (d <= WATER[i][0]) return mix(WATER[i - 1][1], WATER[i][1], prog(d, WATER[i - 1][0], WATER[i][0])); return mix(WATER.at(-1)[1], WATER.at(-1)[1], 0); };
const BOTTOM = 10935, WRECK = 3800;
function camera(keys, u) {
  let i = 1; while (i < keys.length - 1 && u > keys[i][0]) i++; const [a, d0, s0] = keys[i - 1], [b, d1, s1] = keys[i], p = ease.smooth(prog(u, a, b));
  return { d: lerp(d0, d1, p), s: Math.exp(lerp(Math.log(s0), Math.log(s1), p)) };
}
export function draw(ctx, c) { return c.props.mode === 'column' ? column(ctx, c) : dive(ctx, c); }

function dive(ctx, c) {
  const { W, H, props } = c, u = c.local / Math.max(1, c.frames - 1), cam = camera(props.keys, u), prev = camera(props.keys, Math.max(0, u - 1 / c.frames)), cy = H * .56, Y = d => cy + (d - cam.d) * cam.s, D = y => cam.d + (y - cy) / cam.s;
  const speed = (cam.d - prev.d) * cam.s;
  const g = ctx.createLinearGradient(0, 0, 0, H); for (let i = 0; i <= 16; i++) g.addColorStop(i / 16, rgba(water(Math.max(D(H * i / 16), .01)))); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (cam.d < 420) rays(ctx, c, clamp(1 - cam.d / 300), Y(0));
  if (cam.d > 700) lamp(ctx, c, clamp((cam.d - 700) / 400), cy);
  snow(ctx, c, cam, speed, .3, 90, 3); 
  if (cam.d > 6500) walls(ctx, c, cam, D);
  if (Y(0) > -80) surface(ctx, c, Y(0), cam.s);
  if (cam.d > 250 && cam.d < 420) diver(ctx, W * .47, Y(332.2), cam.s * 1.9, c.T, clamp(prog(cam.s, 22, 60)));
  if (cam.d > 3300 && cam.d < 4300) titanic(ctx, c, Y(WRECK), cam.s);
  if (cam.d > 8200 && cam.d < 8500) fish(ctx, W * .54, Y(8336), cam.s * 5, c.T, clamp(prog(cam.s, 25, 90)));
  if (Y(BOTTOM) < H + 200) floor(ctx, c, Y(BOTTOM), cam.s);
  snow(ctx, c, cam, speed, 1, 46, 7);
  ruler(ctx, c, cam, Y, D); hud(ctx, c, cam, u, Y);
}
function rays(ctx, c, a, y0) {
  ctx.save(); ctx.globalCompositeOperation = 'screen'; const top = Math.max(y0, -200);
  for (let i = 0; i < 8; i++) { const x = c.W * (.02 + i * .14) + Math.sin(c.T * .5 + i * 1.7) * 40, w = 50 + hash(i) * 90, g = ctx.createLinearGradient(0, top, 0, c.H); g.addColorStop(0, rgba('#BFF6EE', .3 * a * (.5 + .5 * Math.sin(c.T * .8 + i * 2)))); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + w * .5, top); ctx.lineTo(x + w * 2.4 - 160, c.H); ctx.lineTo(x - 200, c.H); ctx.fill(); }
  ctx.restore();
}
function lamp(ctx, c, a, cy) { const g = ctx.createRadialGradient(c.W * .54, cy, 30, c.W * .54, cy, c.W * .85), k = a * (1 + .03 * Math.sin(c.T * 7)); g.addColorStop(0, rgba('#3E8F9C', .5 * k)); g.addColorStop(.45, rgba('#17505F', .3 * k)); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, c.W, c.H); }
// Marine snow. When the camera falls fast each fleck stretches into a streak.
function snow(ctx, c, cam, speed, depth, n, seed) {
  const r = rng(seed * 31), dim = cam.d < 60 ? .35 : .8, span = c.H + 400, travel = cam.d * lerp(5, 9, depth);
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) { const x = (r() * c.W + Math.sin(c.T * .4 + i) * 14 * depth), sz = (1 + r() * 2.6) * (.6 + depth), y = (((r() * span - travel * (.6 + r() * .6) - c.T * 14) % span) + span) % span - 200, l = Math.min(260, Math.abs(speed) * (.35 + depth * .8)); ctx.strokeStyle = rgba('#CFEFF0', (.16 + r() * .4) * dim * (l > 40 ? .7 : 1)); ctx.lineWidth = sz; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + l + .1); ctx.stroke(); }
}
function surface(ctx, c, y, s) {
  const W = c.W, wave = x => Math.sin(x / 130 + c.T * 1.5) * 9 + Math.sin(x / 57 - c.T * 2.1) * 5, sky = ctx.createLinearGradient(0, Math.min(y - 900, 0), 0, y); sky.addColorStop(0, '#0E3A55'); sky.addColorStop(.55, '#E8895B'); sky.addColorStop(1, '#FFD9A0');
  ctx.fillStyle = sky; ctx.beginPath(); ctx.moveTo(0, -50); ctx.lineTo(W, -50); for (let x = W; x >= 0; x -= 20) ctx.lineTo(x, y + wave(x)); ctx.closePath(); ctx.fill();
  // Low sun and its glow
  ctx.save(); ctx.clip(); const sg = ctx.createRadialGradient(W * .3, y - 40, 20, W * .3, y - 40, 420); sg.addColorStop(0, 'rgba(255,246,214,1)'); sg.addColorStop(.16, 'rgba(255,240,196,.95)'); sg.addColorStop(.2, 'rgba(255,214,150,.45)'); sg.addColorStop(1, 'rgba(255,200,130,0)'); ctx.fillStyle = sg; ctx.fillRect(0, y - 500, W, 600); ctx.restore();
  // Small research boat, about 14 m long at this scale
  const L = 14 * s, bx = W * .66, by = y + wave(bx) + 4; ctx.save(); ctx.translate(bx, by); ctx.rotate(Math.sin(c.T * 1.3) * .025); ctx.fillStyle = '#10222E'; ctx.beginPath(); ctx.moveTo(-L * .5, -L * .1); ctx.lineTo(L * .56, -L * .15); ctx.quadraticCurveTo(L * .48, L * .03, L * .38, L * .07); ctx.lineTo(-L * .44, L * .07); ctx.closePath(); ctx.fill(); ctx.fillRect(-L * .16, -L * .27, L * .34, L * .17); ctx.fillRect(-L * .06, -L * .37, L * .18, L * .11); ctx.fillRect(L * .02, -L * .58, L * .016, L * .22); ctx.fillStyle = '#FFC93C'; for (let i = 0; i < 4; i++) ctx.fillRect(-L * .13 + i * L * .08, -L * .235, L * .045, L * .06); ctx.fillRect(-L * .5, -L * .035, L * 1, L * .018); ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 4; ctx.beginPath(); for (let x = 0; x <= W; x += 16) x ? ctx.lineTo(x, y + wave(x)) : ctx.moveTo(x, y + wave(x)); ctx.stroke();
}
function diver(ctx, x, y, s, T, a) {
  // s = pixels per metre of body. Drawn enlarged so the figure reads on a phone.
  ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y + Math.sin(T * 1.4) * 6); ctx.scale(s, s); ctx.rotate(-.28);
  const cone = ctx.createLinearGradient(.8, 0, 2.5, .2); cone.addColorStop(0, 'rgba(255,244,200,.75)'); cone.addColorStop(1, 'rgba(255,244,200,0)'); ctx.fillStyle = cone; ctx.beginPath(); ctx.moveTo(.86, .05); ctx.lineTo(3.4, -.65); ctx.lineTo(3.4, 1.15); ctx.closePath(); ctx.fill();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; const k = Math.sin(T * 3) * .13, limb = (w, col, p) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); p.forEach((q, i) => i ? ctx.lineTo(...q) : ctx.moveTo(...q)); ctx.stroke(); };
  const fin = (px, py, ang) => { ctx.save(); ctx.translate(px, py); ctx.rotate(ang); ctx.fillStyle = '#FFC93C'; ctx.beginPath(); ctx.moveTo(.04, -.05); ctx.lineTo(-.5, -.13); ctx.lineTo(-.5, .1); ctx.lineTo(.04, .05); ctx.closePath(); ctx.fill(); ctx.restore(); };
  limb(.13, '#16303F', [[-.3, .06], [-.72, .1 + k], [-1.12, .02 + k * 1.6]]); fin(-1.12, .02 + k * 1.6, k); limb(.15, '#24485A', [[-.3, .02], [-.74, -.02 - k], [-1.14, -.08 - k * 1.6]]); fin(-1.14, -.08 - k * 1.6, -k);
  limb(.3, '#24485A', [[-.28, .02], [.34, 0]]); for (const o of [-.24, -.4]) limb(.13, o < -.3 ? '#C9D6D8' : '#E9F1EF', [[-.26, o], [.3, o]]); limb(.05, '#0C1B25', [[.32, -.32], [.5, -.24], [.6, -.02]]);
  limb(.11, '#2C566A', [[.3, .06], [.5, .28], [.8, .12]]); ctx.fillStyle = '#1B3746'; ctx.beginPath(); ctx.arc(.56, -.02, .15, 0, 7); ctx.fill(); ctx.fillStyle = '#8FE3E0'; ctx.beginPath(); ctx.ellipse(.66, 0, .06, .09, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#FFF4C8'; ctx.beginPath(); ctx.arc(.86, .06, .055, 0, 7); ctx.fill();
  const r = rng(5); for (let i = 0; i < 12; i++) { const q = (r() + T * .35) % 1; ctx.globalAlpha = a * (1 - q) * .8; ctx.strokeStyle = '#DFF8F6'; ctx.lineWidth = .018; ctx.beginPath(); ctx.arc(.62 + q * .5 + Math.sin(T * 3 + i) * .05, -.2 - q * 2.2, .03 + r() * .06, 0, 7); ctx.stroke(); }
  ctx.restore();
}
function ridge(ctx, W, H, y, amp, step, seed, fill) { ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(0, H + 300); for (let x = 0; x <= W; x += step) ctx.lineTo(x, y + (noise1(x / 170 + seed) - .5) * amp + (noise1(x / 34 + seed) - .5) * amp * .25); ctx.lineTo(W, H + 300); ctx.fill(); }
function titanic(ctx, c, y, s) {
  // The bow section, roughly 140 m of a 269 m ship.
  const { W, H } = c, L = 140 * s, h = 24 * s; ridge(ctx, W, H, y - 10, 34, 14, 3, '#0A2630');
  ctx.save(); ctx.translate(W * .54, y + 6); ctx.rotate(.045); const x0 = -L / 2, x1 = L / 2;
  const hull = ctx.createLinearGradient(0, -h * 1.5, 0, h * .3); hull.addColorStop(0, '#6E8583'); hull.addColorStop(.4, '#3B5A5E'); hull.addColorStop(1, '#122E37');
  // Upper decks, broken toward the stern
  ctx.fillStyle = '#4B6B6C'; ctx.beginPath(); ctx.moveTo(x0 + L * .02, -h); ctx.lineTo(x0 + L * .05, -h * 1.38); ctx.lineTo(x0 + L * .1, -h * 1.2); ctx.lineTo(x0 + L * .15, -h * 1.62); ctx.lineTo(x0 + L * .56, -h * 1.62); ctx.lineTo(x0 + L * .58, -h); ctx.fill();
  ctx.fillStyle = '#0D2832'; for (let r = 0; r < 2; r++) for (let i = 0; i < 17; i++) if (hash(i * 3 + r * 50) > .14) ctx.fillRect(x0 + L * (.165 + i * .023), -h * (1.5 - r * .26), L * .013, h * .13);
  ctx.fillStyle = hull; ctx.beginPath(); ctx.moveTo(x1, -h * 1.12); ctx.lineTo(x1 - L * .018, h * .3); ctx.lineTo(x0 + L * .03, h * .3); const br = rng(12); for (let i = 0; i < 9; i++) ctx.lineTo(x0 + L * (br() * .055), h * .3 - (i + 1) / 9 * h * 1.3); ctx.lineTo(x0 + L * .7, -h); ctx.lineTo(x0 + L * .73, -h * 1.12); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#08202A'; for (let r = 0; r < 3; r++) for (let i = 0; i < 40; i++) if (hash(i + r * 71) > .2) { ctx.beginPath(); ctx.arc(x0 + L * (.08 + i * .022), -h * (.74 - r * .22), h * .032, 0, 7); ctx.fill(); }
  // Rust icicles hang from every edge
  for (let i = 0; i < 70; i++) { const px = x0 + L * (.05 + hash(i + 300) * .93), len = h * (.1 + hash(i + 400) * .5); ctx.fillStyle = rgba('#B8683A', .25 + hash(i + 500) * .4); ctx.beginPath(); ctx.moveTo(px - 2.5, -h * .98); ctx.lineTo(px + 2.5, -h * .98); ctx.lineTo(px, -h * .98 + len); ctx.fill(); }
  ctx.strokeStyle = '#A9C2BD'; ctx.lineWidth = Math.max(1.5, s * .35); ctx.beginPath(); ctx.moveTo(x0 + L * .74, -h * 1.27); ctx.lineTo(x1 - L * .004, -h * 1.27); for (let i = 0; i < 15; i++) { const q = x0 + L * (.745 + i * .0178); ctx.moveTo(q, -h * 1.27); ctx.lineTo(q, -h * 1.1); } ctx.stroke();
  ctx.lineWidth = s * .9; ctx.strokeStyle = '#5D7A79'; ctx.beginPath(); ctx.moveTo(x0 + L * .69, -h); ctx.lineTo(x0 + L * .5, -h * 1.9); ctx.stroke(); ctx.fillStyle = '#4B6B6C'; ctx.beginPath(); ctx.moveTo(x1 - L * .06, -h * .82); ctx.lineTo(x1 - L * .035, -h * .5); ctx.lineTo(x1 - L * .085, -h * .5); ctx.fill(); ctx.restore();
  const sweep = c.W * (.3 + .5 * (.5 + .5 * Math.sin(c.t * .7))); ctx.save(); ctx.globalCompositeOperation = 'screen'; const g = ctx.createRadialGradient(sweep, y - h * .7, 10, sweep, y - h * .7, 330); g.addColorStop(0, 'rgba(205,238,222,.62)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, y - 700, W, 1200); ctx.restore();
  ridge(ctx, W, H, y + h * .24, 26, 12, 9, '#071B24');
}
function fish(ctx, x, y, s, T, a) {
  // A snailfish: soft, pale, no scales, tail tapering to a ribbon. Enlarged so it can be seen.
  ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y + Math.sin(T * 1.1) * 10); ctx.scale(s * .9, s * .9); const w = u => Math.sin(T * 4.2 - u * 4.4) * .11 * u * u, top = [], bot = [];
  for (let i = 0; i <= 26; i++) { const u = i / 26, r = u < .22 ? .17 * Math.sqrt(1 - ((u - .22) / .22) ** 2) : .17 * Math.pow(1 - (u - .22) / .78, 1.25) + .006; top.push([.42 - u * 1.05, w(u) - r * .85]); bot.push([.42 - u * 1.05, w(u) + r]); }
  const path = k => { ctx.beginPath(); [...top.map(([a, b], i) => [a, b - k * Math.sin(Math.PI * clamp((i - 8) / 18))]), ...bot.map(([a, b], i) => [a, b + k * Math.sin(Math.PI * clamp((i - 9) / 17))]).reverse()].forEach((p, i) => i ? ctx.lineTo(...p) : ctx.moveTo(...p)); ctx.closePath(); };
  ctx.shadowColor = 'rgba(255,210,214,.55)'; ctx.shadowBlur = 50; ctx.fillStyle = 'rgba(247,205,206,.34)'; path(.055); ctx.fill(); const g = ctx.createLinearGradient(.4, -.15, -.6, .15); g.addColorStop(0, '#FFEDE8'); g.addColorStop(.35, '#F6C6C4'); g.addColorStop(1, '#C98E9A'); ctx.fillStyle = g; path(0); ctx.fill(); ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(214,120,128,.4)'; ctx.beginPath(); ctx.ellipse(.2, .06, .13, .075, 0, 0, 7); ctx.fill();
  const f = Math.sin(T * 5) * .25; ctx.save(); ctx.translate(.17, .05); ctx.rotate(.75 + f); ctx.fillStyle = 'rgba(255,232,228,.72)'; ctx.beginPath(); ctx.moveTo(0, -.03); ctx.quadraticCurveTo(-.2, -.1, -.3, -.02); ctx.quadraticCurveTo(-.2, .09, 0, .04); ctx.fill(); ctx.strokeStyle = 'rgba(200,120,130,.5)'; ctx.lineWidth = .005; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(-.02, 0); ctx.lineTo(-.26, -.05 + i * .025); ctx.stroke(); } ctx.restore();
  ctx.fillStyle = '#1A0F18'; ctx.beginPath(); ctx.arc(.325, -.045, .019, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(.331, -.051, .006, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(140,70,84,.8)'; ctx.lineWidth = .008; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(.405, .035); ctx.quadraticCurveTo(.36, .055, .325, .04); ctx.stroke(); ctx.restore();
}
function walls(ctx, c, cam, D) {
  const { W, H } = c, close = clamp((cam.d - 6500) / 4400), k = clamp(cam.s, 4, 12);
  for (const [layer, col] of [[0, '#06202B'], [1, '#04141C']]) for (const side of [0, 1]) { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(side ? W + 9 : -9, -9); for (let y = -9; y <= H + 9; y += 14) { const q = cam.d * k + y, w = W * (.05 + close * .14) * (layer ? .62 : 1) + (noise1(q / 260 + side * 90 + layer * 40) - .5) * 150 + (noise1(q / 48 + side * 7) - .5) * 44; ctx.lineTo(side ? W - w : w, y); } ctx.lineTo(side ? W + 9 : -9, H + 9); ctx.fill(); }
}
function floor(ctx, c, y, s) {
  const { W, H } = c; ridge(ctx, W, H, y - 30, 60, 14, 21, '#10323B'); ridge(ctx, W, H, y, 20, 12, 33, '#1D4A50');
  const g = ctx.createLinearGradient(0, y, 0, y + 420); g.addColorStop(0, 'rgba(1,5,11,0)'); g.addColorStop(1, 'rgba(1,5,11,1)'); ctx.fillStyle = g; ctx.fillRect(0, y - 4, W, H - y + 20);
  // Uncrewed lander, about 3 m tall, with its lights on the sediment
  const u = s * 3.1, x = W * .56; ctx.save(); ctx.translate(x, y + 4); ctx.globalCompositeOperation = 'screen'; const l = ctx.createRadialGradient(0, -u * .5, 5, 0, -u * .5, u * 4.2); l.addColorStop(0, 'rgba(255,236,180,.75)'); l.addColorStop(.3, 'rgba(255,214,130,.2)'); l.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = l; ctx.fillRect(-u * 5, -u * 5, u * 10, u * 10); ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = '#DDE9E5'; ctx.lineWidth = u * .045; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(-u * .55, 0); ctx.lineTo(-u * .3, -u * 1.2); ctx.lineTo(u * .3, -u * 1.2); ctx.lineTo(u * .55, 0); ctx.moveTo(-u * .42, -u * .6); ctx.lineTo(u * .42, -u * .6); ctx.moveTo(-u * .7, 0); ctx.lineTo(-u * .4, 0); ctx.moveTo(u * .4, 0); ctx.lineTo(u * .7, 0); ctx.stroke();
  ctx.fillStyle = '#FFC93C'; for (const q of [-.2, .2]) { ctx.beginPath(); ctx.arc(q * u, -u * 1.02, u * .18, 0, 7); ctx.fill(); } ctx.fillStyle = '#16303A'; ctx.fillRect(-u * .3, -u * .56, u * .6, u * .28); ctx.fillStyle = '#FFF4C8'; for (const q of [-.42, .42]) { ctx.beginPath(); ctx.arc(q * u, -u * .56, u * .075, 0, 7); ctx.fill(); } ctx.restore();
}
function ruler(ctx, c, cam, Y, D) {
  const steps = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000], st = steps.find(s => s * cam.s >= 130) || 1000, x = c.W - 26, a0 = clamp(prog(cam.d, 5, 40)); if (!a0) return;
  ctx.textAlign = 'right'; const minor = st / 5; for (let d = Math.max(0, Math.floor(D(0) / minor) * minor); d < D(c.H) && d <= BOTTOM; d += minor) { const m = Math.abs(d / st - Math.round(d / st)) < 1e-6, y = Y(d), top = safe(c.W, c.H).t, a = a0 * prog(y, top + 250, top + 360); ctx.fillStyle = rgba('#EAF6F4', a * (m ? .8 : .35)); ctx.fillRect(x - (m ? 34 : 16), y - 1.5, m ? 34 : 16, 3); if (m) { font(ctx, 24, { weight: 500, body: true }); ctx.fillStyle = rgba('#EAF6F4', a * .75); ctx.fillText(Math.round(d).toLocaleString('en-US'), x - 44, y + 8); } }
  ctx.textAlign = 'left';
}
function plate(ctx, c, depth, label, source, p) {
  const s = safe(c.W, c.H), size = c.H > 1500 ? 290 : 210, y = s.t + size * .8, text = Math.round(depth).toLocaleString('en-US'), ink = rgba(mix('#FFFFFF', c.theme.accent, prog(depth, 60, 150)));
  font(ctx, size, { weight: 900, stretch: 'extra-condensed' }); ctx.shadowColor = 'rgba(0,10,20,.55)'; ctx.shadowBlur = 34; ctx.fillStyle = ink; ctx.fillText(text, s.l - 6, y); const w = ctx.measureText(text).width; let px = size * .36; do font(ctx, px -= 2, { weight: 800, stretch: 'condensed' }); while (s.l + w + 14 + ctx.measureText('metres').width > s.r); ctx.fillText('metres', s.l + w + 14, y);
  if (label && p > 0) { const e = ease.out(p), f = fit(ctx, label, s.r - s.l, 170, 74, { weight: 780, stretch: 'semi-condensed' }); ctx.fillStyle = rgba(c.theme.ink, e); f.lines.forEach((l, i) => ctx.fillText(l, s.l + (1 - e) * -40, y + 116 + i * f.px)); font(ctx, 28, { weight: 400, body: true }); ctx.fillStyle = rgba(c.theme.ink, e * .82); if (source) ctx.fillText('Source: ' + source, s.l, y + 116 + (f.lines.length - 1) * f.px + 50); }
  ctx.shadowBlur = 0;
}
function hud(ctx, c, cam, u, Y) {
  const k = c.props.keys, s = safe(c.W, c.H);
  if (c.props.title) { const out = ease.in(prog(u, .5, .68)); if (out < 1) { const f = fit(ctx, c.props.title, s.r - s.l + 40, 640, 250, { weight: 900, stretch: 'condensed', lead: .9 }); ctx.shadowColor = 'rgba(10,40,60,.45)'; ctx.shadowBlur = 40; ctx.fillStyle = '#FFFFFF'; f.lines.forEach((l, i) => { const p = c.still ? 1 : ease.out(prog(c.t, -.25 + i * .1, .3 + i * .1)); ctx.globalAlpha = 1 - out; ctx.fillText(l, s.l - 6, s.t + f.px * .78 + i * f.px * f.lead + (1 - p) * 60 - out * 500); }); ctx.globalAlpha = 1; ctx.shadowBlur = 0; } if (u > .66) { ctx.globalAlpha = prog(u, .66, .76); plate(ctx, c, Math.max(0, cam.d), '', '', 0); ctx.globalAlpha = 1; } return; }
  const land = k[1][0], target = c.props.settle ?? cam.d, d = c.props.settle ? lerp(k[0][1], target, prog(cam.d, k[0][1], k[1][1])) : (Math.abs(cam.d - 3790) < 1 ? WRECK : cam.d >= 200 && cam.d < 215 && u >= land ? 200 : cam.d >= 1000 && cam.d < 1061 && u >= land ? 1000 : cam.d);
  const my = Y(d); ctx.fillStyle = c.theme.accent; ctx.beginPath(); ctx.moveTo(c.W - 64, my); ctx.lineTo(c.W, my - 22); ctx.lineTo(c.W, my + 22); ctx.fill();
  plate(ctx, c, d, c.props.label, c.props.source, prog(u, land, land + .12));
}
// The whole ocean at once: 10,935 m from surface to floor, with 8,849 m of Everest standing in it.
function column(ctx, c) {
  const { W, H } = c, s = safe(W, H), tall = H > 1500, y0 = tall ? 560 : 420, y1 = tall ? H - 510 : H - 190, k = (y1 - y0) / BOTTOM, Y = d => y0 + d * k, u = c.local / c.frames;
  const z = 1 + .035 * ease.smooth(u); ctx.save(); ctx.translate(W * .5, y0); ctx.scale(z, z); ctx.translate(-W * .5, -y0);
  ctx.fillStyle = '#F0A46A'; ctx.fillRect(0, 0, W, H); const sky = ctx.createLinearGradient(0, 0, 0, y0); sky.addColorStop(0, '#0B2F47'); sky.addColorStop(.7, '#1B5468'); sky.addColorStop(1, '#E8A074'); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, y0 + 4);
  // The shallow colours are only a few pixels tall at this scale, exactly as in the real ocean.
  const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, '#2BB3B8'); g.addColorStop(200 / BOTTOM, '#0B5078'); g.addColorStop(1000 / BOTTOM, '#062642'); g.addColorStop(.45, '#04172A'); g.addColorStop(1, '#030D19'); ctx.fillStyle = g; ctx.fillRect(0, y0, W, H - y0);
  const rise = ease.inOut(prog(u, .06, .36)), base = y1, top = Y(BOTTOM - 8849), cx = W * .5, half = W * .4, h = (base - top); ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, base); ctx.clip(); ctx.translate(0, (1 - rise) * h * 1.05);
  const L = [[-1, 0], [-.86, .13], [-.74, .2], [-.64, .37], [-.52, .43], [-.43, .6], [-.33, .66], [-.22, .84], [-.12, .9], [0, 1]], R = [[.09, .91], [.17, .87], [.26, .7], [.38, .64], [.47, .48], [.6, .4], [.7, .23], [.84, .15], [1, 0]], P = ([a, b]) => [cx + a * half, base - b * h];
  const poly = (pts, f) => { ctx.fillStyle = f; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(...P(p)) : ctx.moveTo(...P(p))); ctx.fill(); }, rock = ctx.createLinearGradient(0, top, 0, base); rock.addColorStop(0, '#DDEBEA'); rock.addColorStop(.35, '#7FA0A8'); rock.addColorStop(1, '#2A4C5A'); poly([...L, ...R], rock);
  const shade = ctx.createLinearGradient(0, top, 0, base); shade.addColorStop(0, '#6F93A0'); shade.addColorStop(1, '#143040'); poly([[0, 1], ...R, [.1, 0], [.2, .22], [.07, .38], [.15, .56], [.03, .74], [.06, .86]], shade); poly([[-.43, .6], [-.33, .66], [-.3, .5], [-.4, .3], [-.3, .12], [-.42, 0], [-.7, 0], [-.52, .28]], 'rgba(20,48,64,.42)'); poly([[-.22, .84], [-.14, .7], [-.2, .5], [-.08, .3], [-.16, .1], [-.1, .1], [0, .34], [-.1, .54], [-.04, .72], [-.1, .86]], 'rgba(20,48,64,.38)');
  poly([[-.22, .84], [-.12, .9], [0, 1], [.09, .91], [.13, .83], [.06, .86], [.02, .78], [-.05, .85], [-.1, .77], [-.15, .82]], '#F7FCFB'); poly([[-.64, .37], [-.52, .43], [-.43, .6], [-.47, .47], [-.54, .39]], 'rgba(247,252,251,.6)'); poly([[.26, .7], [.38, .64], [.47, .48], [.4, .55], [.33, .58]], 'rgba(247,252,251,.45)'); ctx.restore();
  ctx.save(); ctx.beginPath(); ctx.rect(0, y0 + 20, W, base - y0 - 20); ctx.clip(); snow(ctx, c, { d: 3000 + c.t * 9 }, 0, .4, 60, 17); ctx.restore();
  ctx.fillStyle = '#02070D'; ctx.fillRect(0, base, W, H - base); ridge(ctx, W, H, base + 6, 16, 12, 44, '#02070D');
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.beginPath(); for (let x = 0; x <= W; x += 14) x ? ctx.lineTo(x, y0 + Math.sin(x / 60 + c.T * 2) * 5) : ctx.moveTo(x, y0); ctx.stroke();
  const m = ease.out(prog(u, .6, .72)); if (m > 0) { const x = cx, b = lerp(y0, top, m); ctx.strokeStyle = c.theme.accent; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(x, y0 + 4); ctx.lineTo(x, b - 6); ctx.moveTo(x - 26, y0 + 4); ctx.lineTo(x + 26, y0 + 4); ctx.moveTo(x - 26, b - 6); ctx.lineTo(x + 26, b - 6); ctx.stroke(); font(ctx, tall ? 84 : 64, { weight: 850, stretch: 'condensed' }); ctx.fillStyle = rgba(c.theme.accent, m); ctx.fillText(c.props.summit, x + 48, (y0 + top) / 2 + 26); }
  ctx.restore();
  const f = fit(ctx, c.props.label, s.r - s.l, tall ? 230 : 180, tall ? 112 : 92, { weight: 880, stretch: 'condensed', lead: .98 }); ctx.fillStyle = '#fff'; f.lines.forEach((l, i) => ctx.fillText(l, s.l, s.t + f.px * .8 + i * f.px * f.lead)); font(ctx, 28, { weight: 400, body: true }); ctx.fillStyle = 'rgba(255,255,255,.88)'; ctx.fillText('Source: ' + c.props.source, s.l, s.t + f.px * .8 + (f.lines.length - 1) * f.px * f.lead + 50);
  font(ctx, 26, { weight: 500, body: true }); ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fillText('Sea level', 26, y0 - 18);
}
