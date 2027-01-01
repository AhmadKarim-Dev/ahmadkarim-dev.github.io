---
title: Making a body hang from a rope
description: One looping clip, some calculated tilt and physical legs. Plus the leg IK that quietly undid all of it.
kind: deep-dive
tags: [animation]
date: 2027-01-01
order: 7
series: Action game animation
seriesOrder: 4
system: predicted-movement-modes
draft: false
---

## The problem

Swinging, grappling and being pulled by a hook all look wrong with normal animation. The rope can point anywhere, the speed changes all the time, and a clip knows neither. Played straight, the character hangs upright like a coat on a hook while the rope goes off to the side.

Making clips for every rope angle isn't realistic. So I split the body in three, and each part gets the cheapest thing that looks right.

| Part | Driven by |
|---|---|
| The pose and upper body | One short looping clip per mode |
| The tilt of the whole body | Math, from the rope and the movement |
| The legs | Physics |

The rope hand uses arm IK, so it always reaches along the rope.

## Tilt as a list of reasons

A body on a rope leans for several reasons at once. Each reason is its own small class that looks at the situation and returns a rotation:

| Reason | Effect |
|---|---|
| **Rope** | The body lines up with the rope, so the feet point away from the anchor |
| **Acceleration** | Leans where the player steers |
| **Turn** | Banks into a turn, like a bike |
| **Speed** | Pitches forward when going fast |

```cpp
FQuat Tilt = FQuat::Identity;
for (const UTiltSource* Source : Profile.Sources)
{
    Tilt = Source->ComputeTilt(Snapshot, Up) * Tilt;
}
```

Each movement mode has a profile that lists the reasons it uses and how strong they are. The glide uses speed and turning. The swing uses the rope. Adding a new reason is one class, and nothing else changes.

The result has a maximum angle and goes through a spring, so the body swings into place instead of snapping.

## Turn around the right point

Rotating the pelvis is easy, and it looks like a toy on a stick. The pivot decides everything:

- Around the **pelvis**, the hands leave the rope.
- Around the **chest**, it works for a relaxed hang.
- Around the **hand on the rope**, it works at speed, when the whole body stretches out behind.

So the pivot moves from the chest to the hand as the character gets faster. Then give part of the tilt back along the spine. The chest stays more open than the legs, and the body arches instead of turning like a board.

## Physical legs

The legs are where you notice weight. Unreal's Physics Control plugin has a node for the animation graph called Rigid Body With Control. The legs become simulated bodies that are pulled toward the animated pose, while everything above the pelvis stays animated. The plugin is still marked experimental in 5.7, so expect changes.

On top of that, two short pushes sell the moment:

- **The rope goes tight:** the legs fly outward.
- **The player lets go:** the legs carry on in the direction of travel.

Fade the simulation in and out over about 0.15 and 0.35 seconds. The fade-out should be longer than the pose's own, so the legs settle into the next pose by themselves.

I tried simulating the upper body too, and took it out again. Players read intent from the chest and arms, so those stay animated.

## The bug that hid everything

With all of this working, the legs still looked stiff. Changing the physics settings did nothing. At strong angles, the body folded at the hips.

The cause was at the far end of the graph. Like many projects, this one ends with a leg IK step that places the feet on the ground. It moves each foot to a helper bone, `ik_foot_l` or `ik_foot_r`. Those helpers hang from the **root**, not from the legs.

```mermaid
flowchart LR
    A[Hang clip] --> B[Tilt] --> C[Leg physics] --> D["Leg IK<br/>pulls the feet back to ik_foot"] --> E[Stiff legs]
```

My hang clips never animated the helpers, and neither the tilt nor the physics moved them. So they stayed under the character, in the standing pose. Every frame, the legs leaned and swung, and then the last step dragged the feet back.

**The fix is two Copy Bone nodes** right before the leg IK: `foot_l` to `ik_foot_l`, and `foot_r` to `ik_foot_r`, in component space, active only while hanging. The IK then finds the feet already in place and has nothing to do.

It's worth remembering for any procedural leg work: **if nothing you do to the legs is visible, look at what runs after you.**

## Same result for everyone

The system needs the end of the rope. I read it from the rope **the player sees**, not from the movement component. The visible rope exists on every client, so other players' bodies follow their rope with no extra replication. The dedicated server has no rope to show and skips all of it.

The work is split in two, to keep it fast:

1. **Game thread:** copy what's needed into one snapshot: positions, velocity, the rope's end.
2. **Animation thread:** do all the math on the snapshot only.

The reasons and pushes hold no state and never read the world, so they're safe to run there.

*The code is simplified to show the idea. Written for UE 5.7.*
