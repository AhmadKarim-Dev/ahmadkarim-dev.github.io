---
title: Root motion only when the attack needs it
description: Full root motion ignores the player. No root motion makes the feet slide. Here is how to switch between them inside one montage, and steer it.
kind: deep-dive
tags: [animation, gas, networking]
date: 2027-01-01
order: 5
series: Action game animation
seriesOrder: 3
system: melee-combat
draft: false
---

## The problem

You have a spinning axe attack. There are two usual ways to play it, and both feel wrong.

| | What works | What doesn't |
|---|---|---|
| **Root motion on** | The feet match the ground | The player can't move until it ends |
| **Root motion off**, upper body only | The player keeps moving | The spin is cut at the waist, or the feet slide |

But a single attack isn't one thing. The wind-up and the recovery work fine with the player running underneath. Only the spin in the middle needs the whole body. So the switch should happen inside the montage.

```mermaid
flowchart LR
    A["Wind-up<br/>player moves, legs run"] --> B["Spin<br/>root motion, full body"]
    B --> C["Recovery<br/>player moves, legs run"]
```

Two systems have to agree on that middle part: the pose and the movement.

## The pose: weights per body region

A fixed "upper body" slot is all or nothing. Instead, split the skeleton into regions, such as legs, pelvis, spine and arms. Each region gets two weights for the attack: one for standing still and one for moving.

```cpp
// 0 = locomotion, 1 = attack
const float Weight = bFullBody ? 1.f : FMath::Lerp(Standing, Moving, MovementFactor);
```

`MovementFactor` goes smoothly from 0 to 1 as the character starts to move. Standing still, the attack owns the whole body. Running, the legs go back to the run and the arms keep swinging. Inside the spin window, every region goes to 1.

Two problems to expect:

- **Twisted waist.** The attack turns the pelvis far away from the running legs. Limit how far it may turn, and let the spine do the rest.
- **Collapsed spine.** When a mask fades in along the spine, blend each bone from its **parent's** weight, not from zero. From zero, a fully turned pelvis meets a spine bone that hasn't turned at all, and the skin collapses.

## The movement: a window on the montage

An anim notify state marks the spin. Outside it, root motion is off for this montage. Inside it, root motion is on. The engine has a counter for this on the montage instance:

```cpp
// A native branching point: it runs at the exact montage time on every machine,
// instead of at the end of the animation update.
URootMotionWindow::URootMotionWindow()
{
    bIsNativeBranchingPoint = true;
}

void URootMotionWindow::BranchingPointNotifyBegin(FBranchingPointNotifyPayload& Payload)
{
    Super::BranchingPointNotifyBegin(Payload);
    if (FAnimMontageInstance* Montage = FindMontageInstance(Payload))
    {
        Montage->PopDisableRootMotion();
    }
}

void URootMotionWindow::BranchingPointNotifyEnd(FBranchingPointNotifyPayload& Payload)
{
    Super::BranchingPointNotifyEnd(Payload);
    if (FAnimMontageInstance* Montage = FindMontageInstance(Payload))
    {
        Montage->PushDisableRootMotion();
    }
}
```

**The first frame trap.** Root motion must already be off when the montage starts. A notify at time 0 can't do that, because it fires after the first frame's root motion was read. One frame is enough to stop a running character dead. Switch it off from the anim instance's `OnMontageStarted` instead, for any montage that has a window.

It has to be a counter and not a true/false flag, because other systems may also switch root motion off. A bool would let the first one to finish turn it back on for everyone.

## Steering the spin

Inside the window the clip moves the character, and the player's input does nothing. That's honest to the animation, but it feels bad.

The trick is to split root motion in two. **The clip decides how far each step goes. The player decides the direction.** Every step keeps its length, so the feet still match the ground.

The movement component has a delegate for exactly this, called after root motion is converted to world space:

```cpp
// In the constructor or InitializeComponent:
// ProcessRootMotionPostConvertToWorld.BindUObject(this, &UMyMovement::SteerRootMotion);

FTransform UMyMovement::SteerRootMotion(const FTransform& RootMotion, UCharacterMovementComponent*, float)
{
    const FVector Input = GetCurrentAcceleration().GetSafeNormal2D();
    if (Input.IsNearlyZero() || !IsInSteeredWindow())
    {
        return RootMotion; // No input: as animated.
    }

    const float Yaw = FRotator::NormalizeAxis(Input.Rotation().Yaw - GetOwner()->GetActorRotation().Yaw);

    FTransform Steered = RootMotion;
    Steered.SetTranslation(FRotator(0.f, Yaw, 0.f).RotateVector(RootMotion.GetTranslation()));
    return Steered;
}
```

This works online without any extra data. The input acceleration is already part of every saved move, and both machines read the same window from the same montage. So the server steers the same way as the client.

It assumes the clip travels forward. For a clip that moves sideways, measure the angle from the clip's own direction instead.

Then turn the legs toward the travel in the pose, and keep the chest on the aim. Past about 100 degrees, step backward instead of twisting further. Leave a gap between the two limits, or the legs flicker when the input sits right on the edge.

## Watch the blend-out

Root motion stops when a montage **starts** blending out, not when it's gone. With a 0.6 second blend-out, the player runs for 0.6 seconds while the attack pose is still fading. It looks like ice skating.

Keep the blend-out short, around 0.2 seconds, and start it where control should return. But don't let it begin inside the window, or the spin is cut before it ends.

## Setup rules that saved time

- A montage with root motion and no window behaves as always: root motion and full body from start to end. Old content keeps working.
- End the window when the clip stops travelling. If it runs longer, the player is stuck for no visible reason.
- Some clips barely move at all. Under about 50 units, drop the window and turn root motion off.

Test it while running, with about 100 ms of lag. A snap at the start or end of the window means the two machines didn't switch on the same move.

*The code is simplified to show the idea. Written for UE 5.7.*
