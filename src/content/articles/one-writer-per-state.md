---
title: 'One writer: how to stop systems fighting over the same value'
description: Save the old value, change it, put it back. It works until two systems overlap. Here are two patterns that don't break, with rotation and hit effects as examples.
kind: deep-dive
tags: [cmc, animation]
date: 2027-01-01
order: 10
series: Game feel under the hood
seriesOrder: 2
system: game-feel
draft: false
---

## The problem

A lock-on needs the character to face the camera. An attack needs rotation off for half a second. Each system does the sensible thing: remember the old setting, change it, put it back.

Now let them overlap:

| Step | What happens | Setting | What it remembers |
|---|---|---|---|
| 1 | Attack starts | **off** | "it was *face movement*" |
| 2 | Lock-on starts | **face camera** | "it was *off*" |
| 3 | Attack ends, puts its value back | **face movement** | |
| 4 | Lock-on ends, puts its value back | **off** | |

The fight is over and the character can't turn. Nobody made a mistake. Each system works alone, and there's no order that fixes it.

The bug report says "sometimes the character gets stuck facing one way", and you can't reproduce it.

> **The rule:** never read a live value to find out what to restore. Another system may have put it there.

## Pattern 1: layers

Good for settings where somebody has to win: rotation, speed limits, camera mode, input locks.

One component owns the value. The others don't write it. They say what they want, with a priority number.

```mermaid
flowchart LR
    D["Base: character defaults"] --> R[Resolve]
    M["Movement mode: 10"] --> R
    A["Ability: 30"] --> R
    T["Lock-on: 40"] --> R
    N["Animation lock: 60"] --> R
    R --> W[Write once]
```

```cpp
void URotationControl::Resolve()
{
    FRotationSettings Result = Base;

    // Lowest first, so the most important one has the last word.
    Layers.Sort([](const FLayer& A, const FLayer& B)
    {
        return A.Priority != B.Priority ? A.Priority < B.Priority : A.Order < B.Order;
    });

    for (const FLayer& Layer : Layers)
    {
        Layer.ApplyTo(Result);
    }

    Write(Result);
}
```

When a layer is added or removed, resolve again. Nothing is remembered and nothing is restored, so the order stops mattering.

A few choices make or break it:

- **The base comes from the character's defaults**, meaning its class or archetype, and never from the live character. No running system can have changed those.
- **A layer can leave fields empty.** An attack that only slows the turn rate shouldn't decide the rotation mode as well. Empty fields fall through to the layers below.
- **Each layer has an owner.** Adding the same one twice updates it, and removing it removes only yours.
- **Layers can expire.** When a montage is interrupted, some anim notifies never get their end event. A layer also disappears when its owner is destroyed, or when its time runs out.

## Pattern 2: collect, then write

Good for effects that should mix: flashes, shakes, colour changes.

Three hits land in a quarter of a second. Each one flashes the enemy and shakes the mesh. If every hit writes the material itself, the first to finish turns off the glow of the other two. With shakes, it's worse: the second hit reads the already shaken position as the normal one, and the enemy drifts away from its own collision, a little further with each hit.

Here nobody has to win. So split each frame in two:

```cpp
// 1. Collect. Nothing touches the mesh here.
FMeshEffects Total;
for (FActiveEffect& Effect : Active)
{
    Effect.AddTo(Total); // Strongest flash wins. Shakes can add up.
}

// 2. Write each value once.
if (Total.bHasFlash)
{
    SetFlash(Total.Flash);
}
else if (bFlashApplied)
{
    RestoreFlash(); // The last one just ended.
}
```

The value goes back exactly when the **last** effect on it ends. And because stopping everything is the same as writing an empty frame, there's only one way to clean up. You can't forget one.

## Which one do I need?

| Ask | Pattern |
|---|---|
| Two systems want different things, and one must win | Layers |
| Two effects happen together, and both should show | Collect, then write |
| Only one system ever touches it | Neither. Just write it |

That last row matters. This is extra code, and a value with one owner doesn't need it. Add it when the **second** writer shows up, not the fifth.

## Keeping it true

The pattern only holds if nobody cheats. One direct write from an old Blueprint brings the bug back, and it's harder to find now.

So add a check in development builds. Every tick, compare the live value with what was last written. If they differ, log the character and the field. That points you straight to the forgotten writer.

When you move an existing project to this, list every place that writes the value first. Expect more than you think. For character rotation, I found about a dozen.

*The code is simplified to show the idea. Written for UE 5.7.*
