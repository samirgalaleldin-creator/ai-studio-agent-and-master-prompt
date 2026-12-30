// Three studio rules that should not depend on anyone remembering them.
import fs from 'node:fs';
const BUILDERS = ['story-writer', 'motion-engineer', 'sound-editor', 'growth-publisher'];
export function judge({ tool_name: tool, tool_input: i = {}, agent_type: who, agent_id: sub }) {
  const cmd = i.command || '', where = [i.file_path, i.path, i.pattern, i.glob, cmd].filter(Boolean).join(' ');
  // 1. Clean room: whoever builds never opens the original.
  if (BUILDERS.includes(who) && /teardowns\/[^\s]*(evidence|work|posts\.json|findings\.json)|teardowns\/\*\*/.test(where)) return 'Clean room: builders read only spec.md and ours.md in a teardown. If the spec is unclear, ask the lead producer.';
  if (BUILDERS.includes(who) && /teardowns\/?(\s|$|[^/\s]+\/?(\s|$))/.test(where)) return 'Clean room: search inside spec.md or ours.md by name, not across a whole teardown.';
  // 2. Approvals: only the lead records one, and the creator confirms it.
  if (sub && /cli\.mjs\s+approve\b/.test(cmd)) return 'Specialists never record an approval. Report back; the lead producer asks the creator.';
  if (['Write', 'Edit'].includes(tool) && /episodes\/[^/]+\/tasks\.json$/.test(i.file_path || '')) return 'tasks.json holds the approvals, so it is not edited by hand. Use: node studio/cli.mjs task <slug> <task> <status> [evidence]';
  // 3. Nobody's browser session is read to fetch a video.
  if (/--cookies(-from-browser)?\b/.test(cmd)) return 'The studio does not use browser cookies to download. Ask the creator to save the file and share it.';
  return null;
}
if (process.argv[1] && import.meta.url.endsWith('/guard.mjs') && process.argv[1].endsWith('guard.mjs')) {
  let input; try { input = JSON.parse(fs.readFileSync(0, 'utf8')); } catch { process.exit(0); }
  const why = judge(input); if (why) console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: why } }));
}
