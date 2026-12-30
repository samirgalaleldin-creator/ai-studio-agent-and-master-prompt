---
name: art-direction
description: "Decide and check the look and movement of an episode: the one visual idea, scale, colour, type, camera, timing and hand-offs between shots. Use before building scenes and when a film looks generic, stiff or like slides."
---
# Art direction

## Decide first, in the episode's BRIEF.md

Six lines, before any code:

1. **Picture idea:** the one image or movement that carries the whole story. "A single cut straight down" is an idea. "Animated infographics" is not.
2. **Scale:** what is drawn to scale, and what is not and says so.
3. **World:** the material and light of the subject. Colour comes from there, not from the last film.
4. **Accent:** one bright colour with one meaning, such as "force". Use it nowhere else.
5. **Hero moment:** the frame worth a screenshot. It gets the most work, and it is usually the payoff.
6. **Signature:** one small thing only this series does.

Cover the title. If the frame could belong to any page, go back to line 1.

## A frame

- One hero. Everything else is quieter, smaller or darker. At phone size, the eye should land in under a second.
- Fill the frame. A small object on an empty field looks unfinished unless emptiness is the point.
- Three depths where the subject allows: something near, the subject, something far.
- Text: at most a title and one label besides captions. Text on calm areas only. Contrast at least 4.5 to 1.
- The bottom fifth and the right edge belong to the app. Stay inside `safe()`.
- The first frame must work as a cover: whole subject, readable title, already in motion.

## Movement

Starting values at 30 frames a second. Judge them on the preview.

| Move | Frames | Notes |
|---|---|---|
| Small thing arrives | 8 to 14 | Fast start, long settle. No bounce unless it is rubber |
| Small thing leaves | 5 to 9 | Quicker than it came |
| Camera to a new subject | 25 to 50 | Slow at both ends; most travel in the middle |
| Staggered items | 2 to 4 apart | In reading order |
| Hold after a number | 20 or more | Long enough to read it twice |

- Something always lives: dust, light, a slow push of 2 to 4%. Never drift an object only to avoid stillness.
- Motion means something. Down goes down, weight pushes, friction grips. If it only decorates, remove it.
- Arrive slightly before the word that names it, 2 to 6 frames.
- Camera moves share one path. `exit` of one shot equals `enter` of the next.
- One move at a time: the camera or the object, unless one causes the other.

## It looks like slides when

- each shot is a title, a picture and a fade;
- every shot has the same layout, or the background is a flat colour that changes per shot;
- things fade in instead of arriving from somewhere;
- icons stand in for the real thing;
- purple gradients, glows, floating particles or glass cards do the work of an idea.

Two of these in one film: change the picture idea, not the easing.

## Get help

Stiff movement: `motionmaxxing` or `bang-motion`. A cutaway or a model: `every-frame`. True 3D: `threejs-graphics` or `blender`, brought in with the `clip` template. Matching references over many rounds: `cook`. A generic cover: `unslop`. All are in the `toolbox` skill.
