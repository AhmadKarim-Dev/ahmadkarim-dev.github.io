---
title: Half the animations per weapon in a Lyra project
description: Lyra needs about 70 clips per weapon. Making starts, stops and pivots procedural brought mine down to 33, and made adding a weapon quick.
kind: deep-dive
tags: [animation, lyra]
date: 2027-01-01
order: 4
series: Action game animation
seriesOrder: 2
system: melee-combat
draft: false
---

## The problem

Lyra's locomotion looks great, and it pays for it in clips. Each weapon has an animation layer, and that layer wants a start, a stop and a pivot for every direction, at every speed.

That's fine for three guns made by one team. It's a wall when you want eight melee weapons. Animation packs give you an idle, walk and run loops, and attacks. They almost never include 24 starts, stops and pivots.

## The count

These are the clips referenced by a weapon layer in my project:

| | Lyra rifle | My rapier |
|---|---|---|
| Starts, stops and pivots, walk and run | 24 | 0 |
| Starts, stops and pivots, crouched | 12 | 0 |
| Everything else | 33 | 33 |
| **Total** | **69** | **33** |

Of those 33, only 14 are rapier clips: an idle, eight walk and run loops, and five dodges. The rest are shared by every weapon, such as jumping and crouching. So a new weapon needs about 14 clips, and most packs have them.

## What a start really shows

Look at a start animation without the legs. The body leans forward and the hips drop as the character pushes off. A stop is the opposite: it leans back, then settles. A pivot is a plant, with the hips low, before going the other way.

All of that can be calculated from how the speed is changing. The legs already have a loop to play, and stride warping matches it to the real speed.

```mermaid
flowchart LR
    V[Velocity and input] --> A[Measured acceleration]
    V --> T[Start, stop or pivot?]
    A --> L[Lean and hip sway]
    T --> D[Hip dip]
    L --> S[Springs]
    D --> S
    S --> P[Pelvis, spine and head]
```

## Detecting the moment

```cpp
// Use the speed from before this frame's acceleration or braking.
if (bHasInput && !bHadInput && PreviousSpeed < StartThreshold)
{
    Begin(EMoveEvent::Start);
}
else if (!bHasInput && bHadInput && PreviousSpeed > StopThreshold)
{
    Begin(EMoveEvent::Stop);
}
else if (bHasInput && Speed > PivotMinSpeed && AngleBetween(Input, Velocity) > 130.f)
{
    Begin(EMoveEvent::Pivot);
}
```

`PreviousSpeed` matters. This frame's speed already includes some acceleration, and how much depends on the frame rate. With it, a start is detected at 120 fps and missed at 30.

## Springs make it feel heavy

The lean isn't set directly, it chases a target through a spring. With the damping below 1, the body goes slightly past upright after a stop and comes back. That small sway is most of what makes a stop feel real.

```cpp
void FSpring::Update(float Target, float Frequency, float Damping, float DeltaTime)
{
    const float Omega = 2.f * PI * Frequency;

    // Small steps keep it stable when the frame rate drops.
    while (DeltaTime > KINDA_SMALL_NUMBER)
    {
        const float Step = FMath::Min(DeltaTime, 1.f / 120.f);
        Speed += (Omega * Omega * (Target - Value) - 2.f * Damping * Omega * Speed) * Step;
        Value += Speed * Step;
        DeltaTime -= Step;
    }
}
```

Good starting points are a lean of about 4 degrees for each 10 m/s² of acceleration, a frequency of 2.5 and a damping of 0.55.

## Details that matter

- **Measure the acceleration, don't read the input.** Measuring works for every character you see, including other players. Smooth it over a few hundredths of a second, because other players' movement arrives in steps.
- **Spread the lean over the spine.** One bone bending looks broken.
- **Keep the head level.** Cancel about 60% of the lean at the head. People look where they're going.
- **Dip the hips on events only:** push-off, settle and pivot. Then let it fade in about 0.2 seconds.
- **Nothing in the air.** A lean during a jump looks like a bug.

## Tuning without touching the graph

The numbers sit in a data asset with three layers: the character, then the weapon, then a temporary state such as "slowed". Each layer can keep a value, replace it or scale it. A greatsword leans less and settles slower than a dagger, and that's two numbers, not a new animation blueprint.

## What you lose

This isn't free, and I wouldn't use it everywhere.

- **Foot placement.** A hand-made stop puts a foot down exactly where the character ends. A procedural stop only approximates it.
- **Personality.** A limp, a swagger or a very heavy creature needs real clips.
- **Slow close-ups.** In a cutscene, use animation.

So it's a switch on each weapon layer. The rifle can keep all its clips while the rapier runs on springs, in the same project and the same graph.

*The code is simplified to show the idea. Written for UE 5.7.*
