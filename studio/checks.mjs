// Mechanical checks. They catch what can be proven; people and the review agents judge the rest.
import fs from 'node:fs'; import path from 'node:path';
const latin = s => String(s).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٬/g, ',').replace(/٫/g, '.');
export const numbers = s => (latin(s).match(/\d[\d,]*(?:\.\d+)?/g) || []).map(n => Number(n.replace(/,/g, '')));
function shown(shot) {
  const out = [shot.narration || ''];
  const walk = (v, k) => { if (typeof v === 'string') { if (k !== 'asset') out.push(v); } else if (typeof v === 'number') { if (k === 'value') out.push(String(v)); } else if (v && typeof v === 'object') for (const [kk, x] of Object.entries(v)) walk(x, Array.isArray(v) ? k : kk); };
  walk(shot.props || {}, ''); return out;
}
export function validate(ep) {
  const { dir, studio, shots, facts, assets } = ep, bad = [], warn = [], F = new Map(facts.map(f => [f.id, f])), A = new Map(assets.map(a => [a.id, a]));
  if (new Set(shots.map(s => s.id)).size !== shots.length) bad.push('Two shots share an ID.');
  for (const f of facts) {
    if (!/^https?:\/\//.test(f.source?.url || '')) bad.push(`${f.id}: no source link.`);
    if (!f.quote) bad.push(`${f.id}: no supporting quote from the source.`);
    if (f.evidence === 'search-extract') warn.push(`${f.id}: confirmed from a search extract. Open ${f.source?.url} yourself before posting.`);
    if (f.status !== 'verified') bad.push(`${f.id}: status is "${f.status}", not "verified".`);
  }
  for (const s of shots) {
    if (!s.template && !s.module) bad.push(`${s.id}: needs a template or a module.`);
    if (s.module && !fs.existsSync(path.join(dir, s.module))) bad.push(`${s.id}: missing ${s.module}.`);
    const ok = (s.facts || []).flatMap(id => { if (!F.has(id)) bad.push(`${s.id}: unknown fact ${id}.`); return F.get(id)?.values || []; });
    for (const text of shown(s)) for (const n of numbers(text)) if (!ok.includes(n)) bad.push(`${s.id}: the number ${n} in "${text.slice(0, 60)}" is not in a linked fact.`);
    if (!(s.facts || []).length && !s.noClaims) bad.push(`${s.id}: link a fact, or set "noClaims": true if it states none.`);
    for (const id of [s.props?.asset].filter(Boolean)) if (!A.has(id)) bad.push(`${s.id}: unknown asset ${id}.`);
  }
  for (const a of assets) {
    if (a.path && !fs.existsSync(path.join(dir, a.path))) bad.push(`${a.id}: file ${a.path} is missing.`);
    if (!a.licence) bad.push(`${a.id}: no licence recorded.`); if (!a.origin) bad.push(`${a.id}: origin must be own, licensed, public-domain, code or ai.`);
    if (a.commercial !== true) warn.push(`${a.id}: not cleared for paid or monetized use.`);
  }
  if (shots.every(s => Number.isInteger(s.start))) {
    let next = 0; for (const s of shots) { if (s.start !== next) bad.push(`${s.id}: starts at ${s.start}, expected ${next} (gap or overlap).`); if (s.end < s.start) bad.push(`${s.id}: ends before it starts.`); next = s.end + 1; }
    const secs = next / studio.fps; if (studio.targetSeconds && (secs < studio.targetSeconds[0] || secs > studio.targetSeconds[1])) warn.push(`Runtime is ${secs.toFixed(1)} s; the target is ${studio.targetSeconds.join(' to ')} s.`);
  } else warn.push('Shots are not timed yet. Run the voice step.');
  for (const t of studio.tools || []) { const l = (ep.lock || []).find(l => l.name === t); if (!l) bad.push(`studio.json: unknown tool "${t}". Names are in studio/skills.lock.json.`); else if (!l.commercial) warn.push(`${t}: ${l.licence}. This film cannot earn money unless its author agrees in writing.`); }
  for (const s of shots) { const a = A.get(s.props?.asset), want = s.template === 'clip' ? 'video' : s.template === 'photo' ? 'image' : null; if (a && want && a.type !== want) bad.push(`${s.id}: the ${s.template} template needs an asset of type "${want}".`); }
  // World state that must carry across a cut, for shots that declare it.
  shots.forEach((s, i) => { const p = shots[i - 1]; if (p?.exit && s.enter && JSON.stringify(p.exit) !== JSON.stringify(s.enter)) bad.push(`${p.id} to ${s.id}: exit ${JSON.stringify(p.exit)} does not match enter ${JSON.stringify(s.enter)}.`); });
  return { bad, warn };
}
