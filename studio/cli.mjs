#!/usr/bin/env node
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { validate } from './checks.mjs'; import { open, film, ff, probe, SIZES } from './render.mjs'; import * as au from './audio.mjs'; import * as td from './teardown.mjs'; import * as lib from './skills.mjs'; import { build } from './prompt.mjs'; import * as eleven from './eleven.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), [, , cmd, slug, ...rest] = process.argv;
const J = f => JSON.parse(fs.readFileSync(f, 'utf8')), W = (f, d) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof d === 'string' ? d : JSON.stringify(d, null, 2) + '\n'); };
const flag = n => { const i = rest.indexOf('--' + n); return i < 0 ? undefined : rest[i + 1]; }, die = m => { console.error(m); process.exit(1); };
const HELP = `AI Film Studio
  setup                      download the free narration voices
  new <slug> [--lang en|ar] [--size 9:16|4:5|1:1|16:9]
  validate <slug>            facts, sources, assets, frame ranges
  voice <slug>               narration, shot timing, captions, sound mix
  voice-text <slug>          the script with pauses, to paste into a voice website
  voice-import <slug> <file> --provider "Name" [--voice "Name"] [--paid]   cut one long take into lines
  voices [--lang ar]         your ElevenLabs voices and plan
  sheet <slug>               first, middle and last frame of every shot
  preview <slug>             quick half-size film
  render <slug>              full-size master, then QC
  qc <slug>                  re-check the finished file
  cards <slug> [--size 4:5]  one picture per shot, for carousels and covers
  pack <slug>                everything needed to post, held until you approve
  approve <slug> <gate> --by "Name"   gates: ${['script', 'look', 'cut', 'publish'].join(', ')}
  status [slug]              what is done and what is next
  task <slug> <task> <status> [evidence]   record progress (queued, active, review, approved, blocked)
  teardown new <slug> --kind content|technique|channel|self
  teardown check <slug>      labels, sources, counts, and nothing copied
  prompt                     rebuild MASTER_PROMPT.md after editing an agent, a skill or CONTEXT.md
  skills                     outside skills and whether they are installed
  skills install <name|all> [--full] [--noncommercial]`;
