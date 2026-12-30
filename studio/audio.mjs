// Narration (offline text to speech), original procedural sound, captions and the final mix.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { createHash } from 'node:crypto';
import { rng } from './engine/lib.js'; import * as eleven from './eleven.mjs';
const require = createRequire(import.meta.url), SR = 48000;
export const VOICES = {
  en: { dir: 'kokoro-int8-en-v0_19', licence: 'Apache-2.0', commercial: true, sid: 9, speed: 1.0 },
  ar: { dir: 'vits-piper-ar_JO-kareem-medium', licence: 'unclear: see its MODEL_CARD', commercial: false, sid: 0, speed: 1.0 },
};
export function readWav(file) {
  const b = fs.readFileSync(file); let o = 12, fmt, data;
  while (o + 8 <= b.length) { const id = b.toString('ascii', o, o + 4), n = b.readUInt32LE(o + 4); if (id === 'fmt ') fmt = o + 8; if (id === 'data') { data = [o + 8, Math.min(n, b.length - o - 8)]; break; } o += 8 + n + (n & 1); }
  const ch = b.readUInt16LE(fmt + 2), rate = b.readUInt32LE(fmt + 4), bits = b.readUInt16LE(fmt + 14);
  if (bits !== 16) throw new Error(`${file}: need 16-bit WAV`);
  const n = data[1] / 2 / ch, out = new Float32Array(n); for (let i = 0; i < n; i++) out[i] = b.readInt16LE(data[0] + i * 2 * ch) / 32768;
  return { samples: out, rate };
}
export function writeWav(file, chans, rate = SR) {
  const n = chans[0].length, c = chans.length, b = Buffer.alloc(44 + n * c * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * c * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(c, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * c * 2, 28); b.writeUInt16LE(c * 2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * c * 2, 40);
  for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, chans[k][i])) * 32767), 44 + (i * c + k) * 2);
  fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, b);
}
const trim = (s, r) => { let a = 0, b = s.length - 1; while (a < b && Math.abs(s[a]) < .008) a++; while (b > a && Math.abs(s[b]) < .008) b--; return s.slice(Math.max(0, a - r * .02 | 0), Math.min(s.length, b + r * .06 | 0)); };
const resample = (s, r) => { if (r === SR) return s; const n = Math.floor(s.length * SR / r), o = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i * r / SR, j = x | 0; o[i] = s[j] + ((s[j + 1] ?? 0) - s[j]) * (x - j); } return o; };
export const sentences = t => t.split(/(?<=[.!?؟])\s+/).map(s => s.trim()).filter(Boolean);

