// The outside-skill library: fetch one reviewed commit, never "latest".
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
export const LOCK = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'skills.lock.json'), 'utf8')).skills;
const git = (dir, ...a) => spawnSync('git', ['-c', 'core.hooksPath=/dev/null', '-c', 'core.symlinks=false', ...a], { cwd: dir, encoding: 'utf8', env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_LFS_SKIP_SMUDGE: '1' } });
export const home = (root, s) => path.join(root, 'library', s.name);
export function state(root, s) {
  if (s.system) return spawnSync(s.system, ['-version']).error ? 'missing' : 'ready';
  const dir = home(root, s); if (!fs.existsSync(path.join(dir, '.git'))) return 'not installed';
  if (git(dir, 'rev-parse', 'HEAD').stdout.trim() !== s.commit) return 'WRONG VERSION';
  return git(dir, 'diff', '--quiet', 'HEAD').status ? 'CHANGED' : 'ready';
}
export function install(root, s, { full = false } = {}) {
  const dir = home(root, s), tmp = dir + '.part'; fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
  const run = (...a) => { const r = git(tmp, ...a); if (r.status) { fs.rmSync(tmp, { recursive: true, force: true }); throw new Error(`${s.name}: git ${a[0]} failed. ${(r.stderr || '').trim().split('\n').pop()}`); } return r.stdout.trim(); };
  run('init', '-q'); run('remote', 'add', 'origin', `https://github.com/${s.repo}`);
  // Claude Code loads instruction files it finds in any folder it reads. A library skill must not bring its own along.
  const never = ['CLAUDE.md', 'CLAUDE.local.md', 'AGENTS.md', '.claude/', '.mcp.json'].map(x => '!' + x);
  run('sparse-checkout', 'set', '--no-cone', ...(!full && s.include || ['/*', ...(full ? [] : s.exclude || []).map(x => '!' + x)]), ...never);
  run('fetch', '-q', '--depth', '1', '--filter=blob:none', 'origin', s.commit); run('checkout', '-q', 'FETCH_HEAD');
  if (run('rev-parse', 'HEAD') !== s.commit) throw new Error(`${s.name}: the commit is not the reviewed one.`);
  if (!fs.existsSync(path.join(tmp, s.entry))) throw new Error(`${s.name}: ${s.entry} is missing.`);
  fs.rmSync(dir, { recursive: true, force: true }); fs.renameSync(tmp, dir); return path.join('library', s.name, s.entry);
}
