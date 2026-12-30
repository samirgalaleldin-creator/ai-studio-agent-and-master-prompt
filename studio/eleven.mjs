// ElevenLabs narration. The key comes from ELEVENLABS_API_KEY, or is added by the network when it is saved as a network secret. It is never written to a file.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawnSync } from 'node:child_process';
export const MODEL = 'eleven_multilingual_v2'; // Speaks Arabic and accepts a speed. Output of models marked beta may not be used commercially.
const base = () => process.env.ELEVENLABS_BASE || 'https://api.elevenlabs.io';
export function call(route, body, out) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eleven-')), file = out || path.join(dir, 'reply');
  try {
    if (body) fs.writeFileSync(path.join(dir, 'body.json'), JSON.stringify(body));
    const r = spawnSync('curl', ['-sS', '-m', '90', '-K', '-', '-o', file, '-w', '%{http_code}', ...(body ? ['-H', 'Content-Type: application/json', '--data-binary', '@' + path.join(dir, 'body.json')] : []), base() + route], { input: `header = "xi-api-key: ${(process.env.ELEVENLABS_API_KEY || 'saved-as-network-secret').replace(/["\\\r\n]/g, '')}"\n`, encoding: 'utf8' });
    if (r.error) throw new Error(`curl did not run: ${r.error.message}`); if (r.status) throw new Error(`ElevenLabs could not be reached: ${r.stderr.trim().split('\n')[0]}`);
    if (r.stdout.trim() !== '200') { let why = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').slice(0, 400) : ''; if (out) fs.rmSync(file, { force: true }); try { const d = JSON.parse(why).detail; why = d.message || d; } catch {} throw new Error(`ElevenLabs answered ${r.stdout.trim()}: ${typeof why === 'string' ? why : JSON.stringify(why)}${r.stdout.trim() !== '401' ? '' : /permission/.test(String(why)) ? ' In ElevenLabs, give the key: Text to Speech (Access), Voices (Read), User (Read).' : ' Set ELEVENLABS_API_KEY to your key.'}`); }
    return out ? out : JSON.parse(fs.readFileSync(file, 'utf8'));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
export const plan = () => { const s = call('/v1/user/subscription'); return { tier: s.tier, status: s.status, left: s.character_limit - s.character_count }; };
export const voices = lang => call('/v2/voices?page_size=100').voices.map(v => ({ id: v.voice_id, name: v.name, category: v.category, gender: v.labels?.gender || '', languages: [...new Set([v.labels?.language, ...(v.verified_languages || []).map(l => l.language)].filter(Boolean))], preview: v.preview_url })).sort((a, b) => b.languages.includes(lang) - a.languages.includes(lang));
// One sentence to a 48 kHz WAV. The neighbouring sentences are sent as context so the reading flows; they are not spoken.
export function speak(v, text, { speed = 1, before, after, seed } = {}, wav) {
  if (!v.id) throw new Error('studio.json: voice.id is missing. List your voices with: node studio/cli.mjs voices'); if (speed < .7 || speed > 1.2) throw new Error(`ElevenLabs speed must be 0.7 to 1.2, not ${speed}.`);
  const pcm = wav + '.pcm'; fs.mkdirSync(path.dirname(wav), { recursive: true });
  call(`/v1/text-to-speech/${encodeURIComponent(v.id)}?output_format=pcm_24000`, { text, model_id: v.model || MODEL, voice_settings: { stability: .5, similarity_boost: .75, use_speaker_boost: true, speed }, ...(before ? { previous_text: before } : {}), ...(after ? { next_text: after } : {}), ...(seed === undefined ? {} : { seed }) }, pcm);
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 's16le', '-ar', '24000', '-ac', '1', '-i', pcm, '-ar', '48000', '-c:a', 'pcm_s16le', wav], { encoding: 'utf8' }); fs.rmSync(pcm, { force: true }); if (r.status) throw new Error(`ffmpeg could not read the voice: ${r.stderr}`);
}
