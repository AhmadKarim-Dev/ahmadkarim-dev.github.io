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
related: [cmc-movement-prediction, debugging-netcode, rope-swing-animation]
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
2. The hook sends its point once. The client fires the shot and sends the hit point with that move, the server checks it, then both sides run the same pull.
3. Wall checks run only when they can matter. Looking for a wall to climb, run on or vault costs traces for every player, on the client and the server, so they're skipped while the character has only just left the ground.

## How each mode moves

Each mode works out its own speed or position, then uses the engine's collision sweep to move the capsule. Long frames are split into smaller steps, so the result stays stable when the frame rate drops.

| Mode | What drives it |
|---|---|
| Slide | Gravity along the slope adds speed. Friction and drag take it away, and input only turns or brakes |
| Wall run | Speed moves steadily to the wall's target. Height comes from the run time: rise, hold, then fall |
| Swing | A pendulum. Pushing with the motion pumps it, and the push fades as it nears the maximum angle |
| Hook | The pull chases a target speed that grows with distance. The rope can only get shorter |
| Grapple | Moves along a curve at a steady speed, and tracks a moving target |
| Glide | Almost no gravity for a set time, then gravity builds up along a curve |

Two of them in one line each:

- **Slide:** `speed change = slope gravity − friction × floor flatness − drag × speed`
- **Swing:** `angular acceleration = −(gravity ÷ rope length) × sin(angle) + pump`

The swing stores an angle, not a position. The position is worked out from the angle and the rope length, so the rope never stretches.

## What the saved move carries

The client moves right away and keeps a record of each move. The server runs the same move, and if the two disagree, the client goes back and replays its moves from the corrected point. That only works when everything the move depends on is in the record.

| Saved with the move | What it fixes |
|---|---|
| Requests to start or stop a mode | The server starts the mode on the same move as the client |
| Wall run time | The server starts the run slightly later. On its own clock it also ended later, and the player jittered up and down |
| Swing angle, speed and rope length | A replay carries on from the same point in the swing |
| Dash and glide time | Both end on the same move on the client and the server |
| Speed and gravity easing | A correction halfway through doesn't restart the ease |

It also keeps the cost low. The engine merges similar moves to save bandwidth, and most of these values take one bit while they're not in use.

> **Rule of thumb:** if two moves differ in any saved value, they must not be merged into one packet. Forgetting that is why a move can feel perfect at low ping and break at high ping.

## What a designer controls

More than 200 settings on the movement component, grouped by mode. These are the ones that change the feel most:

| Mode | Settings |
|---|---|
| Vault | Ledge height range, reach, duration, arc height, and curves for the push over the ledge |
| Climb | Speed, sprint multiplier, how fast it snaps and turns to the wall, climb jump force |
| Wall run | Speed, gravity, hold time, time limit, corner angles, wall jump angle and force |
| Slide | Entry boost, slope gravity, friction, drag, turn rate, braking |
| Glide | Float time, gravity curve, top speed, air control |
| Swing | Pump, brake, maximum angle, slowdown without input, release boost |
| Grapple | Pull speed, arc height and side shift, push on arrival |
| Hook | Shot distance and speed, pull strength, steering, how much speed is kept at the end |
| Dash | Strength, speed curve, duration, turn rate, cooldown, and separate values for the air dash |

Every mode also has the same extra block: acceleration, braking, gravity, which way the character faces, and how speed and gravity ease in and out. A value of -1 keeps the mode's own setting.

**Slide:** slope gravity, friction and drag are the same three values as in the formula above.

![Slide settings: entry speed and boost, maximum speed, slope gravity, friction, drag, turn rate and braking](/media/traversal/slide-settings-1.webp)
![The rest of the slide settings: the shared movement block and the slide jump](/media/traversal/slide-settings-2.webp)

**Hook:** the longest list, because a pull has a start, a middle and an end to tune. The optional curves and the rotation rate are left out here.

![Hook settings for the pull, with the shared movement block open](/media/traversal/hook-settings-1.webp)
![Hook settings for the shot, steering, rope and exit](/media/traversal/hook-settings-2.webp)

### Surfaces

The same mode can feel different on every wall or floor, because the surface has its own asset.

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
