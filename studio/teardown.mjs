// Taking other people's work apart without carrying any of it across.
import fs from 'node:fs'; import path from 'node:path';
export const KINDS = ['content', 'technique', 'channel', 'self'], MOAT = ['Audience', 'Trust', 'Data', 'Rights', 'Know-how', 'Community'];
const read = f => fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '', PRIVATE = ['evidence', 'work'], TEXT = /\.(txt|md|srt|vtt|json|csv|html?)$/i;
const ALEF = /[\u0622\u0623\u0625]/g, MARKS = /[\u064B-\u0652\u0670\u0640]/g;
export const words = s => s.toLowerCase().replace(MARKS, '').replace(ALEF, '\u0627').match(/[\p{L}\p{N}]+/gu) || [];
// Longest run of words that two texts share, if it is long enough to be copying. Arabic packs more into a word, so its limit is lower.
export function copied(text, source, limit = /[\u0600-\u06FF]/.test(text) ? 6 : 8) {
  const a = words(text), b = words(source), seen = new Set(); for (let i = 0; i + limit <= b.length; i++) seen.add(b.slice(i, i + limit).join(' '));
  for (let i = 0; i + limit <= a.length; i++) if (seen.has(a.slice(i, i + limit).join(' '))) return a.slice(i, i + limit).join(' '); return null;
}
function files(dir) { return !fs.existsSync(dir) ? [] : fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(path.join(dir, e.name)) : TEXT.test(e.name) ? [path.join(dir, e.name)] : []); }
export const evidence = dir => PRIVATE.flatMap(p => files(path.join(dir, p)));
// Every teardown's evidence against one text. Used on episode scripts and post text as well as on specs.
export function borrowed(root, label, text) {
  const base = path.join(root, 'teardowns'), bad = []; if (!fs.existsSync(base)) return bad;
  for (const t of fs.readdirSync(base)) for (const f of evidence(path.join(base, t))) { const c = copied(text, read(f)); if (c) bad.push(`${label}: "${c}" is word for word from teardowns/${t}/${path.relative(path.join(base, t), f)}. Say it in your own words.`); }
  return bad;
}
export function create(root, slug, kind, W) {
  const dir = path.join(root, 'teardowns', slug); if (fs.existsSync(dir)) throw new Error(`teardowns/${slug} already exists; nothing was changed.`);
  W(path.join(dir, 'target.md'), `# ${slug}\n\n- Kind: ${kind}\n- Who or what we are studying:\n- The one thing we want to learn:\n- Which episode or series will use it:\n- How we have access (public page, or paying customer under our own name):\n\n## Rules for every session\n1. Every finding names its source.\n2. A guess is labelled INFERRED.\n3. No words, footage, faces, code, icons or design are carried across.\n`);
  W(path.join(dir, 'findings.json'), []); if (kind === 'content') W(path.join(dir, 'posts.json'), []);
  W(path.join(dir, 'spec.md'), kind === 'self' ? '# What a stranger can copy\n\n' : '# Spec, in our own words\n\nWhat it does, step by step. No quotes, no names, no code.\n\n');
  W(path.join(dir, 'ours.md'), `# What we will do differently\n\n${kind === 'self' ? `| Below the line | Rating | Evidence |\n|---|---|---|\n${MOAT.map(m => `| ${m} | ? | |`).join('\n')}\n\nRating is none, some or strong.\n` : '- Our own story and proof:\n- What we change:\n- What we leave behind:\n'}`);
  fs.mkdirSync(path.join(dir, 'evidence'), { recursive: true }); return dir;
}
export function check(root, slug) {
  const dir = path.join(root, 'teardowns', slug); if (!fs.existsSync(dir)) throw new Error(`No teardown "${slug}". Create it with: node studio/cli.mjs teardown new ${slug} --kind content`);
  const target = read(path.join(dir, 'target.md')), kind = target.match(/Kind: *(\w+)/)?.[1], J = n => JSON.parse(read(path.join(dir, n)) || '[]'), bad = [], warn = [], info = [], F = J('findings.json');
  if (!KINDS.includes(kind)) bad.push(`target.md: Kind must be one of ${KINDS.join(', ')}.`); if (/we want to learn: *$/m.test(target)) bad.push('target.md: say the one thing we want to learn.');
  if (!F.length) bad.push('findings.json is empty.'); if (new Set(F.map(f => f.id)).size !== F.length) bad.push('Two findings share an ID.');
  const real = s => /^https?:\/\//.test(s || '') || (s && fs.existsSync(path.join(dir, s))) || (kind === 'self' && s && fs.existsSync(path.join(root, s)));
  for (const f of F) {
    if (!['SEEN', 'INFERRED', 'UNKNOWN'].includes(f.label)) bad.push(`${f.id}: label must be SEEN, INFERRED or UNKNOWN.`);
    if (f.label !== 'UNKNOWN' && !real(f.source)) bad.push(`${f.id}: source must be a link or a file that exists (${f.source || 'none given'}).`);
    if (f.label === 'INFERRED' && !f.next) bad.push(`${f.id}: a guess needs "next": how to test it.`); if (f.label === 'UNKNOWN' && !f.next) bad.push(`${f.id}: an unknown needs "next": what we decide to do ourselves.`);
  }
  info.push(`Findings: ${['SEEN', 'INFERRED', 'UNKNOWN'].map(l => `${F.filter(f => f.label === l).length} ${l}`).join(', ')}`);
  if (kind === 'content') {
    const P = J('posts.json'); for (const [i, p] of P.entries()) for (const k of ['url', 'account', 'views', 'usual', 'firstLine', 'onScreen', 'promise', 'shape', 'turn', 'questions', 'traits']) if (p[k] === undefined || (['views', 'usual'].includes(k) && !(p[k] > 0))) bad.push(`posts.json #${i + 1}: "${k}" is missing.`);
    const ok = P.filter(p => p.views > 0 && p.usual > 0), out = ok.filter(p => p.views / p.usual >= 5), n = {}; if (out.length < 20) warn.push(`${out.length} posts did five times their account's usual; the method asks for 20. Treat the pattern as a hint.`); if (ok.length > out.length) warn.push(`${ok.length - out.length} posts are under five times the usual and were not counted.`);
    for (const p of out) for (const t of new Set(p.traits || [])) n[t] = (n[t] || 0) + 1; const top = Object.entries(n).filter(([, c]) => c > out.length / 2).sort((a, b) => b[1] - a[1]); info.push(top.length ? `Shared by more than half of ${out.length}: ${top.map(([t, c]) => `${t} (${c})`).join(', ')}` : 'No trait is shared by more than half.');
    const q = {}; for (const p of ok) for (const x of new Set(p.questions || [])) q[x] = (q[x] || 0) + 1; const ask = Object.entries(q).filter(([, c]) => c > 1).sort((a, b) => b[1] - a[1]); if (ask.length) info.push(`Asked under more than one post: ${ask.map(([t, c]) => `${t} (${c})`).join('; ')}`);
  }
  const spec = read(path.join(dir, 'spec.md')), ours = read(path.join(dir, 'ours.md')); if (words(spec).length < 40) bad.push('spec.md is not written yet.'); if (/```/.test(spec)) bad.push('spec.md contains code. Describe the behaviour in words.');
  if (kind === 'self') { for (const m of MOAT) if (!new RegExp(`\\| *${m} *\\| *(none|some|strong) *\\|`, 'i').test(ours)) bad.push(`ours.md: rate ${m} as none, some or strong.`); }
  else { if (/(proof|change|behind): *$/m.test(ours)) bad.push('ours.md: fill in all three lines.'); for (const [n, t] of [['spec.md', spec], ['ours.md', ours]]) for (const f of evidence(dir)) { const c = copied(t, read(f)); if (c) bad.push(`${n}: "${c}" is word for word from ${path.relative(dir, f)}.`); } }
  return { bad, warn, info };
}
