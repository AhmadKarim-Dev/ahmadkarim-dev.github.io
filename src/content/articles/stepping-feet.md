---
title: Feet that step instead of slide
description: Blending between two stances drags both feet across the floor. A small solver keeps them planted and turns the blend into steps.
kind: deep-dive
tags: [animation]
date: 2027-01-01
order: 3
series: Action game animation
seriesOrder: 1
system: melee-combat
draft: false
---

## The problem

An attack ends with the feet wide apart. The idle stance has them close together. The animation blueprint blends one into the other, and for a quarter of a second both feet glide across the floor.

The same thing happens in two more places:

- **Changing weapon:** each weapon has its own idle stance.
- **Turning on the spot** while blocking or aiming, when there is no turn animation for it.

More animations would fix it, but you'd need one for every pair of stances. With eight weapons and five attacks each, nobody makes those.

## The idea

People don't slide into a new stance. They move one foot, then the other. So leave the blend alone, and change only the feet:

1. Remember where the feet were last frame.
2. When the stance changes, keep them there.
3. Move one foot to its new place with a small lift.
4. Then the other.

The hips and upper body follow the normal blend. Only the two foot targets change, and the leg IK that's already in the graph does the rest.

```mermaid
flowchart LR
    A[Locomotion and attacks] --> B[Stepping feet]
    B --> C[Leg IK]
    C --> D[Final pose]
```

## What each foot does

```mermaid
stateDiagram-v2
    [*] --> Planted: stance changes
    Planted --> Stepping: too far
    Planted --> Sliding: close
    Stepping --> Done: landed
    Stepping --> Planted: target moved
    Sliding --> Done
```

- **Planted:** stays where it was, while the body moves above it.
- **Stepping:** moves to the new place, with a lift.
- **Sliding:** the foot is so close that a step would look silly, so it blends quietly.
- **Done:** back on the animation.

The step itself is a smooth move along the ground plus an arc:

```cpp
const float Ease = FMath::SmoothStep(0.f, 1.f, Progress);
FVector Location = FMath::Lerp(From, Target, Ease);

// 0 at both ends, full height in the middle. Short steps are lower.
const float Height = MaxStepHeight * FMath::Clamp(StepLength / FullHeightLength, 0.3f, 1.f);
Location.Z += Height * 4.f * Progress * (1.f - Progress);
```

`Target` is read again every frame, because the stance underneath is still blending.

## Which foot goes first?

The one that's further from its place. "Further" means distance or angle, whichever is worse:

```cpp
const float Need = FMath::Max(Distance / MinStepDistance, Angle / MinStepAngle);
// Below 1: no step needed.
```

Two details make it look natural:

- **Overlap.** The second foot lifts when the first is about three quarters through its step. Waiting until it lands looks like marching.
- **A foot in the air goes first.** If an attack ends on one leg, that foot has to come down before anything else happens.

Good starting values are 0.15 to 0.2 seconds per step, a lift of 5 to 8 cm, and no step below 5 cm or 12 degrees.

## Turning on the spot

Here the stance doesn't change, the body turns. The animation turns with it, so the feet spin on the floor.

To keep a foot still in the world, turn it back by the amount the body just turned. When it's too far behind, it steps. A faster turn needs quicker steps, or the legs cross. And there must be a limit: in a very fast turn the foot is dragged along, because a twisted knee looks worse than a sliding foot.

The foot on the side of the turn goes first. That one rule is the difference between a turn and a stumble.

## Don't stretch the leg

The hips already move to the new stance while the foot stays behind. If the foot ends up too far away, IK gives you a straight, stretched leg. So check the distance from the hip each frame. If it's longer than the leg, pull the foot closer **along the ground**, so it keeps its height, and let the other foot start earlier.

## When to let go

The solver must never fight real footwork. It starts only when the stance changes or the body turns in place. The moment the character moves, jumps or attacks again, it fades out in about a tenth of a second.

Three cases to handle:

- **Spawning.** The first stance isn't a change. Without a check, every character steps in place when it appears.
- **Skipped frames.** When the mesh is off screen or at a low level of detail, the remembered feet are old. If the node didn't update last frame, reset it.
- **Other full-body animations**, such as a hit reaction. They own the legs completely. Wait for them to end.

It's only visual, so nothing is replicated. Each client runs it from what it already sees, and the dedicated server skips it.

## Debug view

Draw a ball at each animated foot and another at each placed foot, coloured by state, with a line between them. Most problems show up at once: a line that never closes, or both feet stepping together.

*The code is simplified to show the idea. Written for UE 5.7.*