const GATES = ['script', 'look', 'cut', 'publish'];
function load(s) {
  if (!s || !/^[a-z0-9][a-z0-9-]*$/.test(s)) die('Give an episode slug, such as my-first-story (lowercase letters, digits, hyphens).');
  const dir = path.join(ROOT, 'episodes', s); if (!fs.existsSync(dir)) die(`No episode "${s}". Create it with: node studio/cli.mjs new ${s}`);
  const r = (n, d) => fs.existsSync(path.join(dir, n)) ? J(path.join(dir, n)) : d; return { slug: s, dir, studio: r('studio.json'), shots: r('shots.json'), facts: r('facts.json', []), assets: r('assets.json', []), tasks: r('tasks.json', { gates: {}, tasks: [] }), lock: lib.LOCK };
}
// Fingerprint of everything that decides what the viewer sees, so an approval cannot outlive a change.
function version(ep) { const h = crypto.createHash('sha256'); for (const n of ['studio.json', 'shots.json', 'facts.json', 'assets.json']) h.update(fs.readFileSync(path.join(ep.dir, n))); for (const p of [...new Set([...ep.shots.map(s => s.module), ...ep.assets.map(a => a.path)].filter(Boolean))].sort()) if (fs.existsSync(path.join(ep.dir, p))) h.update(fs.readFileSync(path.join(ep.dir, p))); for (const w of ep.shots.map(s => `voice/${s.id}.wav`)) if (fs.existsSync(path.join(ep.dir, w))) h.update(w).update(fs.readFileSync(path.join(ep.dir, w))); return h.digest('hex').slice(0, 12); }
// The script gate covers only the words and the claims behind them, so drawing the scenes does not cancel it.
const scriptVersion = ep => crypto.createHash('sha256').update(JSON.stringify([ep.shots.map(s => [s.id, s.narration, s.facts]), ep.facts.map(f => [f.id, f.claim, f.values])])).digest('hex').slice(0, 12);
// The look approval covers the picture only: theme, scenes, props and pictures. Words, voice, sound and timing belong to the script and cut gates.
function lookVersion(ep) { const { size, fps, lang, burnCaptions, theme } = ep.studio, h = crypto.createHash('sha256').update(JSON.stringify([size, fps, lang, burnCaptions, theme, ep.assets, ep.shots.map(s => [s.id, s.module, s.template, s.props, s.enter, s.exit])])); for (const p of [...new Set([...ep.shots.map(s => s.module), ...ep.assets.map(a => a.path)].filter(Boolean))].sort()) if (fs.existsSync(path.join(ep.dir, p))) h.update(fs.readFileSync(path.join(ep.dir, p))); return h.digest('hex').slice(0, 12); }
const gateVersion = (ep, g) => g === 'script' ? scriptVersion(ep) : g === 'look' ? lookVersion(ep) : version(ep), okGate = (ep, g) => ep.tasks.gates[g]?.version === gateVersion(ep, g);
// validate() plus the copy check: a script or caption may not repeat a teardown's evidence word for word.
function verify(ep) { const v = validate(ep), pub = path.join(ep.dir, 'publish.json'); for (const s of ep.shots) v.bad.push(...td.borrowed(ROOT, s.id, [s.narration, s.props?.title, s.props?.text].filter(Boolean).join('. '))); if (fs.existsSync(pub)) v.bad.push(...td.borrowed(ROOT, 'publish.json', JSON.stringify(J(pub)))); return v; }
function check(ep) { const { bad, warn } = verify(ep); warn.forEach(w => console.log('  note  ' + w)); bad.forEach(b => console.log('  FAIL  ' + b)); console.log(bad.length ? `${bad.length} problem(s) to fix.` : 'Facts, assets and timing: PASS'); return !bad.length; }
const need = (ep, f, how) => { const p = path.join(ep.dir, f); if (!fs.existsSync(p)) die(`Missing ${f}. Run: node studio/cli.mjs ${how} ${ep.slug}`); return p; };
const timed = ep => { need(ep, 'edit.json', 'voice'); const e = J(path.join(ep.dir, 'edit.json')); if (e.script !== scriptKey(ep)) die(`The script changed after the voice was made. Run: node studio/cli.mjs voice ${ep.slug}`); return e; };
const scriptKey = ep => crypto.createHash('sha256').update(JSON.stringify([ep.studio.fps, ep.studio.lang, ep.studio.voice, ep.studio.sound, ep.shots.map(s => [s.id, s.narration, s.say, s.minSeconds, s.tail, s.voiceDelay, s.cues, ...(s.speed ? [s.speed] : [])])])).digest('hex').slice(0, 12);

