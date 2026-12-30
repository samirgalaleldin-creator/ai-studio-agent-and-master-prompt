// Drawing helpers shared by every scene. All motion is a pure function of the frame number.
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const prog = (v, a, b) => clamp((v - a) / (b - a));
export const ease = {
  out: t => 1 - Math.pow(1 - clamp(t), 4),
  in: t => Math.pow(clamp(t), 3),
  inOut: t => { t = clamp(t); return t < .5 ? 8 * t ** 4 : 1 - Math.pow(-2 * t + 2, 4) / 2; },
  smooth: t => { t = clamp(t); return t * t * (3 - 2 * t); },
};
// Seeded random: the same seed always gives the same picture.
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const hash = n => rng(Math.floor(n) * 7919 + 13)();
export const noise1 = x => { const i = Math.floor(x); return lerp(hash(i), hash(i + 1), ease.smooth(x - i)); };
export function hex(c) { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
export const rgba = (c, a = 1) => { const [r, g, b] = Array.isArray(c) ? c : hex(c); return `rgba(${r | 0},${g | 0},${b | 0},${a})`; };
export const mix = (a, b, t) => { a = Array.isArray(a) ? a : hex(a); b = Array.isArray(b) ? b : hex(b); return a.map((v, i) => lerp(v, b[i], t)); };

export const isArabic = s => /[\u0600-\u06FF]/.test(s);
// Archivo for Latin display (it can go condensed), Readex Pro for body text and all Arabic.
export function font(ctx, px, { weight = 800, stretch = 'normal', body = false, text = '' } = {}) {
  ctx.font = `${weight} ${px}px ${body || isArabic(text) ? "'Readex Pro'" : "'Archivo','Readex Pro'"}`;
  ctx.fontStretch = isArabic(text) || body ? 'normal' : stretch; // must follow ctx.font, which resets it
}
export function wrap(ctx, text, maxW) {
  const out = []; let line = '';
  for (const w of String(text).split(/[ \n\t]+/)) {
    const next = line ? line + ' ' + w : w;
    if (ctx.measureText(next).width > maxW && line) { out.push(line); line = w; } else line = next;
  }
  if (line) out.push(line);
  return out;
}
// Largest size at which the text fits the box. Never lets a long title run off the frame.
export function fit(ctx, text, maxW, maxH, max, opts = {}) {
  const lead = Math.max(opts.lead ?? 1.02, isArabic(text) ? 1.4 : 0);
  for (let px = max; px > 24; px -= 4) {
    font(ctx, px, { ...opts, text });
    const lines = wrap(ctx, text, maxW);
    if (lines.length * px * lead <= maxH && lines.every(l => ctx.measureText(l).width <= maxW)) return { px, lines, lead };
  }
  font(ctx, 24, { ...opts, text });
  return { px: 24, lines: wrap(ctx, text, maxW), lead };
}
// Space the social apps cover with their own buttons and text.
export function safe(W, H) {
  return H / W > 1.6 ? { l: 84, r: W - 130, t: 210, b: H - 400 } : { l: W * .07, r: W * .93, t: H * .08, b: H * .92 };
}
const cache = new Map();
export function grain(ctx, W, H, frame, amount = .05) {
  if (!cache.has('grain')) {
    const c = new OffscreenCanvas(256, 256), g = c.getContext('2d'), d = g.createImageData(256, 256), r = rng(99);
    for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = r() * 255; d.data[i + 3] = 255; }
    g.putImageData(d, 0, 0); cache.set('grain', c);
  }
  ctx.save(); ctx.globalAlpha = amount; ctx.globalCompositeOperation = 'overlay';
  ctx.translate(-hash(frame) * 256, -hash(frame + 5000) * 256);
  ctx.fillStyle = ctx.createPattern(cache.get('grain'), 'repeat'); ctx.fillRect(0, 0, W + 256, H + 256); ctx.restore();
}
