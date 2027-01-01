---
title: Melee combat
summary: Combos for nine weapons and bare hands, with weighted target selection, lunges that close the gap, and a block that answers each attack by its weight. Swings and lunges are predicted on the client.
tags: [gas, networking, animation]
video:
  youtubeId: aV7SJZrJn1k                  # Full fight
  thumbnail: /media/melee-combat/cover.jpg
preview: /media/melee-combat/loop.mp4    # plays on card hover
clips:
  - { youtubeId: rl2CoD1ygAo, caption: 'Combos on different weapons. Each step picks one of several swings, so the same combo rarely looks the same twice' }
  - { youtubeId: 8DgUFe34sis, caption: 'Attacking and blocking against one knight. The guard covers the front half of the character' }
  - { youtubeId: kN6D4PaLMyM, caption: 'Target selection with the debug view on. Yellow is the target the player has, magenta is the server catching up after a switch' }
source: video-only
glance:
  - { label: Engine, value: UE 5.7 }
  - { label: Language, value: 'C++ and Blueprint' }
  - { label: Networking, value: 'Client-predicted, server-checked' }
  - { label: Weapons, value: '9, plus unarmed' }
  - { label: Swings, value: '176 attack montages' }
  - { label: Works with, value: 'GAS, Lyra' }
  - { label: Recorded at, value: '100–110 ms ping' }
related: [client-authored-root-motion, root-motion-windows, predicted-combos, ability-input-queue, stepping-feet, fewer-lyra-animations]
featured: true
order: 3
draft: false
---

## What it does

Every weapon has its own combo of three to five steps, and all of them run on the same system. The player can switch weapon, change target or raise a guard, and the fight keeps flowing.

Three things keep it responsive:

- **Early presses count:** a press made at any point in a swing is kept until that swing can chain.
- **Swings can play out:** without a second press the attack finishes its full follow-through, and moving or attacking leaves it early.
- **Attacks reach:** a short lunge closes the gap to the target and stops at a distance set for each weapon.

## How it's built

1. Each combo step holds a list of swings and plays a random one, never the same one twice in a row. Damage and effects belong to the step, so animators can add swings without touching balance.
2. The random pick costs no bandwidth. Client and server work it out from the same prediction key and step number, so both play the same animation.
3. A new combo step travels inside the player's movement. The server starts it at the same point in the move timeline as the client did, with a reliable message as a backup.
4. The client decides the lunge and the server checks it. The client sends its target, start, end and timing. The server limits what is out of range and refuses a target that isn't believable.
5. The block is decided on the server at the moment of the hit, from the attack's type and the direction it came from.

> **Rule of thumb:** when an attack moves the character, both machines need the same start, end and start time. If the server works out its own version, the player gets pulled back on almost every lunge.

## Picking a target

The player's machine picks the target and the server checks it, so a switch never waits for the ping. Selection runs in stages, and the first stage that finds someone wins.

| Stage | When it decides |
|---|---|
| Intent | The player is pushing the stick towards someone |
| Keep | No new input, so the current target stays while it's in reach and visible |
| Facing | No current target, so look in front of the character |
| Nearest | Nobody in front, so take whoever is close |

Inside a stage, each candidate gets a score from a list of weighted terms: angle, distance, height difference, who was hit last, and who is attacking the player. Low health, gameplay tags and being on screen are available too. A new term is one small class, and designers add it to a stage from the asset.

## Blocking by weight

Enemies flash just before they strike, with a different flash for each weight. The weight decides what a raised guard is worth.

| Attack | Damage that gets through | Knockback | Guard |
|---|---|---|---|
| Light | None | No | Holds |
| Medium | 20% | Yes | Holds |
| Heavy | 80% | Yes | Breaks |

These rows are project settings, so a new attack type is one tag and one row. An attack with no type ignores the guard completely.

## What an animator controls

The timing of an attack lives on its montage. This is one swing from the spear combo:

![A spear attack montage with tracks for the combo window, root motion, three hits, the lunge window, weapon trails and swing sounds, and two curves that turn off leg and left hand IK](/media/melee-combat/combo-montage.webp)

- **Hit** marks when the weapon connects. This swing hits three times and splits its damage 25%, 25% and 50%.
- **AutoTargeting** is the lunge window, with a distance limit for each attack.
- **QueueWindow** is when the next ability can be queued.
- **Curves** turn foot and hand IK off while the animation needs full control of the limbs.
