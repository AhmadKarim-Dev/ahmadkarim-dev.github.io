---
title: Puzzles
summary: Puzzles built from four kinds of pieces and wired together in the level. A debug view draws the connections and their state while you play.
tags: [tools, networking]
video:
  youtubeId: HTOcnjvzh14                  # The sealed vault
  thumbnail: /media/puzzles/cover.jpg
preview: /media/puzzles/loop.mp4    # plays on card hover
clips:
  - { youtubeId: MHacTM3Euvo, caption: 'The same puzzles with the debug view on. Lines show what drives what, and light up as signals pass' }
source: video-only
glance:
  - { label: Engine, value: UE 5.7 }
  - { label: Language, value: C++ }
  - { label: Authoring, value: 'Wired in the level' }
  - { label: Networking, value: 'Runs on the server' }
  - { label: Works with, value: 'Quests, doors, lights, loot' }
  - { label: Recorded at, value: 'About 100 ms ping' }
related: [facts-system]
featured: false
order: 8
draft: false
---

## What it does

The video is one full puzzle. A vault door has three seals, and each wing of the room breaks one of them, in any order.

| Wing | The puzzle | What it needs |
|---|---|---|
| Weight | One plate moves two platforms for a few seconds, just long enough to reach the second plate | Timers, and two signals at once |
| Rings | Four dials, where turning one also turns the next. The answer is at the top of a tower | Values that affect each other and have to match |
| Echo | Lamps play a pattern and the player repeats it. A mistake resets it | Order, and a reaction to mistakes |

With all three seals lit, the door opens, a bridge builds itself and the chest is in reach. No script knows about the whole vault. Each piece only knows what it's connected to.

## How a puzzle is wired

There are four kinds of pieces. Any actor can take one of these roles, so a door or a lamp made for something else can join a puzzle.

| Piece | Role | In the vault |
|---|---|---|
| Activator | Sends a signal | Plates, dials, buttons |
| Gate | Combines signals: all, any, none, exactly one, at least a number, or matching values | The two plates, the four dials, the three seals |
| Sequencer | Waits for signals in the right order, and decides what a mistake does | Repeating the lamps |
| Responder | Reacts | Platforms, lights, the door, the bridge |

The editor draws the links of whatever is selected:

![The first plate selected in the editor, with lines to the two platforms it moves](/media/puzzles/wiring-editor-1.webp)
![The lamp puzzle selected in the editor, with lines from each button to its lamp and to the sequencer, and from there to a seal](/media/puzzles/wiring-editor-2.webp)

## Seeing it work

A puzzle that doesn't open is hard to debug by looking at it. The debug view draws the same links while the game runs, with the state written next to each piece:

![The dial puzzle in the debug view. Labels show each dial's current and expected angle, and the door's gate has one of three inputs](/media/puzzles/wiring-play.webp)

Here each dial shows its angle next to the one it needs, and the gate above the door says one input out of three. It works on a client as well as on the server, so it also shows when the two disagree. A second command lists every piece and reports wiring mistakes, such as a gate that waits for more signals than it has.

## Joining late and starting over

The server owns the state of every piece, and each machine shows it. That covers two cases that often break puzzles:

- **Someone joins halfway.** Their machine gets the current state and snaps to it, so the door is simply open. Only a change that happens while they're there plays its animation and sound.
- **The puzzle resets.** One call on the server clears every piece at once, and the pieces snap back without playing their animations again.

A puzzle can also set a fact that the rest of the game listens to, such as "the vault is open". That's how one can finish a [quest objective](/systems/quests-world-logic/) without the two being wired together.
