import test from 'node:test'; import assert from 'node:assert/strict'; import os from 'node:os'; import fs from 'node:fs'; import path from 'node:path';
import { validate, numbers } from './checks.mjs'; import { judge } from '../.claude/hooks/guard.mjs'; import * as td from './teardown.mjs'; import { LOCK } from './skills.mjs'; import { build, TEAM, SKILLS } from './prompt.mjs'; import { captions, sentences, srt, readWav, writeWav, mix } from './audio.mjs';
const fact = { id: 'F1', values: [10935], source: { url: 'https://example.org' }, quote: 'q', status: 'verified' };
const ep = (o = {}) => ({ dir: os.tmpdir(), studio: { fps: 30 }, facts: [fact], assets: [], shots: [{ id: 'S01', template: 'number', facts: ['F1'], narration: 'It is 10,935 metres.', props: { value: 10935 }, start: 0, end: 29 }], ...o });
test('a sourced episode passes', () => assert.deepEqual(validate(ep()).bad, []));
test('numbers are read in Latin and Arabic digits', () => { assert.deepEqual(numbers('10,935 and 8,848.86'), [10935, 8848.86]); assert.deepEqual(numbers('١٠٬٩٣٥'), [10935]); });
test('an unsourced number in speech, text or chart data is caught', () => {
  for (const c of [{ narration: 'It is 11,000 metres.' }, { props: { value: 5 } }, { props: { text: '99 fish' } }, { props: { items: [{ label: 'x', value: 7 }] } }]) { const e = ep(); Object.assign(e.shots[0], c); assert.equal(validate(e).bad.length, 1, JSON.stringify(c)); }
});
test('unverified facts and missing links are caught', () => assert.equal(validate(ep({ facts: [{ ...fact, status: 'unverified', source: {} }] })).bad.length, 2));
test('a shot with no fact must say it makes no claim', () => { const e = ep(); e.shots[0] = { id: 'S01', template: 'statement', narration: 'Hello.', props: {}, start: 0, end: 9 }; assert.equal(validate(e).bad.length, 1); e.shots[0].noClaims = true; assert.equal(validate(e).bad.length, 0); });
test('gaps, overlaps and broken continuity are caught', () => { const e = ep(), s = e.shots[0]; e.shots = [{ ...s, exit: { d: 1 } }, { ...s, id: 'S02', start: 31, end: 60, enter: { d: 2 } }]; assert.equal(validate(e).bad.length, 2); });
test('an asset needs a licence', () => assert.ok(validate(ep({ assets: [{ id: 'a', origin: 'ai' }] })).bad.length));
test('sentences keep decimals together', () => assert.deepEqual(sentences('It is 8,848.86 m. Tall! نعم؟ لا.'), ['It is 8,848.86 m.', 'Tall!', 'نعم؟', 'لا.']));
test('captions never overlap', () => { const c = captions([{ shot: 'S01', text: 'The deepest scuba dive on record stopped here, at 332 metres.', at: 0, len: 4 }, { shot: 'S01', text: 'Then it went back up.', at: 4.05, len: 1.5 }], 30); assert.ok(c.length > 2); c.forEach((x, i) => { assert.ok(x.end >= x.start); if (i) assert.ok(x.start > c[i - 1].end); }); assert.match(srt(c, 30), /^1\n00:00:00,000 --> /); });
test('captions keep a number with its unit', () => { for (const c of captions([{ shot: 'S', text: 'The engineers poured a concrete slab 3.7 metres thick under it.', at: 0, len: 4 }], 30, 22)) assert.doesNotMatch(c.text, /\d$/); });
test('sound is repeatable, right length and never clips', () => { const v = [{ at: .2, samples: new Float32Array(24000).fill(.9) }], q = [{ type: 'hit', frame: 10 }, { type: 'whoosh', frame: 20 }], a = mix(v, q, 60, 30), b = mix(v, q, 60, 30); assert.equal(a[0].length, 96000); assert.deepEqual(a[0], b[0]); assert.ok(a[0].every(x => Math.abs(x) <= .951)); const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'st-')), 'a.wav'); writeWav(f, [a[0]]); assert.equal(readWav(f).samples.length, 96000); });
const ROOT = path.resolve(import.meta.dirname, '..'), put = (f, d) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof d === 'string' ? d : JSON.stringify(d)); };
test('copied lines are found in English and Arabic, and shared facts are not', () => {
  assert.ok(td.copied('So: nobody tells you what is really under this tower, friends.', 'Nobody tells you what is really under this tower!')); assert.equal(td.copied('The tower is 828 metres high and stands on sand.', 'It is 828 metres high, says the paper.'), null);
  assert.ok(td.copied('أطولُ مبنى في العالم لا يقف على صخر', 'اطول مبنى في العالم لا يقف هنا')); assert.equal(td.copied('أطول مبنى في العالم تحمله قوة خفية', 'أطول مبنى في العالم في دبي'), null);
});
test('a teardown needs labels, sources, honest counts and its own words', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'td-')), dir = td.create(root, 'x', 'content', put); assert.ok(td.check(root, 'x').bad.length >= 3);
  put(path.join(dir, 'target.md'), '- Kind: content\n- The one thing we want to learn: how they hold people\n'); put(path.join(dir, 'evidence/a.txt'), 'nobody ever tells you what is hiding right under this street');
  const f = (id, label, o = {}) => ({ id, finding: 'x', label, source: 'evidence/a.txt', ...o }), good = [f('1', 'SEEN'), f('2', 'INFERRED', { next: 'test it' }), { id: '3', finding: 'x', label: 'UNKNOWN', next: 'we choose' }]; put(path.join(dir, 'findings.json'), good);
  const post = (views, traits) => ({ url: 'https://e.org', account: 'a', views, usual: 100, firstLine: '', onScreen: '', promise: '', shape: [], turn: '', questions: ['how deep?'], traits }); put(path.join(dir, 'posts.json'), [post(500, ['question']), post(900, ['question', 'map']), post(700, ['map', 'question']), post(200, ['map'])]);
  put(path.join(dir, 'spec.md'), 'word '.repeat(50)); put(path.join(dir, 'ours.md'), 'Our proof: ours\n'); let r = td.check(root, 'x'); assert.deepEqual(r.bad, []); assert.ok(r.info.some(i => i.includes('more than half of 3: question (3), map (2)'))); assert.equal(r.warn.length, 2);
  put(path.join(dir, 'findings.json'), [f('1', 'SEEN', { source: 'evidence/none.txt' }), f('2', 'INFERRED'), { id: '3', label: 'UNKNOWN' }, f('4', 'MAYBE')]); assert.equal(td.check(root, 'x').bad.length, 4);
  put(path.join(dir, 'findings.json'), good); put(path.join(dir, 'spec.md'), 'word '.repeat(50) + 'nobody ever tells you what is hiding right under this'); assert.equal(td.check(root, 'x').bad.length, 1);
  assert.equal(td.borrowed(root, 'S01', 'Nobody ever tells you what is hiding right under this street.').length, 1); assert.equal(td.borrowed(root, 'S01', 'What is under the street?').length, 0);
});
test('a noncommercial or unknown tool is reported', () => { const e = o => ep({ studio: { fps: 30, tools: o }, lock: LOCK }); assert.equal(validate(e(['cook'])).warn.length, 0); assert.equal(validate(e(['talkcraft'])).warn.length, 1); assert.equal(validate(e(['nope'])).bad.length, 1); });
test('a clip needs a video asset', () => { const e = ep({ assets: [{ id: 'v', type: 'image', origin: 'own', licence: 'own', commercial: true }] }); Object.assign(e.shots[0], { template: 'clip', props: { asset: 'v' } }); assert.equal(validate(e).bad.length, 1); e.assets[0].type = 'video'; assert.equal(validate(e).bad.length, 0); });
test('the guard keeps builders out of evidence and specialists away from approvals', () => {
  const b = (tool_input, o = {}) => judge({ tool_name: 'Read', tool_input, agent_type: 'story-writer', agent_id: 'a', ...o });
  assert.ok(b({ file_path: '/p/teardowns/x/evidence/a.txt' })); assert.ok(b({ command: 'cat teardowns/x/posts.json' }, { tool_name: 'Bash' })); assert.ok(b({ command: 'grep -r hook teardowns/' }, { tool_name: 'Bash' })); assert.ok(b({ path: '/p/teardowns' }, { tool_name: 'Grep' }));
  assert.equal(b({ file_path: '/p/teardowns/x/spec.md' }), null); assert.equal(b({ file_path: '/p/episodes/x/shots.json' }), null); assert.equal(b({ file_path: '/p/teardowns/x/evidence/a.txt' }, { agent_type: 'teardown-analyst' }), null);
  const c = { command: 'node studio/cli.mjs approve x script --by "A"' }; assert.ok(judge({ tool_name: 'Bash', tool_input: c, agent_type: 'render-qc', agent_id: 'a' })); assert.equal(judge({ tool_name: 'Bash', tool_input: c, agent_type: 'studio-producer' }), null);
  assert.ok(judge({ tool_name: 'Edit', tool_input: { file_path: '/p/episodes/x/tasks.json' }, agent_type: 'studio-producer' })); assert.ok(judge({ tool_name: 'Bash', tool_input: { command: 'yt-dlp --cookies-from-browser firefox u' } }));
});
test('every outside skill is pinned and has a licence', () => { assert.equal(LOCK.length, 21); for (const s of LOCK) { assert.ok(s.licence && s.use && s.limits && typeof s.commercial === 'boolean', s.name); if (!s.system) assert.match(s.commit, /^[0-9a-f]{40}$/, s.name); } });
test('agents and skills are complete, and the master prompt matches them', () => {
  assert.deepEqual(fs.readdirSync(path.join(ROOT, '.claude/skills')).sort(), [...SKILLS].sort()); assert.deepEqual(fs.readdirSync(path.join(ROOT, '.claude/agents')).sort(), [...TEAM, 'studio-producer'].map(n => n + '.md').sort());
  for (const t of LOCK) assert.ok(fs.readFileSync(path.join(ROOT, '.claude/skills/toolbox/SKILL.md'), 'utf8').includes(t.name), `toolbox does not mention ${t.name}`);
  assert.equal(fs.readFileSync(path.join(ROOT, 'MASTER_PROMPT.md'), 'utf8'), build(ROOT), 'Run: node studio/cli.mjs prompt');
});
test('ElevenLabs lines are voiced once, and cleared only on a paid plan', async () => {
  const { spawn } = await import('node:child_process'), { narrate, voiceOf, clearance } = await import('./audio.mjs');
  const server = `const h=require('http').createServer((q,r)=>{let b='';q.on('data',d=>b+=d).on('end',()=>{const bad=q.headers['xi-api-key']!=='k1';if(bad){r.statusCode=401;return r.end('{"detail":{"message":"bad key"}}')}if(q.url.includes('subscription'))return r.end(JSON.stringify({tier:process.argv[1],status:'active',character_limit:10,character_count:1}));const t=JSON.parse(b);if(t.model_id!=='eleven_multilingual_v2'||!t.text){r.statusCode=422;return r.end('{}')}const o=Buffer.alloc(48000);for(let i=0;i<24000;i++)o.writeInt16LE(Math.sin(i/9)*9000|0,i*2);r.end(o)})}).listen(0,'127.0.0.1',()=>console.log(h.address().port))`;
  const shots = [{ id: 'S01', narration: 'One. Two.' }, { id: 'S02', narration: 'Three.' }], studio = { lang: 'ar', voice: { provider: 'elevenlabs', id: 'v1', name: 'Test' } }, keep = { ...process.env };
  try { for (const tier of ['free', 'starter']) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'el-')), p = spawn(process.execPath, ['-e', server, tier]), port = await new Promise(ok => p.stdout.once('data', d => ok(String(d).trim())));
    Object.assign(process.env, { ELEVENLABS_BASE: `http://127.0.0.1:${port}`, ELEVENLABS_API_KEY: 'wrong', NO_PROXY: '127.0.0.1', no_proxy: '127.0.0.1' }); assert.throws(() => narrate(ROOT, {}, dir, studio, shots), /401: bad key/); process.env.ELEVENLABS_API_KEY = 'k1';
    const out = narrate(ROOT, {}, dir, studio, shots), keys = Object.values(out).flat().map(l => l.key); assert.equal(keys.length, 3); assert.ok(Math.abs(out.S02[0].samples.length - 48000) < 200); assert.equal(clearance(dir, voiceOf(studio), keys).commercial, tier === 'starter'); assert.equal(clearance(dir, voiceOf(studio), [...keys, 'x']).commercial, false);
    p.kill(); narrate(ROOT, {}, dir, studio, shots); // from the cache: the server is gone
    assert.ok(!fs.readFileSync(path.join(dir, 'voice/elevenlabs.json'), 'utf8').includes('k1')); fs.rmSync(dir, { recursive: true });
  } } finally { for (const k of ['ELEVENLABS_BASE', 'ELEVENLABS_API_KEY', 'NO_PROXY', 'no_proxy']) keep[k] === undefined ? delete process.env[k] : process.env[k] = keep[k]; }
});
test('a long take is cut at its pauses, or not at all, and supplied AI voices are never called recordings', async () => {
  const { cutPauses, pasteText, supplied } = await import('./audio.mjs'), r = 1000, tone = n => Array.from({ length: n * r }, (_, i) => Math.sin(i) * .5), hush = n => new Array(n * r).fill(0), take = Float32Array.from([...tone(2), ...hush(1.5), ...tone(1), ...hush(.4), ...tone(1), ...hush(1.5), ...tone(2)]);
  assert.deepEqual(cutPauses(take, r, 3).map(p => Math.round(p.length / 100)), [28, 39, 28]); assert.throws(() => cutPauses(take, r, 4), /3 parts but the script has 4/);
  assert.equal(pasteText({ narration: 'سبعة أوتاد تجريبية. يحمله؟', say: 'سَبْعَةَ أَوْتَادٍ تَجْرِيبِيَّه. يَحْمِلُهْ؟' }), 'سَبْعَةَ أَوْتَادٍ تَجْرِيبِيَّة. يَحْمِلُه؟');
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'sup-')); assert.equal(supplied(d), null); fs.mkdirSync(path.join(d, 'voice')); fs.writeFileSync(path.join(d, 'voice/source.json'), JSON.stringify({ kind: 'ai', provider: 'ElevenLabs', voice: 'X', paid: false })); assert.match(supplied(d).licence, /not confirmed/); fs.rmSync(d, { recursive: true });
});
