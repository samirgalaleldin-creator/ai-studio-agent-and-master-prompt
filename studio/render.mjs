import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import { spawn, spawnSync } from 'node:child_process'; import { createRequire } from 'node:module'; import os from 'node:os'; import { createHash } from 'node:crypto';
const require = createRequire(import.meta.url), MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
export const SIZES = { '9:16': [1080, 1920], '4:5': [1080, 1350], '1:1': [1080, 1080], '16:9': [1920, 1080] };
// A clip made elsewhere (Three.js, Blender, HyperFrames, Remotion, a phone) becomes numbered stills at the film's frame rate, so it stays frame-exact.
function clipFrames(ep, a) {
  const src = path.join(ep.dir, a.path), key = createHash('sha256').update(fs.readFileSync(src)).update(String(ep.studio.fps)).digest('hex').slice(0, 12), rel = `work/clips/${a.id}-${key}`, dir = path.join(ep.dir, rel), done = path.join(dir, 'done');
  if (!fs.existsSync(done)) { fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true }); ff(['-i', src, '-an', '-vf', `fps=${ep.studio.fps},scale='min(1920,iw)':-2`, '-q:v', '2', path.join(dir, '%05d.jpg')]); fs.writeFileSync(done, ''); }
  const count = fs.readdirSync(dir).filter(f => f.endsWith('.jpg')).length; for (const s of ep.shots) if (s.props?.asset === a.id && Number.isInteger(s.end)) { const need = s.end - s.start + 1 + Math.round((s.props.offset || 0) * ep.studio.fps); if (count < need) console.log(`  note  ${s.id}: ${a.id} has ${count} frames and the shot needs ${need}; the last frame will hold.`); }
  return { ...a, dir: rel, count };
}
export async function open(root, ep, { size, scale = 1, captions = [], still = false, workers = 1 } = {}) {
  const assets = Object.fromEntries(ep.assets.map(a => [a.id, a.type === 'video' ? clipFrames(ep, a) : a]));
  const server = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!f.startsWith(root + path.sep) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const { chromium } = require('playwright'), browser = await chromium.launch(), [W, H] = SIZES[size || ep.studio.size];
  const data = { slug: ep.slug, W, H, scale, fps: ep.studio.fps, lang: ep.studio.lang, theme: ep.studio.theme, shots: ep.shots, assets, captions, captionsOff: ep.studio.burnCaptions === false, still };
  const pages = await Promise.all(Array.from({ length: workers }, async () => { const p = await browser.newPage(); p.on('pageerror', e => console.error('Scene error:', e.message)); await p.goto(`http://127.0.0.1:${server.address().port}/studio/engine/index.html`); await p.waitForFunction('window.ready'); await p.evaluate(d => init(d), data); return p; }));
  return { pages, W: W * scale, H: H * scale, grab: async (f, type, i = 0) => Buffer.from(await pages[i].evaluate(([f, t]) => grab(f, t), [f, type]), 'base64'), close: async () => { await browser.close(); server.close(); } };
}
export function ff(args) { const r = spawnSync('ffmpeg', ['-hide_banner', '-y', ...args], { encoding: 'utf8', maxBuffer: 1 << 28 }); if (r.error) throw new Error('ffmpeg is not installed.'); if (r.status) throw new Error('ffmpeg failed:\n' + r.stderr.slice(-1500)); return r.stderr; }
export function probe(f) { const r = spawnSync('ffprobe', ['-v', 'error', '-count_frames', '-show_streams', '-show_format', '-of', 'json', f], { encoding: 'utf8' }); if (r.status) throw new Error(`Cannot read ${f}: ${r.stderr}`); return JSON.parse(r.stdout); }
// Each worker feeds its own encoder, so no frames pile up on disk. Segments join without re-encoding.
export async function film(root, ep, { captions, audio, out, scale = 1, crf = 17 }) {
  const total = ep.shots.at(-1).end + 1, workers = Math.max(1, Math.min(os.cpus().length, 6)), e = await open(root, ep, { captions, scale, workers }), tmp = path.join(ep.dir, 'work', 'frames-' + process.pid); fs.mkdirSync(tmp, { recursive: true });
  let done = 0; const t0 = Date.now(), segs = [];
  try {
    await Promise.all(e.pages.map(async (_, w) => {
      const a = Math.floor(total * w / workers), b = Math.floor(total * (w + 1) / workers), seg = path.join(tmp, `s${w}.mp4`); segs[w] = seg;
      const p = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(ep.studio.fps), '-i', '-', '-vf', 'scale=in_color_matrix=bt601:in_range=pc:out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', String(crf), '-threads', '1', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', seg], { stdio: ['pipe', 'inherit', 'inherit'] });
      const end = new Promise((ok, no) => { p.on('close', c => c ? no(new Error('encoder stopped')) : ok()); p.on('error', no); });
      for (let f = a; f < b; f++) { const j = await e.grab(f, 'image/jpeg', w); if (!p.stdin.write(j)) await new Promise(r => p.stdin.once('drain', r)); if (++done % 200 === 0) console.log(`  ${done}/${total} frames, ${((Date.now() - t0) / 1000).toFixed(0)} s`); }
      p.stdin.end(); await end;
    }));
    fs.writeFileSync(path.join(tmp, 'list.txt'), segs.map(s => `file '${s.replace(/'/g, "'\\''")}'`).join('\n')); fs.mkdirSync(path.dirname(out), { recursive: true });
    const m = JSON.parse(ff(['-i', audio, '-af', 'loudnorm=I=-14:TP=-2:LRA=11:print_format=json', '-f', 'null', '-']).match(/\{[^{}]*"input_i"[^{}]*\}/)[0]);
    ff(['-f', 'concat', '-safe', '0', '-i', path.join(tmp, 'list.txt'), '-i', audio, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', `loudnorm=I=-14:TP=-2:LRA=11:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`, '-ar', '48000', '-c:a', 'aac', '-b:a', '256k', '-t', String(total / ep.studio.fps), '-movflags', '+faststart', out]);
  } finally { await e.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
  return { total, seconds: (Date.now() - t0) / 1000 };
}
