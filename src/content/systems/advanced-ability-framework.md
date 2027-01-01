---
title: Advanced ability framework
summary: Eleven predicted abilities built with the Gameplay Ability System and AGAS, my own plugin that adds the targeting, projectiles, areas and effects most abilities need, so a new one is mostly a matter of putting parts together.
tags: [gas, networking, tools]
video:
  youtubeId: H3XQnGAhdko                  # All 11 abilities
  thumbnail: /media/ability-framework/cover.jpg
preview: /media/ability-framework/loop.mp4    # plays on card hover
clips:
  - { youtubeId: bLGuuc0QAGM, caption: 'Gravity Well pulls a group together, then Chain Strike jumps from one enemy to the next. All the cuts land together at the end' }
  - { youtubeId: k4e8eJb-Uj0, caption: 'A timed counter against an attacking knight, then a rewind back along the player''s own path' }
source: video-only
glance:
  - { label: Engine, value: UE 5.7 }
  - { label: Language, value: 'C++ plugin, abilities in Blueprint' }
  - { label: Networking, value: 'Client-predicted, server-checked' }
  - { label: Abilities shown, value: '11' }
  - { label: Plugin, value: 'AGAS, made by me' }
  - { label: Works with, value: 'GAS, Lyra' }
  - { label: Recorded at, value: '100–120 ms ping' }
related: [gas-aggregator-custom-calculations, gas-prediction, predicted-projectiles, damage-without-asc]
featured: true
order: 2
draft: false
---

## What it does

Every ability in the video starts on the player's machine the moment the key is pressed, with around 100 ms of ping. The server runs the same ability, checks what the client sent, and decides the damage.

| Ability | What it does |
|---|---|
| Hunting Flames | Hold to mark up to five enemies, release to send a curving flame at each one |
| Soul Beam | Hold to fire a beam and sweep it across enemies |
| Gravity Well | Drags enemies in and burns them, then bursts and throws them |
| Chain Strike | Flash between up to five enemies and cut each one. All the cuts land together at the end |
| Meteor Leap | Leap to the spot you aim at and throw everything around it |
| Chain Hook | Light enemies are pulled to you, heavy ones pull you to them |
| Perfect Counter | A short stance. If an attack is about to land, you appear behind the attacker, who is left stunned |
| Rewind | Go back along your own path to where you were three seconds ago, with the health you had there |
| Overdrive | Weapon hits fill a gauge. Release it for faster attacks that send out waves |
| Elemental Infusion | Coats the weapon in fire or poison. Fire is hard and short, poison lasts longer |
| Raise Knight | A fallen knight gets up and fights for you for 20 seconds |

## What AGAS adds to GAS

GAS gives you the rules: abilities, effects, attributes, tags and prediction. It leaves a lot of everyday work to each project, such as how to aim, what counts as a target and how to fire a projectile that feels right under ping. AGAS is the plugin I wrote to cover that part once.

| Area | With GAS alone | With AGAS |
|---|---|---|
| Targeting | A few basic targeting actors. Anything else you write yourself | One asset with a shape, a place to put it, a filter and a sort order |
| Who gets hit | Team, sight and alive checks are repeated in every ability | One filter, used the same way by targeting, projectiles and areas |
| Projectiles | Not included | Predicted on the client, with homing, curves, arcs, bounces, lock-on and explosions |
| Areas | Not included | A volume that applies effects on enter, every few seconds and on exit, and cleans up after itself |
| Visual effects | Burst and looping cues | The same, plus a set of effects per surface, rules for who sees them, and a way to plug in other audio or effects tools with one small class |
| Waiting for things | A basic set of tasks | More than 20 extra tasks, for projectiles, montage events, cooldowns, attributes and input |
| Custom maths | A Blueprint calculation reads the final value of an attribute | It can also read the base value or only the bonus, along with the level, stacks and who is involved |
| AI | Not included | Bots can pick an ability and aim it with the same targeting assets |

## How it makes abilities faster to build

Seven of the eleven abilities here use a targeting asset instead of their own targeting code. The shape the player sees while aiming is the same shape that picks the targets, so the preview can't disagree with the hit.

Gravity Well is a good example. Most of it is plugin parts with values filled in:

1. A ground targeting asset based on the plugin's cylinder, which shows the circle and picks the spot.
2. Two of the plugin's areas, one that pulls and burns and one for the burst.
3. The effects those areas apply.
4. A Blueprint graph with 16 nodes: aim while the key is held, play the cast, place the well on release, end.

The server's check on the spot, the clean-up when an enemy leaves the area and the free cancel all come with the parts. The graph only says what makes this ability different.

## One ability up close

Chain Strike is the hardest one to predict, because it teleports the player five times in a row. Three comment boxes hold the whole ability:

![The Chain Strike Blueprint graph in three blocks: pick the targets, hop to each one and cut, then land all the damage at the end](/media/ability-framework/chain-strike-graph.webp)

- **Pick:** the nearest five enemies are chosen and held in place for a moment, so nobody walks away in the middle of the chain. With no enemy in reach, the ability costs nothing.
- **Hop:** the client sends the spot it's moving to and moves in the same frame. The server checks the spot and follows. The cut uses the swings of whatever weapon is equipped.
- **End:** all the damage lands together. If the chain is interrupted, the cuts already made still count.

> **Rule of thumb:** only one machine should decide when the next step starts. If the client and the server both wait on their own timers, they drift apart a little on every hop.
