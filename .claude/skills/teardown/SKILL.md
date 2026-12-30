---
name: teardown
description: Take apart top posts, one technique, a rival page or the creator's own page, and turn it into a spec the studio can build from without copying. Use for "why does this work", "study this channel", "what is my niche doing", "make something like this", competitor checks, or "what could someone copy from us".
argument-hint: "[what to study]"
---
# Teardown

Two rooms. In the first, the analyst studies the original and writes a spec. In the second, the builders work from the spec and never see the original. Only the spec crosses.

`node studio/cli.mjs teardown new <slug> --kind <kind>`, then fill in `target.md` with one thing to learn. "How do they keep people to the end?" is a target. "Their channel" is not.

| Kind | The question | Lands in |
|---|---|---|
| `content` | What do the posts that beat their own account share? | A series format or a script shape |
| `technique` | How does this one shot, move or caption work? | One scene |
| `channel` | How does this page win strangers and earn? | A series or income plan |
| `self` | What could a stranger copy from us in a month, and what not? | What to build next |

## Findings

`findings.json`: `id`, `finding`, `label`, `source`, `next`.

- **SEEN**: it is on the page or in the file. `source` is a link or a path in `evidence/`.
- **INFERRED**: a guess that fits. `next` says how to test it.
- **UNKNOWN**: cannot be learned from outside. `next` says what we decide ourselves. This is where the film becomes ours.

## content

1. Collect about 20 posts that did at least five times that account's usual views, from several accounts. Usual is the middle value of its last 20 or so posts, leaving out the last few days. The multiple matters, not the size: a big page's normal day proves nothing.
2. Collect by hand, or from files, links and screenshots the creator shares. Do not point a scraper at social platforms.
3. One entry per post in `posts.json`: `url`, `account`, `views`, `usual`, `firstLine` (the idea of it, in your words), `onScreen` (first 3 seconds), `promise`, `shape` (`[{ "part", "seconds" }]`), `turn`, `questions` (asked more than once in the comments, each worded the same way every time), `traits` (short labels, spelled the same way every time).
4. `teardown check` counts the traits. Use its counts, not your impression.
5. For the two or three best, `reverse-video` in the toolbox measures cuts, pacing and captions.
6. Spec: the shape as a timeline with the job of each part. Ours: our story, our proof, and the question their comments keep asking that nobody has answered.

## technique

Watch it slowly and write: what the viewer sees, start and end state, what moves and what holds, how long each part takes, what triggers it, and what it makes the viewer understand. Then write why it works (INFERRED) and two other ways to get the same effect. The motion-engineer builds from that, in our colours and for our subject. If the result could be mistaken for the original, it is not finished.

## channel

Look in public places, save each to `evidence/<date>/`:

1. Paid ads: Meta, Google and TikTok ad libraries. An ad that has run for months is probably working (INFERRED).
2. The page's bio, pinned posts and links, today and a year ago (web.archive.org).
3. Their newsletter or free offer, joined under the creator's own name. Note what arrives on which day and when they first ask for money.
4. Best and worst comments. Complaints that repeat are openings.
5. Sponsors: who, how often, how disclosed.
6. Job posts and announcements: where they are going.
7. What a chatbot says about them, and about us.

To watch a page, run the same list again later and compare the dated folders. Report only what changed. If nothing did, say "no change". Offer to schedule it; do not schedule it unasked.

## self

Pretend to be a rival who has a month. Use only what is public. In `spec.md`, list what they could copy: subjects, format, look, posting rhythm. In `ours.md`, rate six things a copy cannot carry: Audience, Trust, Data, Rights, Know-how, Community, each none, some or strong, with evidence. Be strict: a plan is "none". Then test it: if a perfect copy of the page opened tomorrow and posted twice as often, why would a follower stay? Recommend one thing to build this quarter.

## Rules

- Public pages, or a paying customer under their own name. No fake accounts, no borrowed logins, no paywall tricks, no browser cookies.
- Never carry over words, footage, music, faces, thumbnails, names, exact colours or code. The check catches copied words. The rest is on you.
- `evidence/` stays on this computer. It is other people's work.
- One creator's posts show that creator's habits. Say so instead of calling it a rule.

Method adapted from Greg Isenberg, *How to Reverse Engineer Anything with AI Agents*, chapters 3 to 10.
