---
title: An input queue for abilities
description: Players press before the game is ready. Remembering one press, for a short time and with a few rules, is the difference between responsive and broken.
kind: deep-dive
tags: [gas]
date: 2027-01-01
order: 13
series: GAS in practice
seriesOrder: 5
system: melee-combat
draft: false
---

## The problem

The player swings, and presses dodge just before the swing ends. The game checks whether it can dodge. Not yet. The press is thrown away.

From the player's side, the button didn't work. They don't think "I was 80 ms early". They think the controls are bad.

GAS gives you the check, through tags that block and cancel abilities. What's missing is a memory.

## Remember one press

A first idea is a list of presses. Don't: a player who mashes attack five times doesn't want five attacks after they stop. They want the **last thing they meant**.

So there's one slot, and three rules for it:

- **It expires.** Half a second is a good start. An old press feels like the character acting on its own.
- **A more important ability replaces a less important one.** Dodge beats attack. At the same level, the newer one wins.
- **It's used once**, then it's gone.

```cpp
bool UMyAbilitySystem::TryQueue(const FGameplayAbilitySpec& Spec)
{
    const UMyAbility* Ability = Cast<UMyAbility>(Spec.Ability);
    if (!Ability || !Ability->bCanQueue || !IsWindowOpenFor(Ability->QueueCategory))
    {
        return false;
    }

    // Never let something that can't run hold the only slot.
    if (AreAbilityTagsBlocked(Ability->GetAssetTags()))
    {
        return false;
    }

    if (Queued.IsSet() && Ability->QueuePriority < Queued->Priority)
    {
        return false;
    }

    Queued = FQueuedPress{ Spec.Handle, Ability->QueuePriority };
    StartExpiryTimer(Ability->MaxQueueTime);
    return true;
}
```

The block check is easy to forget. Without it, a stunned player presses a heavy attack that can't run, and it takes the slot from the potion they press next.

## When is the queue open?

Not always. At the start of a slow, heavy swing, a press should probably be ignored, or the attack loses its weight. Designers need to choose the moment.

An anim notify on the montage opens a **window**, and can say what it accepts: only dodges, only attacks, or anything.

```mermaid
flowchart LR
    A["Swing starts<br/>closed"] --> B["Window 1<br/>dodge only"] --> C["Window 2<br/>dodge or attack"] --> D["Swing ends<br/>use the press"]
```

Windows can overlap, for example when a stagger plays over a swing. So keep them in a stack, and let the newest one decide. Give each window an ID and close it by that ID. With a simple counter, one window that never closes leaves the queue open for good.

That happens more than you'd think, because an interrupted montage can skip the notify's end. So the ability also closes its own windows when it ends.

## When is the press used?

The simple way is to try the queued ability every frame. It works, but it's wasteful. It also fails in strange ways: an ability that refuses can play its "can't do that" sound sixty times a second.

Instead, try again only when something **changed**:

- An ability ended.
- A tag appeared or disappeared that this ability was waiting for.
- The current ability says "I can be interrupted from here".

```cpp
void UMyAbilitySystem::UseQueuedPress()
{
    if (!Queued.IsSet() || !IsReadyFor(*Queued))
    {
        return; // Not ready: keep the press until it expires.
    }

    if (TryActivateAbility(Queued->Handle))
    {
        Queued.Reset(); // One press, one action.
    }
}
```

`IsReadyFor` checks a tag condition on the ability. A plunging attack can wait for the "in the air" tag, for example. The player presses it with the jump, and it fires at the first moment it can.

## Combos use the same press

A combo step is a queued press of the ability that's already running. When the swing reaches its chain point, ask whether this ability is in the queue. If it is, go to the next step and clear the slot.

If something more important is waiting, it goes first. That's how a dodge interrupts a combo at the right moment, without the combo knowing that dodging exists.

One option worth having is to **accept presses from the start of the swing** for combos only. Players who press early then still get their next hit, while other abilities follow the normal windows.

## Multiplayer

The queue lives only on the player's own machine. It's about their fingers, not about the game state. The server never sees a queued press, only a normal activation when it finally runs. Nothing is replicated, and there's nothing to cheat.

## A debug line you'll keep

Draw one line of text above the character: what's queued, its priority, the time left, and how many windows are open. When somebody says "my dodge didn't work", it tells you whether the window was closed, the press had expired, or something more important took the slot.

*The code is simplified to show the idea. Written for UE 5.7.*
