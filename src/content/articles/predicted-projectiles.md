---
title: Curving projectiles that match on every machine
description: Homing shots that weave through the air, predicted by the client, with no movement replication. One seed and one rule make it work.
kind: deep-dive
tags: [networking, gas]
date: 2027-01-01
order: 8
series: GAS in practice
seriesOrder: 2
system: advanced-ability-framework
draft: false
---

## The problem

You fire eight homing shots. Each one should weave on its own path and still hit. With 100 ms of lag, the player should see them leave the hand at once, and everyone else should see the same paths.

Replicating their movement is the easy answer. It costs bandwidth for every shot on every update, and fast curves look jagged between updates. Worse, the player waits a full round trip before anything appears.

The other answer is that **every machine flies the shot itself**, and nobody sends positions. That only works if all of them calculate the same path.

## Who spawns what

```mermaid
sequenceDiagram
    participant C as Firing client
    participant S as Server
    participant O as Other clients
    C->>C: Spawn its own copy now
    C->>S: Activate the ability
    S->>S: Spawn the real one
    S-->>O: Replicate the spawn: start, direction, seed
    O->>O: Fly the same path from the start
    Note over S,C: The server's copy is not sent to the firing client
```

The firing client already has a copy, so it must not get the server's one as well. Relevancy handles that:

```cpp
bool APredictedProjectile::IsNetRelevantFor(const AActor* RealViewer, const AActor* Viewer, const FVector& SrcLocation) const
{
    // The player who fired this is already looking at their own copy.
    if (bPredicted && (IsOwnedBy(RealViewer) || IsOwnedBy(Viewer)))
    {
        return false;
    }
    return Super::IsNetRelevantFor(RealViewer, Viewer, SrcLocation);
}
```

Movement replication is off. Only the facts about the launch are sent, once.

## Random, but the same everywhere

Each shot needs its own random path. `FMath::FRand()` gives a different answer on each machine, so derive the randomness from something the client and server already share: the ability's **prediction key**.

```cpp
const int32 Seed = ActivationKey.Current * 31 + ShotIndex;
```

The key is the same number on both sides for that activation, and the shot index makes every shot in the volley different.

There's a catch. Other clients can't calculate this seed. Prediction keys are only sent back to the client that made them, and everyone else receives an empty one. So the seed is also a replicated property of the projectile:

```cpp
/** Without this, other players see a different path for the whole flight, and nothing corrects it. */
UPROPERTY(Replicated)
int32 LaunchSeed = 0;
```

If two things use the seed, such as the launch spread and the weave, give each its own random stream. For example, `FRandomStream(LaunchSeed ^ SomeConstant)`. Otherwise, one extra random call in the spread changes every weave.

## Curve by distance, not by time

The natural way to write a weave is `sin(time)`. Don't. Time is the one thing the machines disagree on: they start at different moments and run at different frame rates.

Use the distance travelled from the launch point instead. Wherever the projectile is, the weave at that point is always the same.

```cpp
FVector GetWeavingAim(const FVector& Position, const FVector& ToTarget) const
{
    const float Travelled = FVector::DotProduct(Position - LaunchLocation, LaunchDirection);
    const float Phase = Travelled * Frequency + (Seed & 0xFFFF) * 0.001f;

    // Two waves that never line up look random, but aren't.
    const float Weave = 0.6f * FMath::Sin(Phase) + 0.4f * FMath::Sin(Phase * 2.17f + 1.3f);

    // Full weave when far away, none at the target.
    const float Strength = FMath::Clamp(ToTarget.Size() / WeaveDistance, 0.f, 1.f);

    return ToTarget.RotateAngleAxis(MaxAngle * Strength * Weave, FVector::UpVector);
}
```

There's no stored state here at all. The position goes in and the aim comes out, so there's nothing to get out of step. Move the projectile in small steps of a fixed size too, and the frame rate hardly matters.

It also fades out close to the target, so the last part is straight and the shot doesn't miss.

## The launch point trap

When another client receives the projectile, the server's copy may already have flown a few metres. Unreal spawns the actor at that position. If you store "where I am now" as the launch point, the distance is wrong, and so is the whole path.

Replicate the launch location and direction, and apply both before the first step. Move the projectile back to the launch point too, so it flies the full path. It's a little behind the server, and nobody can tell.

## What about the hit?

The server's copy decides the damage. The client's copy can play the impact effect at once, so the shot feels immediate.

Sometimes only the client sees a hit, because a target moved. Let the client report it, and let the server check whether that hit was possible before it accepts it.

## What can still differ

- **Moving targets.** Each machine sees a moving enemy in a slightly different place, so paths differ a little while it runs. They come together at the end, because homing always closes in.
- **Shots from enemies.** There's no client prediction here. The server picks a random seed and replicates it, and everything else is the same.
- **Long flights.** For a shot that lives ten seconds and turns many times, small differences add up. Send a correction now and then, or use normal replication.

## Check it

Draw each projectile's path as a line that stays for a few seconds, on the client and on the server, in different colours. With a still target, the two lines should lie almost exactly on top of each other, at any ping.

*The code is simplified to show the idea. Written for UE 5.7.*
