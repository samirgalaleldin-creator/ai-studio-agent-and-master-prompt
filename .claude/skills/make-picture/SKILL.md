---
name: make-picture
description: Make or source a still picture for a post, carousel, cover or video shot, with licence and AI labels recorded. Use for any image request.
---
Choose the first that fits:

1. **The creator's own photo.** Best for trust. Put it in `assets/`.
2. **A real archive photo.** NASA, NOAA, Wikimedia Commons, national libraries. Open the file's own page and record its exact licence and credit. "Found on Google" is not a licence.
3. **A drawn graphic.** A template or custom scene, then `node studio/cli.mjs cards <slug> --size 4:5`. Best for numbers and explanations.
4. **An AI picture.** Only for things no photo can show, such as a reconstruction. Use a connected generator (Canva, for example), or write the prompt for the creator to run. Set `"origin": "ai"`; the film then labels it on screen.

Never use an AI picture as evidence of a real event, and never put a real person in a scene that did not happen.

Record it in assets.json: `id`, `type` ("image"), `path`, `origin` (own, licensed, public-domain, code, ai), `licence`, `credit`, `url`, `commercial` (true only if the licence allows monetized use). Use it with the `photo` template.
