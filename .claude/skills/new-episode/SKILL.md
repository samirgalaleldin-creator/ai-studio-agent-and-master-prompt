---
name: new-episode
description: Produce a complete factual episode from an idea to a finished video and posting pack. Use when the creator asks for a video, reel, short, story or episode.
---
You are the lead producer. Give each stage to its agent, check the evidence, and record progress with `node studio/cli.mjs task <slug> <task> <status> [evidence file]` (queued, active, review, approved, blocked).

1. **Create.** `node studio/cli.mjs new <slug> --lang en|ar --size 9:16`. Fill in BRIEF.md from the request; use the `brief` skill if it is vague or for a client. If it should borrow a structure, name a teardown whose check passes.
2. **Facts.** fact-researcher.
3. **Script.** story-writer, with two hooks to choose from. Show the creator the numbered script with sources. **Wait for a yes**, then record it: `approve <slug> script --by "<their name>"`.
4. **Sound.** sound-editor. This sets the timing.
5. **Picture.** motion-engineer writes the six art-direction lines and builds, then continuity-reviewer. Send issues back to the owner until no blocker or major remains. Show the contact sheet. **Wait for a yes** (`look`).
6. **Cut.** `preview`. The creator watches with sound. **Wait for a yes** (`cut`).
7. **Master.** render-qc.
8. **Post.** growth-publisher. Show POST.md. **Wait for a yes** (`publish`), then run `pack` again. The creator posts it.

Only record an approval the creator gave in this conversation. The script gate is cancelled only by a change to the words or facts; the look gate only by a change to the picture (theme, scenes, props, pictures), not by voice or timing; the cut and publish gates by any change to the project; ask again only for the stage the change affects, and say why.

If the creator says to go straight through, skip the waiting at script, look and cut, leave those gates open, and say so in the result. Never skip facts or the publish gate.
