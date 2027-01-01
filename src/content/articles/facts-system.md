---
title: 'Facts: let doors, quests and puzzles ignore each other'
description: A small replicated list of named facts, so that the thing that changes the world never has to know who cares about it.
kind: deep-dive
tags: [networking, tools]
date: 2027-01-01
order: 16
system: quests-world-logic
draft: false
---

## The problem

A lever opens a gate. Simple: the lever has a reference to the gate.

Then the quest should notice that the gate is open. And a guard should say something different. And when a player joins late, the gate must already be open. And after loading a save, too.

Soon the lever knows about the gate, the quest, the guard and the save system. Move the gate to another level, and the reference is gone.

## Say what's true, not who should react

Put one thing in the middle: a list of **facts**. A fact is a name and a number.

```mermaid
flowchart LR
    L[Lever] -->|"Gate.Open = 1"| F[(Facts)]
    F --> G[Gate opens]
    F --> Q[Quest step done]
    F --> N[Guard changes his line]
    F --> S[Save file]
```

The lever says "the gate is open", and its job is over. Anyone who cares is listening. You can add a fifth listener without touching the lever, and test the quest without building a lever at all.

The name is a gameplay tag, so designers pick it from a list and can't misspell it. The number is usually 0 or 1, but it can count: `Village.CampsCleared = 3`.

**A fact that isn't set is 0.** So "false", "not yet" and "never heard of it" are the same thing. That removes a lot of special cases, and the list only stores what has happened.

## What belongs in it

| Good facts | Bad facts |
|---|---|
| The gate is open | The gate's position |
| The boss is defeated | The boss's health |
| Three camps are cleared | Every chest that was ever opened |
| The player has learned to glide | How long they've been gliding |

It's for **named things that rarely change and that other systems depend on**. If it changes every second, or if there are hundreds of the same kind, keep it on the actor.

## Two lists

Some facts are about the world, and some are about one player. Keep them apart:

- **World facts** live on the game state and go to everyone.
- **Player facts** live on the player state and go only to that player.

The name says where a fact belongs: `Fact.World.Gate.Open` or `Fact.Player.Learned.Glide`. One function reads the start of the name and picks the right list. Nobody has to think about it, and nobody can put it in the wrong place.

Only the server writes. Clients read and react.

## Listening without the classic mistake

The usual pattern is to read the value, and then listen for changes. It's easy to forget the first half, and then the gate is closed for the player who joined late.

So make it one call. Subscribing **always** gives you the current value at once, even if it's 0:

```cpp
Facts->Subscribe(TAG_Fact_World_Gate_Open, [this](const FFactChange& Change)
{
    const bool bOpen = Change.NewValue != 0;

    if (Change.bInstant)
    {
        SetOpenNow(bOpen);      // Already true when we looked.
    }
    else
    {
        PlayOpenAnimation(bOpen); // It just happened.
    }
});
```

Don't skip `bInstant`. A player who joins late shouldn't see twelve gates swing open at once, with sound. The same flag is set after loading a save.

## Sending it

The list is a fast array, Unreal's tool for replicating a list where only a few items change. Each change sends one item, not the whole list.

```cpp
USTRUCT()
struct FFact : public FFastArraySerializerItem
{
    GENERATED_BODY()

    UPROPERTY() FGameplayTag Name;
    UPROPERTY() int32 Value = 0;

    /** Not sent. The client needs it to tell listeners what the old value was. */
    int32 LastValue = 0;
};
```

Every change, on any machine, goes through the same function. On the server it runs when a fact is written. On a client, it runs when the item arrives. Listeners can't tell the difference, so there's no separate "on replicated" code to forget.

## Conditions for designers

Most designers don't want to listen for a fact. They want to say "this door opens when two camps are cleared". That's a small struct with a name, a comparison and a number:

> `Fact.World.Village.CampsCleared` · at least · `2`

Put that on a component that turns things on and off, and most world logic needs no Blueprint at all. Quests, puzzles and dialogue all use the same struct.

## Saving

Because it's a list of names and numbers, saving is writing the list, and loading is reading it back. Everything that listens then puts itself in the right state, with `bInstant` set. You don't need save code in each gate.

Keep the names stable, though. Renaming a fact after release means old saves don't know about it, so add a redirect.

## What it costs

Facts hide the connection between things. When the gate opens by surprise, you can't follow a reference to find out why. So build two tools with it:

- A console command that **lists all facts** and their values.
- A log line for each change: the name, the old value, the new value and **who wrote it**.

And when a lever and a gate stand next to each other, and nobody else will ever care, a direct reference is still the better answer.

*The code is simplified to show the idea. Written for UE 5.7.*
