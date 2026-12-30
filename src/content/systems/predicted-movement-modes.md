---
title: Predicted traversal
summary: Eight custom movement modes plus dash and sprint on one Character Movement Component. The owning client feels every move at once, and the server runs the same move to confirm it.
tags: [cmc, networking, tools]
video:
  youtubeId: 3y4Gz-8LgAw                  # Full run
  thumbnail: /media/traversal/cover.jpg
preview: /media/traversal/loop.mp4        # plays on card hover
clips:
  - { youtubeId: dILWeC7Rs0g, caption: 'Wall run on three surfaces: a flat wall, a faster one with an arc, and one that follows the slope' }
  - { youtubeId: hxqA9uwnsyo, caption: 'Climbing three walls. The second is the same wall as the first with faster settings' }
  - { youtubeId: iUFh2Mrq9Tc, caption: 'Dodge, attack and move to target at 0, 100 and 200 ms. The coloured outlines are server corrections' }
source: video-only
glance:
  - { label: Engine, value: UE 5.7 }
  - { label: Language, value: C++ }
  - { label: Networking, value: 'Client-predicted, server-run' }
  - { label: Modes, value: '8 custom, plus dash and sprint' }
  - { label: Works with, value: 'GAS, Lyra' }
  - { label: Recorded at, value: '100–110 ms ping' }
related: [cmc-movement-prediction]
featured: true
order: 1
draft: false
---

## What it does

Vault, climb, wall run, slide, glide, swing, grapple and hook, with dash, air dash and sprint on top. The moves chain, so one run can go from a vault to a wall run, climb, slide, grapple, swing, air dash and glide.

Three quiet assists make the moves forgiving:

- **Coyote time:** a jump still works for a moment after walking off a ledge.
- **Ledge magnetism:** a jump that would just miss a ledge gets a small nudge towards it.
- **Auto alignment:** the character turns to face or follow the wall when a wall move starts.

## How it's built

1. Each mode owns its own movement, and modes never call into each other. One function handles every enter and exit, and one priority list decides which mode wins when several could start on the same frame.
2. Everything the simulation reads travels with the move. Requests, timings and targets are part of the saved move, so the server and any replay after a correction work from the same values.
3. Time windows are worked out inside the move. Coyote time has no timer: it compares saved times, so a replay reaches the same answer as the first run.
4. The hook sends its point once. The client fires the shot and sends the hit point with that move, the server checks it, then both sides run the same pull.
5. Wall checks run only when they can matter. Looking for a wall to climb, run on or vault costs traces for every player, on the client and the server, so they're skipped while the character has only just left the ground.

> **Rule of thumb:** if two moves differ in any saved value, they must not be merged into one packet. Forgetting that is why a move can feel perfect at low ping and break at high ping.

## What a designer controls

The feel of a surface lives in an asset on the wall or floor, not in code.

| Surface | What the asset changes |
|---|---|
| Climb wall | Climb speed, the steepest angle allowed, and whether the top ends in a vault |
| Wall run | Speed, gravity, how fast the run slows down, its arc, and whether it follows the wall's slope |
| Slide | Whether it starts by itself, how hard it pushes, and whether the player can brake or jump |

Two of the wall run surfaces from the clip below. A value of -1 keeps the character's own setting, so an asset only holds what makes that wall different.

**Faster, with an arc:** only the speed and the arc change.

![Wall run settings with speed 950 and arc 0.5, everything else left at the default](/media/traversal/wall-run-arc.webp)

**Follows the slope:** one checkbox, with a limit on how steep the run can get.

![Wall run settings with Follow Wall Slope ticked and a maximum slope angle of 45 degrees](/media/traversal/wall-run-slope.webp)

A surface tool builds the walls from simple pieces or along a curve, then checks them. It reports gaps, steps between faces, and anything standing in front of the wall that would stop the climb, and marks each problem in the level.
