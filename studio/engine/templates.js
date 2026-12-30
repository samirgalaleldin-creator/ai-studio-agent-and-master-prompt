// Ready-made scenes. A new episode can be built from these with no code at all.
import { clamp, lerp, prog, ease, font, fit, safe, rgba, isArabic, wrap } from './lib.js';

function bg(ctx, { W, H, theme }) { ctx.fillStyle = theme.bg; ctx.fillRect(0, 0, W, H); }
const startX = (s, rtl) => rtl ? s.r : s.l;
function lines(ctx, f, x, y, t, stagger = .09) {
  f.lines.forEach((l, i) => {
    const p = ease.out(prog(t, i * stagger, i * stagger + .55)), lh = f.px * f.lead;
    ctx.save();
    // Latin lines rise from behind an edge. Arabic marks sit too far above and below the line for that, so Arabic fades.
    if (isArabic(l)) ctx.globalAlpha = p; else { ctx.beginPath(); ctx.rect(-4000, y + (i - .92) * lh, 9000, lh * 1.22); ctx.clip(); }
    ctx.fillText(l, x, y + i * lh + (1 - p) * lh * (isArabic(l) ? .25 : 1.2)); ctx.restore();
  });
  return y + f.lines.length * f.px * f.lead;
}
function source(ctx, c, text) {
  if (!text) return; const s = safe(c.W, c.H);
  font(ctx, 26, { weight: 400, body: true, text }); ctx.fillStyle = rgba(c.theme.ink, .7);
  ctx.fillText(text, startX(s, c.rtl), s.t - 20);
}

