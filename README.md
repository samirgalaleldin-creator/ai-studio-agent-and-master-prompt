# AI Film Studio

Ask a question; get a sourced, narrated motion-graphic video, matching pictures and post text. It runs in Claude Code with a lead producer and eight specialists.

## Set up on your computer

You need Claude Code, Node.js 20 or newer, and ffmpeg. In this folder:

```bash
npm install
```

```bash
npx playwright install chromium
```

```bash
node studio/cli.mjs setup
```

The last one downloads the narration voices (about 170 MB). On Windows, run it all inside WSL.

Optional, for 3D, tighter text and studying other videos (about 250 MB):

```bash
node studio/cli.mjs skills install all
```

Then write your name for approvals and your country in a new file called `CONTEXT.private.md`. Git ignores it, so it stays on your computer. Your pages go in `CONTEXT.md`.

## Use it

Open Claude Code in this folder and accept the trust question, or the studio's rules stay off. You are now talking to the lead producer. Write what you want:

- `/new-series Hidden engineering, for curious adults`
- `/new-episode Why do planes leave white lines in the sky?`
- `/make-picture A carousel cover for episode 3`
- `/teardown What do top Arabic building videos have in common?`
- `/weekly-review` with your analytics attached

It asks for your yes at four points: script, look, cut and publish. It never posts for you.

## The team

| Agent | Owns |
|---|---|
| studio-producer (you talk to this one) | Brief, tasks, approvals |
| teardown-analyst | Studying other people's work, without copying it |
| fact-researcher | Facts and sources |
| story-writer | Script and shot order |
| motion-engineer | Moving pictures |
| continuity-reviewer | Finding errors |
| sound-editor | Voice, sound, captions |
| render-qc | Final file and measurements |
| growth-publisher | Titles, captions, income plan |

Their craft is in ten skills in `.claude/skills`.

## The master prompt

`MASTER_PROMPT.md` holds the whole studio in one file: producer, context, specialists and skills. Paste it into any AI chat to brief, research, write and plan there. Only Claude Code can draw, render and check. After you change an agent, a skill or `CONTEXT.md`, rebuild it with `node studio/cli.mjs prompt`.

## Outside skills

`node studio/cli.mjs skills` lists 21 outside tools, what each is for and whether it is installed. The producer opens one only when a job needs it. Each is fixed to one reviewed version.

- **Not for paid work:** Anything2Explainer and Video Talkcraft are licensed for noncommercial use only. They are not installed unless you add `--noncommercial`, and the final check fails any paid film that uses them.
- **Remotion** is free for individuals and companies of up to three people. Larger companies pay.
- Some need their own extras, such as Blender or a paid key. The list says which.

## Footage made elsewhere

A clip from Blender, Remotion or an AI video tool goes in the episode's `assets` folder and plays through the `clip` template. Declare where it came from in `assets.json`. AI footage gets a label on screen.

## Examples

- `episodes/ocean-depth`: finished English film with a custom scene.
- `episodes/maqta-01-burj-khalifa`: first film of مقطع, cut approved, on hold until the voice is licensed.
- `teardowns/maqta-self`: a worked teardown of your own series.
- `episodes/ocean-depth-ar`: short Arabic draft made only from templates.

## Use your own voice

Record each shot as a 16-bit WAV and save it as `episodes/<name>/voice/S01.wav`, `S02.wav` and so on. The film re-times itself to you.

## Use an ElevenLabs voice

You need a paid plan: the free one has no commercial licence. Create a key that has Text to Speech (Access), Voices (Read) and User (Read). On your computer, put it in `ELEVENLABS_API_KEY` before you open Claude Code. In the cloud, save it as a network secret for `api.elevenlabs.io`. Then:

```bash
node studio/cli.mjs voices
```

Tell the producer which voice you want.

Without a key, make the voice on the ElevenLabs website:

1. Get the script with its pauses: `node studio/cli.mjs voice-text <episode>`
2. Paste it once. Choose the model Eleven Multilingual v2, because newer models ignore the pauses. Download one file.
3. Give the file to the producer, with the voice's name and whether your plan is paid.

## Limits

- Drawn motion graphics, still photos with camera moves, and charts. It can include clips made elsewhere but does not generate live-action footage.
- Checks catch unsourced numbers, not wrong words. Read the script.
- Posting is manual.