const C = {
  setup() {
    const dir = path.join(ROOT, 'voices'); fs.mkdirSync(dir, { recursive: true });
    for (const v of Object.values(au.VOICES)) { if (fs.existsSync(path.join(dir, v.dir, 'tokens.txt'))) { console.log(`${v.dir}: already installed`); continue; } console.log(`Downloading ${v.dir} ...`); const f = path.join(dir, v.dir + '.tar.bz2'); let r = spawnSync('curl', ['-fL', '--retry', '3', '-o', f, `https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/${v.dir}.tar.bz2`], { stdio: 'inherit' }); if (r.status) die('Download failed.'); r = spawnSync('tar', ['xjf', f, '-C', dir], { stdio: 'inherit' }); if (r.status) die('Could not unpack the voice.'); fs.rmSync(f); }
  },
  new() {
    if (!slug || !/^[a-z0-9][a-z0-9-]*$/.test(slug)) die('Give a slug such as my-first-story.'); const dir = path.join(ROOT, 'episodes', slug); if (fs.existsSync(dir)) die(`${slug} already exists; nothing was changed.`);
    const lang = flag('lang') || 'en', size = flag('size') || '9:16'; if (!au.VOICES[lang]) die('--lang must be en or ar.'); if (!SIZES[size]) die('--size must be one of ' + Object.keys(SIZES).join(', '));
    W(path.join(dir, 'BRIEF.md'), `# ${slug}\n\n- Page and series:\n- Audience:\n- The one question this answers:\n- Why someone would send it to a friend:\n- Platform and length:\n- Must include:\n- Must avoid:\n`);
    W(path.join(dir, 'studio.json'), { title: slug, lang, size, fps: 30, targetSeconds: [61, 90], tools: [], burnCaptions: true, theme: { bg: '#101418', ink: '#F4F6F2', accent: '#FFC53D', grain: .05 }, sound: { mood: 'deep', bed: .5 } });
    W(path.join(dir, 'facts.json'), []); W(path.join(dir, 'assets.json'), []);
    W(path.join(dir, 'shots.json'), [{ id: 'S01', template: 'statement', noClaims: true, narration: lang === 'ar' ? 'اكتب جملة البداية هنا.' : 'Write the opening line here.', props: { text: lang === 'ar' ? 'سؤال البداية' : 'The opening question' } }]);
    W(path.join(dir, 'tasks.json'), { gates: {}, tasks: ['facts', 'script', 'scenes', 'continuity', 'sound', 'qc', 'publish'].map(id => ({ id, owner: { facts: 'fact-researcher', script: 'story-writer', scenes: 'motion-engineer', continuity: 'continuity-reviewer', sound: 'sound-editor', qc: 'render-qc', publish: 'growth-publisher' }[id], status: 'queued', evidence: null })) });
    for (const d of ['assets', 'voice', 'work', 'review', 'output']) { fs.mkdirSync(path.join(dir, d), { recursive: true }); } console.log(`Created episodes/${slug}`);
  },
  validate() { if (!check(load(slug))) process.exit(1); },
  voice() {
    const ep = load(slug), { fps } = ep.studio, lines = au.narrate(ROOT, ep, ep.dir, ep.studio, ep.shots); let at = 0;
    for (const s of ep.shots) { const sp = lines[s.id].reduce((a, l) => a + l.samples.length / 48000, 0) + au.GAP * Math.max(0, lines[s.id].length - 1), d = Math.max(s.minSeconds || 1.5, (s.voiceDelay ?? .2) + sp + (s.tail ?? .3)); s.start = at; s.end = at + Math.ceil(d * fps) - 1; at = s.end + 1; }
    W(path.join(ep.dir, 'shots.json'), ep.shots); const items = au.placeVoice(lines, ep.shots, fps), caps = au.captions(items, fps), cues = [];
    ep.shots.forEach((s, i) => { if (s.cues) for (const c of s.cues) cues.push({ type: c.type, frame: Math.round(s.start + (c.at ?? 0) * (s.end - s.start)), gain: c.gain, length: c.length, shot: s.id }); else if (i) cues.push({ type: 'whoosh', frame: s.start, shot: s.id, gain: .7 }); });
    const m = path.join(ep.dir, 'work/audio/mix.wav'); au.writeWav(m, au.mix(items, cues, at, fps, ep.studio.sound));
    const v = au.voiceOf(ep.studio), all = Object.values(lines).flat(), kinds = [...new Set(all.map(l => l.source))], sup = au.supplied(ep.dir), given = sup && kinds.includes(sup.label), ok = given ? { commercial: sup.paid === true && kinds.every(k => k === sup.label || k === 'recorded'), licence: sup.licence } : au.clearance(ep.dir, v, all.filter(l => l.key).map(l => l.key));
    W(path.join(ep.dir, 'edit.json'), { script: scriptKey(ep), fps, frames: at, seconds: at / fps, narrators: kinds, narrationCleared: !(given || kinds.includes(v.dir)) || ok.commercial, narrationLicence: given || kinds.includes(v.dir) ? ok.licence : 'own recording', picture: ep.shots.map(s => ({ id: s.id, start: s.start, end: s.end })), cues, captions: caps });
    W(path.join(ep.dir, 'output/captions.srt'), au.srt(caps, fps)); console.log(`${ep.shots.length} shots, ${at} frames, ${(at / fps).toFixed(2)} s. Narration: ${kinds.join(', ') || 'none'}`);
    if ((given || kinds.includes(v.dir)) && !ok.commercial) console.log(`  note  This voice is not cleared for monetized videos: ${ok.licence}.`);
  },
  'voice-text'() { const ep = load(slug); console.log(ep.shots.filter(s => s.narration).map(s => au.pasteText(s)).join('\n<break time="1.5s" />\n')); },
  'voice-import'() {
    const ep = load(slug), file = rest[0], lines = ep.shots.filter(s => s.narration), provider = flag('provider'); if (!file || !fs.existsSync(file) || !provider) die('Use: voice-import <slug> <file> --provider "ElevenLabs" [--voice "Name"] [--paid]   Add --paid only if the creator said the plan was paid when the file was made.');
    const tmp = path.join(ep.dir, 'work/import.wav'); fs.mkdirSync(path.dirname(tmp), { recursive: true }); ff(['-y', '-i', file, '-ac', '1', '-ar', '48000', '-c:a', 'pcm_s16le', tmp]); const w = au.readWav(tmp); fs.rmSync(tmp);
    const parts = au.cutPauses(w.samples, w.rate, lines.length); lines.forEach((s, i) => au.writeWav(path.join(ep.dir, 'voice', `${s.id}.wav`), [parts[i]], w.rate));
    W(path.join(ep.dir, 'voice/source.json'), { kind: 'ai', provider, voice: flag('voice') || '', paid: rest.includes('--paid'), stated: new Date().toISOString().slice(0, 10) }); console.log(`${lines.length} lines saved in episodes/${slug}/voice. Next: node studio/cli.mjs voice ${slug}`);
  },
  voices() { const p = eleven.plan(), lang = flag('lang') || 'ar'; console.log(`ElevenLabs plan: ${p.tier} (${p.status}), ${p.left} characters left${p.tier === 'free' ? '. The free plan has no commercial licence.' : ''}`); for (const v of eleven.voices(lang)) console.log(`  ${v.id}  ${v.name}  [${[v.gender, v.category, v.languages.join(' ')].filter(Boolean).join(', ')}]`); },
  async sheet() {
    const ep = load(slug), e = timed(ep), b = await open(ROOT, ep, { scale: .35, captions: e.captions }), dir = path.join(ep.dir, 'review/frames'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true }); const list = [];
    try { for (const s of ep.shots) for (const [k, f] of [['a', s.start], ['b', (s.start + s.end) >> 1], ['c', s.end]]) { const p = path.join(dir, `${s.id}-${k}-${String(f).padStart(5, '0')}.jpg`); fs.writeFileSync(p, await b.grab(f, 'image/jpeg')); list.push(p); } } finally { await b.close(); }
    const out = path.join(ep.dir, 'review/contact-sheet.jpg'), cols = 6; ff([...list.flatMap(f => ['-i', f]), '-filter_complex', list.map((_, i) => `[${i}:v]`).join('') + `xstack=inputs=${list.length}:fill=white:layout=${list.map((_, i) => `${i % cols * (b.W + 8 | 0)}_${(i / cols | 0) * (b.H + 8 | 0)}`).join('|')}`, '-frames:v', '1', '-q:v', '3', out]); console.log(path.relative(ROOT, out));
  },
  async preview() { const ep = load(slug), e = timed(ep), out = path.join(ep.dir, 'review/preview.mp4'), r = await film(ROOT, ep, { captions: e.captions, audio: need(ep, 'work/audio/mix.wav', 'voice'), out, scale: .5, crf: 24 }); console.log(`${path.relative(ROOT, out)}: ${r.total} frames in ${r.seconds.toFixed(0)} s`); },
  async render() {
    const ep = load(slug); if (!check(ep)) process.exit(1); const e = timed(ep), out = path.join(ep.dir, 'output/master.mp4'), r = await film(ROOT, ep, { captions: e.captions, audio: need(ep, 'work/audio/mix.wav', 'voice'), out });
    W(path.join(ep.dir, 'output/render.json'), { version: version(ep), command: `node studio/cli.mjs render ${slug}`, frames: r.total, renderSeconds: Math.round(r.seconds) }); console.log(`Rendered ${r.total} frames in ${r.seconds.toFixed(0)} s`); await C.qc();
  },
  async qc() {
    const ep = load(slug), e = timed(ep), out = need(ep, 'output/master.mp4', 'render'), p = probe(out), v = p.streams.find(s => s.codec_type === 'video'), a = p.streams.find(s => s.codec_type === 'audio'), [w, h] = SIZES[ep.studio.size], rows = [], add = (n, ok, got, want) => rows.push({ check: n, result: ok === null ? 'UNCHECKED' : ok ? 'PASS' : 'FAIL', observed: String(got), expected: String(want) });
    add('Resolution', v.width === w && v.height === h, `${v.width}x${v.height}`, `${w}x${h}`); add('Frame rate', v.r_frame_rate === `${ep.studio.fps}/1`, v.r_frame_rate, `${ep.studio.fps}/1`); add('Decoded frames', +v.nb_read_frames === e.frames, v.nb_read_frames, e.frames);
    add('Duration', Math.abs(+p.format.duration - e.seconds) < .1, `${(+p.format.duration).toFixed(2)} s`, `${e.seconds.toFixed(2)} s`); add('Video format', v.codec_name === 'h264' && v.pix_fmt === 'yuv420p' && v.color_space === 'bt709', `${v.codec_name} ${v.pix_fmt} ${v.color_space}`, 'h264 yuv420p bt709'); add('Audio format', a?.codec_name === 'aac' && +a.sample_rate === 48000, `${a?.codec_name} ${a?.sample_rate}`, 'aac 48000');
    const log = ff(['-i', out, '-vf', 'blackdetect=d=0.25:pix_th=0.04,freezedetect=n=-60dB:d=1', '-af', 'ebur128=peak=true,silencedetect=n=-55dB:d=1', '-f', 'null', '-']), sum = log.slice(log.lastIndexOf('Summary:')), I = +sum.match(/I:\s+(-?[\d.]+)/)?.[1], tp = +sum.match(/Peak:\s+(-?[\d.]+)/)?.[1];
    add('Loudness', Math.abs(I + 14) <= 1.5, `${I} LUFS`, '-14 LUFS, within 1.5'); add('True peak', tp <= -1, `${tp} dBTP`, '-1 or lower'); const n = r => (log.match(r) || []).length; add('Black sections', !n(/black_start/g), n(/black_start/g), 0); add('Frozen sections', !n(/freeze_start/g), [...log.matchAll(/freeze_start: ([\d.]+)/g)].map(m => (+m[1]).toFixed(1) + ' s').join(', ') || 0, 0); add('Silent sections', !n(/silence_start/g), n(/silence_start/g), 0);
    const b = await open(ROOT, ep, { captions: e.captions, scale: .5 }); try { const f = e.frames >> 1, one = await b.grab(f, 'image/png'); await b.grab(0, 'image/png'); add('Repeatable render', one.equals(await b.grab(f, 'image/png')), `frame ${f} drawn twice`, 'identical'); } finally { await b.close(); }
    const { bad } = verify(ep); add('Facts, assets and originality', !bad.length, `${bad.length} problems`, 0); add('Narration cleared for paid use', e.narrationCleared, e.narrationLicence, 'cleared'); const nc = (ep.studio.tools || []).filter(t => ep.lock.find(l => l.name === t)?.commercial !== true); add('Outside tools cleared for paid use', !nc.length, nc.join(', ') || (ep.studio.tools || []).join(', ') || 'none used', 'all'); add('Assets cleared for paid use', ep.assets.every(x => x.commercial === true), ep.assets.filter(x => x.commercial !== true).map(x => x.id).join(', ') || 'all', 'all');
    const rj = path.join(ep.dir, 'output/render.json'); add('Master matches current project', fs.existsSync(rj) && J(rj).version === version(ep), fs.existsSync(rj) ? J(rj).version : 'unknown', version(ep)); add('Watched at normal speed by a person', okGate(ep, 'cut') ? true : null, ep.tasks.gates.cut?.by || 'nobody yet', 'cut gate approved');
    W(path.join(ep.dir, 'output/qc.json'), { file: 'output/master.mp4', sha256: crypto.createHash('sha256').update(fs.readFileSync(out)).digest('hex'), bytes: fs.statSync(out).size, version: version(ep), checks: rows }); rows.forEach(r => console.log(`  ${r.result.padEnd(9)} ${r.check}: ${r.observed} (expected ${r.expected})`)); if (rows.some(r => r.result === 'FAIL')) process.exitCode = 1;
  },
  async cards() {
    const ep = load(slug); timed(ep); const size = flag('size') || '4:5'; if (!SIZES[size]) die('Unknown size.'); const b = await open(ROOT, ep, { size, still: true }), dir = path.join(ep.dir, 'output/cards-' + size.replace(':', 'x')); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    try { for (const s of ep.shots) fs.writeFileSync(path.join(dir, s.id + '.png'), await b.grab(Math.round(s.start + (s.hero ?? .85) * (s.end - s.start)), 'image/png')); } finally { await b.close(); } console.log(`${ep.shots.length} pictures in ${path.relative(ROOT, dir)}`);
  },
  pack() {
    const ep = load(slug), pub = J(need(ep, 'publish.json', 'pack (after the growth-publisher writes publish.json) for')), qcf = need(ep, 'output/qc.json', 'qc'), q = J(qcf), blocks = [];
    if (q.version !== version(ep)) blocks.push('QC is for an older version. Render again.'); q.checks.filter(c => c.result === 'FAIL').forEach(c => blocks.push(`QC failed: ${c.check}`)); for (const g of GATES) if (!okGate(ep, g)) blocks.push(`"${g}" is not approved for this version.`);
    const ai = [...ep.assets.filter(a => a.origin === 'ai').map(a => a.id)], tts = J(path.join(ep.dir, 'edit.json')).narrators.some(n => n !== 'recorded'), src = ep.facts.filter(f => ep.shots.some(s => s.facts?.includes(f.id))).map(f => `- ${f.source.title}: ${f.source.url}`);
    const md = [`# ${pub.title}`, '', blocks.length ? `**ON HOLD. Do not post yet:**\n${blocks.map(b => '- ' + b).join('\n')}` : '**Approved for posting.**', '', ...Object.entries(pub.platforms).flatMap(([n, x]) => [`## ${n}`, '', ...(x.title ? [`Title: ${x.title}`, ''] : []), x.caption, '', (x.hashtags || []).join(' '), '']), '## First comment', '', pub.firstComment || '', '', '## Sources to paste in the description', '', ...new Set(src), '', '## Labels to switch on', '', `- AI-generated pictures: ${ai.length ? 'YES (' + ai.join(', ') + '). Turn on the AI label on every platform.' : 'none in this film.'}`, `- Synthetic narration: ${tts ? 'YES. Say so in the description, and turn on the AI label where the platform asks about AI audio.' : 'no, recorded by a person.'}`, `- Paid promotion: ${pub.sponsored ? 'YES. Turn on the paid-partnership label.' : 'no.'}`, ''].join('\n');
    W(path.join(ep.dir, 'output/POST.md'), md); console.log(blocks.length ? 'POST.md written, ON HOLD:\n' + blocks.map(b => '  ' + b).join('\n') : 'POST.md written. Approved for posting.');
  },
  approve() { const ep = load(slug), g = rest[0], by = flag('by'); if (!GATES.includes(g)) die('Gate must be one of ' + GATES.join(', ')); if (!by) die('Add --by "Name": approvals belong to a person.'); ep.tasks.gates[g] = { by, at: new Date().toISOString(), version: gateVersion(ep, g) }; W(path.join(ep.dir, 'tasks.json'), ep.tasks); console.log(`${g} approved by ${by} for version ${gateVersion(ep, g)}`); },
  task() {
    const ep = load(slug), [id, status, ...ev] = rest, t = ep.tasks.tasks.find(t => t.id === id), S = ['queued', 'active', 'review', 'approved', 'blocked']; if (!t) die('Task must be one of ' + ep.tasks.tasks.map(t => t.id).join(', ')); if (!S.includes(status)) die('Status must be one of ' + S.join(', '));
    t.status = status; if (ev.length) t.evidence = ev.join(' '); W(path.join(ep.dir, 'tasks.json'), ep.tasks); console.log(`${slug}: ${id} is ${status}`);
  },
  teardown() {
    const name = rest[0]; if (!['new', 'check'].includes(slug) || !/^[a-z0-9][a-z0-9-]*$/.test(name || '')) die('Use: teardown new <slug> --kind content|technique|channel|self, or teardown check <slug>');
    if (slug === 'new') { const kind = flag('kind') || 'content'; if (!td.KINDS.includes(kind)) die('--kind must be one of ' + td.KINDS.join(', ')); td.create(ROOT, name, kind, W); return console.log(`Created teardowns/${name} (${kind})`); }
    const { bad, warn, info } = td.check(ROOT, name); info.forEach(i => console.log('  ' + i)); warn.forEach(w => console.log('  note  ' + w)); bad.forEach(b => console.log('  FAIL  ' + b)); console.log(bad.length ? `${bad.length} problem(s) to fix.` : 'Teardown: PASS'); if (bad.length) process.exit(1);
  },
  prompt() { const t = build(ROOT); fs.writeFileSync(path.join(ROOT, 'MASTER_PROMPT.md'), t); console.log(`MASTER_PROMPT.md: ${t.split(/\s+/).length} words`); },
  skills() {
    if (!slug) return lib.LOCK.forEach(s => console.log(`${s.name.padEnd(19)}${lib.state(ROOT, s).padEnd(15)}${s.job.padEnd(12)}${s.commercial ? '' : 'NONCOMMERCIAL  '}${s.use}`)); if (slug !== 'install') die('Use: skills, or skills install <name|all>');
    const pick = rest[0] === 'all' ? lib.LOCK.filter(s => !s.system) : lib.LOCK.filter(s => s.name === rest[0]); if (!pick.length) die('Unknown skill. Names: all, ' + lib.LOCK.map(s => s.name).join(', ')); let failed = 0;
    for (const s of pick) { const st = lib.state(ROOT, s), full = rest.includes('--full');
      if (s.system) { console.log(`${s.name}: ${st}. ${s.limits}`); continue; } if (!s.commercial && !rest.includes('--noncommercial')) { console.log(`${s.name}: skipped, ${s.licence}. ${s.limits} To install it for noncommercial work add --noncommercial.`); continue; }
      if (st === 'ready' && !full) { console.log(`${s.name}: already installed`); continue; } if (st === 'CHANGED' || st === 'WRONG VERSION') { console.log(`${s.name}: ${st}. Nothing was overwritten; delete library/${s.name} yourself, then install again.`); failed++; continue; }
      try { console.log(`${s.name}: ${lib.install(ROOT, s, { full })}  [${s.licence}]  needs ${s.needs}`); } catch (e) { failed++; console.log(`${s.name}: FAILED. ${e.message}`); } }
    if (failed) process.exit(1);
  },
  status() {
    const all = slug ? [slug] : fs.readdirSync(path.join(ROOT, 'episodes')).filter(d => fs.existsSync(path.join(ROOT, 'episodes', d, 'studio.json')));
    for (const s of all) { const ep = load(s); console.log(`${s}: ${ep.studio.title}\n  gates: ${GATES.map(g => `${g} ${okGate(ep, g) ? 'approved' : ep.tasks.gates[g] ? 'STALE' : 'open'}`).join(', ')}\n  tasks: ${ep.tasks.tasks.map(t => `${t.id} ${t.status}`).join(', ')}\n  master: ${fs.existsSync(path.join(ep.dir, 'output/master.mp4')) ? 'yes' : 'no'}`); }
  },
};
if (!cmd || !C[cmd]) { console.log(HELP); process.exit(cmd ? 1 : 0); }
try { await C[cmd](); } catch (e) { die(e.message); }