// props: text, source
export function statement(ctx, c) {
  bg(ctx, c); const s = safe(c.W, c.H), f = fit(ctx, c.props.text, s.r - s.l, (s.b - s.t) * .75, 190, { weight: 850, stretch: 'condensed' });
  ctx.fillStyle = c.theme.ink; ctx.save();
  const z = 1 + c.t / c.dur * .03; ctx.translate(startX(s, c.rtl), s.t + f.px); ctx.scale(z, z);
  lines(ctx, f, 0, 0, c.t + .3); ctx.restore(); source(ctx, c, c.props.source);
}
// props: value, decimals, unit, label, source
export function number(ctx, c) {
  bg(ctx, c); const s = safe(c.W, c.H), p = ease.out(prog(c.t, .1, Math.min(1.8, c.dur * .6)));
  const fmt = v => v.toLocaleString('en-US', { minimumFractionDigits: c.props.decimals || 0, maximumFractionDigits: c.props.decimals || 0 });
  const f = fit(ctx, fmt(c.props.value), s.r - s.l, 520, 520, { weight: 900, stretch: 'condensed' });
  const y = s.t + (s.b - s.t) * .42; ctx.fillStyle = c.theme.accent; ctx.fillText(fmt(c.props.value * p), startX(s, c.rtl), y);
  ctx.fillStyle = c.theme.ink; const label = [c.props.unit, c.props.label].filter(Boolean).join(' ');
  const g = fit(ctx, label, s.r - s.l, 300, 78, { weight: 650, lead: 1.15 }); lines(ctx, g, startX(s, c.rtl), y + (c.rtl ? 160 : 130), c.t - .5);
  source(ctx, c, c.props.source);
}
// props: title, unit, items:[{label,value,highlight}], source. Bars always start at zero.
export function bars(ctx, c) {
  bg(ctx, c); const s = safe(c.W, c.H), items = c.props.items, max = Math.max(...items.map(i => i.value)), w = s.r - s.l;
  const f = fit(ctx, c.props.title, w, 260, 92, { weight: 800, stretch: 'semi-condensed' }); ctx.fillStyle = c.theme.ink;
  const top = lines(ctx, f, startX(s, c.rtl), s.t + f.px, c.t) + 20, row = Math.min(210, (s.b - top) / items.length);
  items.forEach((it, i) => {
    const y = top + i * row, p = ease.out(prog(c.t, .5 + i * .18, 1.5 + i * .18)), bw = w * it.value / max * p;
    font(ctx, 40, { weight: 500, body: true, text: it.label }); ctx.fillStyle = rgba(c.theme.ink, clamp(p * 3)); ctx.fillText(it.label, startX(s, c.rtl), y + 38);
    ctx.fillStyle = it.highlight ? c.theme.accent : rgba(c.theme.ink, .32); ctx.fillRect(c.rtl ? s.r - bw : s.l, y + 58, bw, row * .34);
    const v = Math.round(it.value * p).toLocaleString('en-US') + (c.props.unit ? ' ' + c.props.unit : ''); font(ctx, 46, { weight: 800, text: v });
    const vw = ctx.measureText(v).width, inside = bw + vw + 24 > w; ctx.fillStyle = inside && it.highlight ? c.theme.bg : c.theme.ink;
    const edge = inside ? bw - vw - 18 : bw + 18, x = c.rtl ? s.r - edge - vw : s.l + edge;
    ctx.save(); ctx.globalAlpha = clamp(p * 3); ctx.textAlign = 'left'; ctx.fillText(v, x, y + 58 + row * .17 + 16); ctx.restore();
  });
  source(ctx, c, c.props.source);
}
// props: asset, text, from:[x,y,zoom], to:[x,y,zoom] (x,y = focus point 0..1), source
export function photo(ctx, c) {
  bg(ctx, c); const im = c.images[c.props.asset]; if (!im) throw new Error(`photo: asset "${c.props.asset}" is not loaded`);
  const p = ease.smooth(c.t / c.dur), a = c.props.from || [.5, .5, 1.04], b = c.props.to || [.5, .45, 1.16];
  const z = lerp(a[2], b[2], p) * Math.max(c.W / im.width, c.H / im.height), w = im.width * z, h = im.height * z;
  ctx.drawImage(im, clamp(c.W / 2 - lerp(a[0], b[0], p) * w, c.W - w, 0), clamp(c.H / 2 - lerp(a[1], b[1], p) * h, c.H - h, 0), w, h);
  overlay(ctx, c);
}
// props: asset (type "video"), text, offset (seconds into the clip), source. Fills the frame from the centre.
export function clip(ctx, c) {
  bg(ctx, c); const im = c.images[c.props.asset]; if (!im) throw new Error(`clip: asset "${c.props.asset}" is not loaded`);
  const z = Math.max(c.W / im.width, c.H / im.height), w = im.width * z, h = im.height * z; ctx.drawImage(im, (c.W - w) / 2, (c.H - h) / 2, w, h); overlay(ctx, c);
}
function overlay(ctx, c) {
  const s = safe(c.W, c.H);
  if (c.props.text) {
    const g = ctx.createLinearGradient(0, 0, 0, c.H * .5); g.addColorStop(0, rgba('#000000', .72)); g.addColorStop(1, rgba('#000000', 0)); ctx.fillStyle = g; ctx.fillRect(0, 0, c.W, c.H * .5);
    const f = fit(ctx, c.props.text, s.r - s.l, 360, 120, { weight: 850, stretch: 'condensed' }); ctx.fillStyle = '#fff'; lines(ctx, f, startX(s, c.rtl), s.t + f.px, c.t - .15);
  }
  const credit = [c.props.source, c.assets[c.props.asset]?.origin === 'ai' ? (c.rtl ? c.shot.template === 'clip' ? 'لقطة مولّدة بالذكاء الاصطناعي' : 'صورة مولّدة بالذكاء الاصطناعي' : c.shot.template === 'clip' ? 'AI-generated footage' : 'AI-generated image') : ''].filter(Boolean).join('  |  ');
  if (credit) { font(ctx, 34, { weight: 650, body: true, text: credit }); ctx.shadowColor = '#000'; ctx.shadowBlur = 12; ctx.fillStyle = '#fff'; ctx.fillText(credit, startX(s, c.rtl), s.t - 20); ctx.shadowBlur = 0; }
}
// props: title, items:[text], source. Items arrive evenly across the shot, in step with the voice.
export function list(ctx, c) {
  bg(ctx, c); const s = safe(c.W, c.H), w = s.r - s.l, f = fit(ctx, c.props.title, w, 280, 104, { weight: 850, stretch: 'condensed' });
  ctx.fillStyle = c.theme.ink; let y = lines(ctx, f, startX(s, c.rtl), s.t + f.px, c.t) + 50; const n = c.props.items.length;
  c.props.items.forEach((it, i) => {
    const p = ease.out(prog(c.t, .5 + i * (c.dur - 1.4) / n, 1 + i * (c.dur - 1.4) / n)); font(ctx, 56, { weight: 600, body: true, text: it }); const ls = wrap(ctx, it, w);
    ctx.fillStyle = rgba(c.theme.ink, .25); ctx.fillRect(s.l, y - 62, w, 3); ctx.fillStyle = rgba(c.theme.ink, p);
    ls.forEach((l, j) => ctx.fillText(l, startX(s, c.rtl), y + 20 + j * 68 + (1 - p) * 30)); y += ls.length * 68 + 70;
  });
  source(ctx, c, c.props.source);
}
// props: text, action
export function endcard(ctx, c) {
  ctx.fillStyle = c.theme.accent; ctx.fillRect(0, 0, c.W, c.H); const s = safe(c.W, c.H), z = 1 + c.t / c.dur * .04, ox = startX(s, c.rtl);
  ctx.translate(ox, s.t); ctx.scale(z, z); ctx.translate(-ox, -s.t);
  const f = fit(ctx, c.props.text, s.r - s.l, (s.b - s.t) * .6, 210, { weight: 900, stretch: 'condensed' }); ctx.fillStyle = c.theme.bg;
  const y = lines(ctx, f, startX(s, c.rtl), s.t + f.px, c.t + .3);
  if (c.props.action) { const g = fit(ctx, c.props.action, s.r - s.l, 200, 62, { weight: 600, body: true, lead: 1.2 }); lines(ctx, g, startX(s, c.rtl), y + 70, c.t - .4); }
}
