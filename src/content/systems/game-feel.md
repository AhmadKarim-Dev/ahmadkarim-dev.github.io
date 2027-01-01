---
title: Game feel
summary: What makes a hit land. Damage numbers, camera shake, a hit reaction, a glow and a short pause, each one a separate layer that designers can add, remove and tune.
tags: [animation, networking, tools]
video:
  youtubeId: EJBVG-h8krw                  # Feedback layers
  thumbnail: /media/game-feel/cover.jpg
preview: /media/game-feel/loop.mp4    # plays on card hover
clips:
  - { youtubeId: JhE6qgTY0Nc, caption: 'Time slows down when the last enemy of a fight falls' }
  - { youtubeId: sc4dSNOeBm4, caption: 'The world reacts too. Grass moves with the wind and the player, and floors and water react to footsteps' }
source: video-only
glance:
  - { label: Engine, value: UE 5.7 }
  - { label: Language, value: C++ }
  - { label: Networking, value: 'Shown at once for the attacker' }
  - { label: Used by, value: 'Player and enemy hits' }
  - { label: Recorded at, value: 'About 100 ms ping' }
related: [slow-motion-multiplayer, one-writer-per-state]
featured: false
order: 5
draft: false
---

## What it does

The same hit can feel weak or heavy without changing its damage. The video starts with almost nothing and adds one layer at a time, so you can see what each one brings.

| Layer | What it adds |
|---|---|
| Damage number | Each digit stamps in on its own, grows past its size and settles. Critical hits look different |
| Camera shake | Strength and direction. Your own hits can shake only your camera, while an enemy's slam can shake everyone nearby, less with distance |
| Hit reaction | The body shakes and gets pushed along the direction of the hit |
| Glow | A short flash over the character, so you can tell at a glance who was hit |
| Hit pause | The swing almost stops for a moment when it connects. Each combo step has its own time |

## How it's built

1. A hit reaction is a list of layers in an asset, not code. A light hit, a medium hit and a heavy hit are three assets, and a new kind of effect is one small class.
2. Every layer has the same timing: wait, fade in, hold, fade out. Learn it once and you can read any reaction in the project.
3. Layers never touch the character directly. They add up their part, and one system writes the result once per frame.

The third point matters most when hits overlap. If every effect changed the character by itself, a second hit would save the glowing material as the "normal" one and the enemy would stay red. Here the original look is saved once and always put back.

## Feedback without waiting for the server

Waiting for the server would put every hit 100 ms behind the swing. So the attacker sees everything at once, and the rest is set up so the server can disagree without breaking anything.

- **Effects play from the attacker.** An effect that belongs to the enemy can't be predicted by the player who hit it, so it would show up a full round trip late.
- **The hit pause runs on both sides.** The client and the server each pause the same swing for the same time, so the combo and the movement stay lined up afterwards.
- **Only the cause is sent.** Each machine gets the kind of hit and works out the look for itself, so the visuals themselves are never sent.

> **Rule of thumb:** feedback may be predicted, damage may not. A flash that turns out wrong is gone in a moment. A health bar that jumps back is something the player remembers.

## Keeping it readable

- **Real time, not game time:** effects are timed in real seconds, so a slow motion moment doesn't stretch every flash on the screen.
- **Limits:** slow motion has a cooldown and a maximum length, so a big group of enemies can't keep the game slow.
- **Different weights:** not every hit should be huge. If the light hits are loud, the heavy ones have nowhere to go.
