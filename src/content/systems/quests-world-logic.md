---
title: Quests and world logic
summary: Quests with choices, retries and events, and puzzles wired together in the level. Designers build both in the editor, and a debug view shows the connections while you play.
tags: [tools, networking]
video:
  youtubeId: cFZ98x4yp08                  # Take back the core
  thumbnail: /media/quests-world-logic/cover.jpg
preview: /media/quests-world-logic/loop.mp4    # plays on card hover
clips:
  - { youtubeId: HTOcnjvzh14, caption: 'The sealed vault: three puzzle wings, solved in any order. Each one breaks a seal on the door' }
  - { youtubeId: MHacTM3Euvo, caption: 'The same puzzles with the debug view on. Lines show what drives what, and light up as signals pass' }
source: video-only
glance:
  - { label: Engine, value: UE 5.7 }
  - { label: Language, value: C++ }
  - { label: Authoring, value: 'Data assets and level wiring' }
  - { label: Networking, value: 'Runs on the server' }
  - { label: Works with, value: 'GAS, Lyra' }
  - { label: Recorded at, value: 'About 100 ms ping' }
related: []
featured: false
order: 7
draft: false
---

## What it does

The quest in the main video is one asset. There are two ways into the outpost, taking the core shuts the gate and starts an alarm, the captain calls for help when he's losing, and the world changes once the core is back. If the player dies, the quest goes back to the last checkpoint and not to the start.

## How a quest is built

A quest is a list of objectives, and an objective is a list of tasks. Four ready-made rules say how the tasks combine:

| Rule | When the objective is done |
|---|---|
| Sequence | Every task, one after another |
| All | Every task, in any order |
| Any | The first one that finishes. The others are dropped |
| N of M | A chosen number of them |

"Any" is how the outpost has two ways in. One task is to beat the guards, the other is to reach the top of the wall, and the first one that finishes moves the quest on.

![The quest asset: getting into the outpost uses Any, and taking the core is a restart point](/media/quests-world-logic/quest-asset-1.webp)
![The rest of the quest asset: beating the captain has three tasks, and the last objective is to return the core](/media/quests-world-logic/quest-asset-2.webp)

## When this happens, do that

Everything else a quest does is a reaction: when something happens, run these actions. A reaction can sit on the whole quest, an objective or a single task.

| In the video | When | Do |
|---|---|---|
| The alarm | The fight objective starts | Shut the gate, turn on the lights, send in the captain |
| The captain calls for help | His health drops below 30% | Start the two extra guards and show a message |
| The retry | The player dies during the fight | Fail the objective and go back to the checkpoint |

Any task can be the "when" of a reaction. A new task type is therefore also a new trigger, without extra work.

An action can also be set to undo itself when its objective ends, however it ends. A gate that shuts for a fight then opens again even if the quest is abandoned halfway. Without that, every quest would need its own list of things to clean up.

## The world remembers

Quests, puzzles and doors don't know about each other. They share facts, which are named values kept on the server, such as "the relay has power".

- The quest sets the fact when the core is returned.
- The storeroom door is listening for it, and opens.
- A player who joins later gets the same facts, and finds the door already open.

So a puzzle can unlock a quest, or a quest can power a puzzle, without either one being changed.

> **Rule of thumb:** save what is true, not what happened. "The door is open" still makes sense to someone who joined a minute ago. "Play the opening animation" doesn't.

## How a puzzle is wired

A puzzle is built from four kinds of pieces, connected in the level. Any actor can take one of these roles.

| Piece | Role | In the vault |
|---|---|---|
| Activator | Sends a signal | Plates, dials, buttons |
| Gate | Combines signals: all, any, none, exactly one, at least a number, or matching values | The two plates, the four dials, the three seals |
| Sequencer | Waits for signals in the right order, and decides what a mistake does | Repeating the lamps |
| Responder | Reacts | Platforms, lights, the door, the bridge |

The editor draws the links of whatever is selected:

![The first plate selected in the editor, with lines to the two platforms it moves](/media/quests-world-logic/wiring-editor-1.webp)
![The lamp puzzle selected in the editor, with lines from each button to its lamp and to the sequencer, and from there to a seal](/media/quests-world-logic/wiring-editor-2.webp)

## Seeing it work

A puzzle that doesn't open is hard to debug by looking at it. The debug view draws the same links while the game runs, with the state written next to each piece:

![The dial puzzle in the debug view. Labels show each dial's current and expected angle, and the door's gate has one of three inputs](/media/quests-world-logic/wiring-play.webp)

Here each dial shows its angle next to the one it needs, and the gate above the door says one input out of three. It works on a client as well as on the server, so it also shows when the two disagree. A second command lists every piece and reports wiring mistakes, such as a gate that waits for more signals than it has.