// The voice an episode uses. ElevenLabs audio is cleared for paid use only if every line was made on a paid plan; voice/elevenlabs.json keeps the plan of each line.
export function voiceOf(studio) {
  const v = { ...VOICES[studio.lang], ...(studio.voice || {}) }; if (v.provider && v.provider !== 'elevenlabs') throw new Error(`studio.json: unknown voice provider "${v.provider}".`);
  return v.provider ? { ...v, dir: `elevenlabs:${v.name || v.id}`, speed: studio.voice.speed || 1, commercial: false, licence: 'ElevenLabs, plan not recorded' } : v;
}
// Narration files made elsewhere with an AI voice. voice/source.json says so, because voice/S01.wav alone would be taken for the creator's own recording.
export const supplied = dir => { const f = path.join(dir, 'voice/source.json'); if (!fs.existsSync(f)) return null; const s = JSON.parse(fs.readFileSync(f, 'utf8')); return { ...s, label: `${s.provider} ${s.voice || ''} (files supplied by the creator)`.replace(/ +/g, ' '), licence: s.paid ? `${s.provider}, paid plan as stated by the creator on ${s.stated}` : `${s.provider}: the creator has not confirmed a paid plan` }; };
// Cut points for one long take: the middle of each pause. The number of pauses must be exactly one fewer than the lines, or nothing is cut.
export function cutPauses(samples, rate, lines, gap = .9) {
  const w = Math.round(rate * .02), quiet = []; let from = -1; for (let i = 0; i + w <= samples.length; i += w) { let p = 0; for (let j = i; j < i + w; j++) p = Math.max(p, Math.abs(samples[j])); if (p < .012) { if (from < 0) from = i; } else { if (from > 0 && i - from >= gap * rate) quiet.push([from, i]); from = -1; } }
  if (quiet.length !== lines - 1) throw new Error(`Found ${quiet.length + 1} parts but the script has ${lines} lines. Nothing was saved.`);
  const at = [0, ...quiet.map(([a, b]) => (a + b) >> 1), samples.length]; return Array.from({ length: lines }, (_, i) => samples.slice(at[i], at[i + 1]));
}
// The spoken text in ordinary spelling: our own voice needs a written stop and ه for a final ة; a voice website reads those correctly by itself.
const bare = t => t.replace(/[\u064B-\u0652]/g, '');
export const pasteText = s => { const ta = new Set((s.narration.match(/[\u0621-\u0652]+/g) || []).map(bare).filter(w => w.endsWith('ة')).map(w => w.slice(0, -1) + 'ه')); return (s.say || s.narration).replace(/[\u0621-\u0652]+(?=[.،,:؟?!]|$)/g, w => { w = w.replace(/\u0652$/, ''); return ta.has(bare(w)) ? w.slice(0, -1) + 'ة' : w; }); };
export const planFile = dir => path.join(dir, 'voice/elevenlabs.json');
export function clearance(dir, v, keys) {
  if (!v.provider) return { commercial: v.commercial, licence: v.licence };
  const f = planFile(dir), log = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {}, tiers = keys.map(k => log[k]?.tier || 'unknown'), bad = tiers.filter(t => t === 'free' || t === 'unknown').length;
  return { commercial: keys.length > 0 && !bad, licence: bad ? `ElevenLabs: ${bad} of ${keys.length} lines were made on the free plan or an unknown one` : `ElevenLabs ${[...new Set(tiers)].join(', ')} plan, commercial licence` };
}
// One WAV per sentence, so captions line up with the real voice. A recording at voice/S01.wav wins over the synthetic voice.
export function narrate(root, ep, dir, studio, shots) {
  const v = voiceOf(studio), home = path.join(root, 'voices', v.dir), flow = shots.flatMap(s => s.narration ? sentences(s.say || s.narration) : []);
  let tts, at = 0, plan; const out = {};
  const engine = () => {
    if (tts) return tts;
    if (!fs.existsSync(home)) throw new Error(`Voice "${v.dir}" is not installed. Run: node studio/cli.mjs setup`);
    const f = n => path.join(home, n), sherpa = require('sherpa-onnx-node');
    const model = v.dir.startsWith('kokoro') ? { kokoro: { model: f('model.int8.onnx'), voices: f('voices.bin'), tokens: f('tokens.txt'), dataDir: f('espeak-ng-data') } }
      : { vits: { model: f(fs.readdirSync(home).find(x => x.endsWith('.onnx'))), tokens: f('tokens.txt'), dataDir: f('espeak-ng-data') } };
    return tts = new sherpa.OfflineTts({ model: { ...model, numThreads: 4, provider: 'cpu' }, maxNumSentences: 1 });
  };
  for (const s of shots) {
    const own = path.join(dir, 'voice', `${s.id}.wav`);
    if (!s.narration) { out[s.id] = []; continue; }
    const first = at; at += sentences(s.say || s.narration).length;
    if (fs.existsSync(own)) { const w = readWav(own); out[s.id] = [{ text: s.narration, samples: resample(trim(w.samples, w.rate), w.rate), source: supplied(dir)?.label || 'recorded' }]; continue; }
    const show = sentences(s.narration), say = s.say ? sentences(s.say) : show;
    if (say.length !== show.length) throw new Error(`${s.id}: "say" and "narration" need the same number of sentences`);
    out[s.id] = show.map((text, i) => { // Unchanged sentences are reused, so editing one line does not re-voice the film.
      const speed = s.speed || v.speed, key = createHash('sha256').update(JSON.stringify(v.provider ? [v.provider, v.id, v.model || eleven.MODEL, speed, say[i]] : [v.dir, v.sid, speed, say[i]])).digest('hex').slice(0, 16), f = path.join(dir, 'work/audio/lines', key + '.wav');
      if (!fs.existsSync(f) && v.provider) {
        plan ||= eleven.plan(); eleven.speak(v, say[i], { speed, before: flow[first + i - 1], after: flow[first + i + 1] }, f);
        const p = planFile(dir), log = fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : {}; log[key] = { tier: plan.tier, voice: v.id, model: v.model || eleven.MODEL, made: new Date().toISOString().slice(0, 10) }; fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, JSON.stringify(log, null, 2));
      }
      if (!fs.existsSync(f)) { const a = engine().generate({ text: say[i], sid: v.sid, speed, enableExternalBuffer: false }); if (!a.samples.length) throw new Error(`${s.id}: the voice produced no sound for "${say[i]}"`); writeWav(f, [a.samples], a.sampleRate); }
      const w = readWav(f); return { text, samples: resample(trim(w.samples, w.rate), w.rate), source: v.dir, key }; });
  }
  return out;
}
export const GAP = .16;
export function placeVoice(lines, shots, fps) {
  const items = []; for (const s of shots) { let t = s.start / fps + (s.voiceDelay ?? .2); for (const l of lines[s.id]) { items.push({ shot: s.id, text: l.text, at: t, len: l.samples.length / SR, samples: l.samples }); t += l.samples.length / SR + GAP; } }
  return items;
}
// Split each sentence into short phrases; timing inside a sentence is shared out by length.
export function captions(items, fps, maxChars = 30) {
  const out = [];
  for (const it of items) {
    // A number stays with the word after it, so "3.7" is never cut off from "metres".
    const words = it.text.replace(/(\d) +(?=\S)/g, '$1\u00A0').split(/[ \n\t]+/), chunks = []; let cur = '';
    const target = Math.ceil(it.text.length / Math.ceil(it.text.length / maxChars)) + 3;
    for (const w of words) { if (cur && (cur + ' ' + w).length > target) { chunks.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; if (/[,،:]$/.test(cur) && cur.length > 14) { chunks.push(cur); cur = ''; } }
    if (cur) chunks.push(cur);
    const total = chunks.reduce((a, c) => a + c.length, 0); let t = it.at;
    chunks.forEach((c, i) => { const d = it.len * c.length / total; out.push({ text: c, shot: it.shot, start: Math.round(t * fps), end: Math.round((t + d) * fps) - 1 + (i === chunks.length - 1 ? 3 : 0) }); t += d; });
  }
  out.forEach((c, i) => { if (out[i + 1]) c.end = Math.min(c.end, out[i + 1].start - 1); });
  return out;
}
export function srt(caps, fps) {
  const f = n => { const ms = Math.round(n / fps * 1000), p = (v, l = 2) => String(v).padStart(l, '0'); return `${p(ms / 3600000 | 0)}:${p((ms / 60000 | 0) % 60)}:${p((ms / 1000 | 0) % 60)},${p(ms % 1000, 3)}`; };
  return caps.map((c, i) => `${i + 1}\n${f(c.start)} --> ${f(c.end + 1)}\n${c.text}\n`).join('\n');
}
// Original score made from oscillators and filtered noise: nothing to license.
export function mix(items, cues, total, fps, { mood = 'deep', bed = .5 } = {}) {
  const n = Math.round(total / fps * SR), L = new Float32Array(n), R = new Float32Array(n), voice = new Float32Array(n), r = rng(7), TAU = Math.PI * 2;
  const chord = { deep: [55, 82.41, 110, 130.81], bright: [110, 164.81, 220, 277.18], tense: [55, 58.27, 82.41, 110] }[mood] ?? [55, 82.41, 110, 130.81];
  for (const it of items) { const o = Math.round(it.at * SR); for (let i = 0; i < it.samples.length && o + i < n; i++) voice[o + i] += it.samples[i]; }
  let lp = 0, lp2 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR; let a = 0, b = 0;
    chord.forEach((f, k) => { const lfo = .55 + .45 * Math.sin(TAU * (.05 + k * .017) * t + k * 2), g = lfo * [.34, .2, .12, .07][k]; a += Math.sin(TAU * f * t) * g + Math.sin(TAU * f * 1.004 * t) * g * .5; b += Math.sin(TAU * f * t + .4) * g + Math.sin(TAU * f * .996 * t) * g * .5; });
    lp += ((r() * 2 - 1) - lp) * .02; lp2 += (lp - lp2) * .02;
    const pulse = Math.exp(-((t * 1.25) % 1) * 9) * Math.sin(TAU * 55 * t) * .22;
    const e = Math.min(1, t / .4, (total / fps - t) / 1); L[i] = (a + lp2 * 3 + pulse) * .3 * bed * e; R[i] = (b + lp2 * 3 + pulse) * .3 * bed * e;
  }
  const add = (at, len, fn, pan = 0) => { const o = Math.round(at * SR); for (let i = 0; i < len * SR && o + i < n; i++) { if (o + i < 0) continue; const v = fn(i / SR); L[o + i] += v * (1 - Math.max(0, pan)); R[o + i] += v * (1 + Math.min(0, pan)); } };
  for (const c of cues) {
    const t = c.frame / fps, g = c.gain ?? 1;
    if (c.type === 'hit') add(t, 1.6, x => Math.sin(TAU * (38 * x + 9 * (1 - Math.exp(-x * 12)))) * Math.exp(-x * 3.2) * .55 * g);
    if (c.type === 'ping') for (let e = 0; e < 3; e++) add(t + e * .34, 1.4, x => Math.sin(TAU * 988 * x) * Math.exp(-x * 4.5) * Math.min(1, x * 200) * .13 * g * .42 ** e, e % 2 ? .6 : -.4);
    if (c.type === 'whoosh') { let f = 0, f2 = 0; const len = c.length ?? 1.1; add(t - len * .5, len, x => { const u = x / len, k = .015 + .16 * Math.sin(Math.PI * u); f += ((r() * 2 - 1) - f) * k; f2 += (f - f2) * k; return f2 * Math.sin(Math.PI * u) ** 2 * 1.1 * g; }); }
    if (c.type === 'riser') { const len = c.length ?? 2; add(t - len, len, x => { const u = x / len; return (Math.sin(TAU * (110 * x + 60 * x * u)) * .12 + (r() * 2 - 1) * .03) * u ** 2 * g; }); }
  }
  let env = 0; for (let i = 0; i < n; i++) { const a = Math.abs(voice[i]); env = a > env ? env + (a - env) * .004 : env * .99996; const duck = 1 - Math.min(.62, env * 4); L[i] = L[i] * duck + voice[i] * .95; R[i] = R[i] * duck + voice[i] * .95; }
  let pk = 0; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i])); const k = pk > .95 ? .95 / pk : 1; for (let i = 0; i < n; i++) { L[i] *= k; R[i] *= k; }
  return [L, R];
}
