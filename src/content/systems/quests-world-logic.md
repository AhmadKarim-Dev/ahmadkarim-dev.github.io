---
title: Quests
summary: Quests with more than one way through, checkpoints, and events that change the world while they run. Designers build the whole quest in one asset, without code.
tags: [tools, networking]
video:
  youtubeId: cFZ98x4yp08                  # Take back the core
  thumbnail: /media/quests-world-logic/cover.jpg
preview: /media/quests-world-logic/loop.mp4    # plays on card hover
source: video-only
glance:
  - { label: Engine, value: UE 5.7 }
  - { label: Language, value: C++ }
  - { label: Authoring, value: 'One data asset per quest' }
  - { label: Networking, value: 'Runs on the server' }
  - { label: Works with, value: 'GAS, Lyra' }
  - { label: Recorded at, value: 'About 100 ms ping' }
related: [facts-system]
featured: false
order: 7
draft: false
---

## What it does

The quest in the video is one asset. There are two ways into the outpost, taking the core shuts the gate and starts an alarm, the captain calls for help when he's losing, and the world changes once the core is back. If the player dies, the quest goes back to the last checkpoint and not to the start.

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
