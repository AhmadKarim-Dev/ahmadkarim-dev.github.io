---
title: Enemy AI and boss
summary: Enemies that take turns, close gaps and punish long combos, and a three-phase boss built from the same parts. Every attack, condition and phase is data that designers can change.
tags: [ai, gas]
video:
  youtubeId: TtgO8aLAp1M                  # Boss fight
  thumbnail: /media/enemy-ai/cover.jpg
preview: /media/enemy-ai/loop.mp4    # plays on card hover
clips:
  - { youtubeId: Ht8ZHGbm82g, caption: 'Six enemies at once. Only a few attack at a time, and the rest hold position around the player' }
  - { youtubeId: XVO_VPH9YCM, caption: 'Long combos get countered, and enemies with a gap closer use it when the player backs off' }
  - { youtubeId: b8yiU_bqG6c, caption: 'The arena locks, sends three waves, and opens again when the last enemy falls' }
source: video-only
glance:
  - { label: Engine, value: UE 5.7 }
  - { label: Language, value: 'C++ and Blueprint' }
  - { label: Decisions, value: 'State Tree, on the server' }
  - { label: Attacks, value: 'GAS abilities' }
  - { label: Enemies, value: '8 knight types and a boss' }
  - { label: Recorded at, value: 'About 100 ms ping' }
related: []
featured: true
order: 4
draft: false
---

## What it does

Fighting a group should be hard because of the choices it forces, not because six swords land at once. These enemies share their attack turns, spread out while they wait, and react to what the player does.

The boss uses the same system with different data. He has five attacks, a counter and three phases, and he leaps in when the player keeps away.

## How an enemy thinks

Every enemy runs one State Tree on the server. A State Tree is a list of states with clear rules for moving between them, so it's easy to see what an enemy is doing and why.

| State | What happens there |
|---|---|
| Patrol | Follows its route until it notices a player |
| Waiting | Moves around the player at its own distance: circling, stepping back, closing in or standing still |
| Chasing | It has an attack and permission to use it, so it runs to a free spot in range |
| Attacking | Runs the attack, then rests so somebody else gets a turn |
| Counter | Interrupts the normal flow when the player gives it a reason |

The tree only decides what to do next. Each state asks a component for the details, such as which attack or which spot. That keeps the tree short, and a new enemy doesn't need a new tree.

States that run an attack don't check every frame whether it's over. The attack tells the tree when it ends, so there's no delay and nothing to poll.

## Taking turns

Each player character has a director that keeps track of the enemies targeting it. It controls two things:

- **Who attacks:** an enemy needs permission before it can commit to an attack. There are only a few to hand out, and each one comes back when the attack ends. More aggressive enemies are more likely to get the next one.
- **Where they stand:** each enemy claims a place around the player, and two enemies can't claim the same one. Melee enemies stay close and ranged ones stay further out.

An attacker that can't reach the player doesn't block the others. After a while it gives its turn back, and the director can let an extra enemy in so the fight never stalls.

> **Rule of thumb:** limit who may attack, not who may move. A group that keeps moving while it waits still feels dangerous. A group that stands still looks broken.

## Choosing an attack

Each enemy has a list of attacks with a weight and some conditions. The attacks that fit the moment go into a weighted random pick.

- **Distance:** a gap closer is only picked when the player is far enough away.
- **Angle:** an attack can need the player in front, or behind.
- **Sight and tags:** an attack can need a clear line to the player, or a state on either side.

Counters work the other way round. The enemy watches for a trigger, such as taking several hits in a few seconds or the player using a certain kind of ability, and answers with its own attack. The boss counters after six hits in four seconds, so mashing stops working.

## The boss

A phase is a health threshold, the effects that start with it, and a new weight for every attack. A weight of zero locks the attack.

| Phase | Starts at | What changes |
|---|---|---|
| 1 | Full health | A combo, a heavy swing and a leap |
| 2 | 60% health | Adds a shockwave to the pool |
| 3 | 25% health | A longer, enraged combo replaces the first one. Heavy swings get rarer, leaps and shockwaves more common |

The fight changes without any code that says "if phase 3". Adding a fourth phase is one more entry in the list.
