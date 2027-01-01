---
title: What GAS can predict, and what it can't
description: Prediction keys, prediction windows and the limits behind them. With a real bug where an ability kept reading the previous attack's data.
kind: research
tags: [gas, networking]
date: 2027-01-01
order: 14
series: GAS in practice
seriesOrder: 6
system: advanced-ability-framework
draft: false
---

## Two different things

People often say "it's replicated" and "it's predicted" as if they were the same.

- **Replication** sends the truth from the server to everyone. It's always late.
- **Prediction** lets one client act before the truth arrives, and fixes it later if the guess was wrong.

Prediction has a price. Every predicted thing needs an answer to two questions: how do I undo it, and how do I avoid seeing it twice when the server's copy arrives?

GAS answers both with one idea: the prediction key.

## The prediction key

When a client activates an ability, it makes up a number and sends it along. Everything that happens during that activation is marked with the number, on both machines.

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Server
    C->>C: Key 7: montage, effect, cue
    C->>S: Activate, key 7
    alt Accepted
        S->>S: Same effects, also marked 7
        S-->>C: Effects marked 7
        C->>C: Those are mine, don't play them again
    else Refused
        S-->>C: Key 7 refused
        C->>C: Remove everything marked 7
    end
```

Other players never see the key. It's only sent back to the client that created it.

## What you get for free

| Predicted | Not predicted |
|---|---|
| Ability activation | Removing an effect |
| Attribute changes from effect **modifiers** | Changes from an **execution** |
| Tags granted by effects | Periodic effects, such as poison ticks |
| Gameplay cues | Damage that goes through a meta attribute |
| Montages | |

That table explains a lot of design. Costs and cooldowns are modifiers and tags, so they feel instant. Damage is usually an execution, so the health bar moves when the server says so. In most games that's what you want. A health bar that drops and jumps back up is worse than one that's 100 ms late.

So predict the **feeling** of a hit, and wait for the result. The sound, the flash and the pause can play right away. The number comes from the server.

## The key runs out

This surprises everyone once. The key is valid only while `ActivateAbility` is running, in that one call. After a delay, a montage event or an input wait, it's over.

Apply an effect after a delay on a client, and nothing happens. There's no valid key, so GAS skips it.

To predict again later, open a new window and tell the server about it in the same step:

```cpp
void UMyTask::OnButtonReleased()
{
    // Makes a new key on the client.
    FScopedPredictionWindow Window(AbilitySystem, IsPredictingClient());

    if (IsPredictingClient())
    {
        AbilitySystem->ServerSetReplicatedEvent(EAbilityGenericReplicatedEvent::InputReleased,
            GetAbilitySpecHandle(), GetActivationPredictionKey(), AbilitySystem->ScopedPredictionKey);
    }

    OnReleased.Broadcast(); // Anything started here uses the new key.
}
```

Many engine tasks that wait for input or target data already do this. A plain delay doesn't, because the server never hears about it.

## The bug: yesterday's target

I had a lunge that was triggered from attack animations. My first version was one ability that started with the character and stayed active. It listened for "lunge now" events. Each time, the client sent its target to the server, and the server used it.

It worked for the first lunge. After that, the server sometimes lunged at the **previous** enemy.

GAS stores data from the client in a slot. The slot is found by two things: which ability, and the prediction key of its **activation**.

| | Ability | Activation key | Slot |
|---|---|---|---|
| Lunge 1 | Lunge | 7 | A |
| Lunge 2 | Lunge | 7 | A |
| Lunge 3 | Lunge | 7 | A |

The ability never ended, so the key never changed, and every lunge used the same slot. When the server got to lunge 2 before the new data had arrived, it found the data from lunge 1 and used it.

The fix was to remove the clever part. Each lunge is now **its own activation**: the event triggers the ability, it runs once, and it ends. New activation, new key, new slot.

> **Rule of thumb:** one activation for each thing that sends data. If an ability must stay active, clear the data as soon as you've read it, and check that what you read belongs to this request.

## Two limits to design around

**Chains.** Ability A starts ability B on the client. The server refuses A, but it receives B as a separate request and may accept it. Now B is running without A. Let A grant a tag, and make B require it. The server then refuses both.

**Percentages.** The client knows an attribute's final value, not every modifier behind it. Say the base speed is 500, and the player already has +10%, so 550. They predict another +10%:

| | Calculation | Result |
|---|---|---|
| Server | 500 × 1.20 | 600 |
| Client | 550 × 1.10 | 605 |

The client is a little too fast until the server's value arrives. It's a small error for speed, and a good reason not to show a predicted number in the UI.

## A short way to decide

1. Does the player need to feel it at once? If not, let the server do it.
2. Can it be undone without looking strange? If not, predict only the effects around it.
3. Is it still inside the activation? If not, open a new window.
4. Did you test it being **refused**? Make the server say no on purpose. That's the path nobody tries.

The full design notes are at the top of `GameplayPrediction.h` in the engine. They're worth an hour.

*The code is simplified to show the idea. Written for UE 5.7.*
