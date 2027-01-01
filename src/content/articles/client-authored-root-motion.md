---
title: 'Lunge attacks online: let the client plan, let the server check'
description: When both machines work out the same lunge on their own, they never quite agree. Letting the server check the client's plan cut the error from up to 300 units to 0.33.
kind: deep-dive
tags: [networking, cmc, gas]
date: 2027-01-01
order: 6
series: Multiplayer movement
seriesOrder: 2
system: melee-combat
draft: false
---

## The problem

The player attacks, and the character lunges at the nearest enemy. It's a root motion source: a force that moves the character from A to B in a fixed time.

The obvious way is to let both machines start the same force. The client presses the button and lunges. The server gets the ability, finds the target, and lunges too. Same code, same rules.

At 100 to 120 ms of ping, I could see the character snap back within a few lunges. The two machines don't have the same facts:

| | Client | Server |
|---|---|---|
| Start position | Where the player is now | Where the player was a moment ago |
| Target position | Slightly in the past | The real one |
| Chosen target | What the player sees | May have just changed |
| Start time | This move | Whenever the message arrived |

Any one of these is enough. At lunge speed, a small difference in start time is a big difference in distance.

## Who knows best?

The usual answer is that the server should decide, because the server is the authority. So I measured the position error between the two machines during a lunge, at 100 to 120 ms of ping:

| Who plans the lunge | Position error |
|---|---|
| The server, on its own | 20 to 300 units |
| The client, checked by the server | 0.33 units |

A server that guesses isn't safer. It's just wrong later. And 0.33 units is well below the 1.7 or so where the engine corrects by default, so the snaps are gone.

The client is the only machine that knows where the move started and which enemy the player saw. So let it plan the move, and give the server a different job: checking.

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Server
    C->>C: Plan: target, start, end, time
    C->>S: Send the plan
    C->>C: Start the lunge
    S->>S: Check the plan
    alt Believable
        S->>S: Start the same lunge
    else Not believable
        S->>S: No lunge
        S-->>C: Correction
    end
```

## What to send

The plan travels as GAS target data, a struct of your own with its own serialization:

```cpp
USTRUCT()
struct FLungePlan : public FGameplayAbilityTargetData
{
    GENERATED_BODY()

    UPROPERTY() TWeakObjectPtr<AActor> Target;
    UPROPERTY() FVector_NetQuantize100 Start;
    UPROPERTY() FVector_NetQuantize100 End;
    UPROPERTY() float ClientTimeStamp = 0.f;
    UPROPERTY() float Duration = 0.f;

    virtual UScriptStruct* GetScriptStruct() const override { return StaticStruct(); }

    bool NetSerialize(FArchive& Ar, UPackageMap* Map, bool& bOutSuccess)
    {
        Ar << Target;
        Start.NetSerialize(Ar, Map, bOutSuccess);
        End.NetSerialize(Ar, Map, bOutSuccess);
        Ar << ClientTimeStamp;
        Ar << Duration;
        bOutSuccess = true;
        return true;
    }
};

template<>
struct TStructOpsTypeTraits<FLungePlan> : public TStructOpsTypeTraitsBase2<FLungePlan>
{
    enum { WithNetSerializer = true };
};
```

Two fields need an explanation.

**The timestamp.** A root motion source has a `StartTime`, measured on the client's movement clock. If you leave it empty, the server fills in the last client move it has processed, which is not when the client started. Send the client's `CurrentTimeStamp` from its prediction data, and set it on the server's source.

**The rounding.** `FVector_NetQuantize100` rounds to two decimals, but only when it's sent. The client keeps the exact value and the server gets the rounded one. Round on the client first, and use that value for its own lunge too.

## Hard rules and soft rules

Checking isn't a yes or no question. I split the rules in two:

| | Hard rules | Soft rules |
|---|---|---|
| **Ask** | Could this happen at all? | Is this number too big? |
| **Examples** | The target exists, is hostile, is in range, isn't immune | Start position, distance, speed, duration |
| **If it fails** | Refuse the plan | Pull that one value back, keep the rest |

```cpp
// Hard: not a believable target.
if (!IsValid(Target) || !IsHostile(Self, Target) || DistanceTo(Target) > MaxRange * 1.3f)
{
    return ELungeCheck::Refused;
}

// Soft: fix the value and carry on. Duration first, because the speed check divides by it.
Plan.Duration = FMath::Clamp(Plan.Duration, MinDuration, MaxDuration);

const float MaxTravel = FMath::Min(MaxDistance, MaxSpeed * Plan.Duration);
Plan.End = Plan.Start + (Plan.End - Plan.Start).GetClampedToMaxSize(MaxTravel);
```

Why not refuse everything that's out of bounds? Because a start position that's 3 cm over the limit would throw away a perfectly good target and timestamp, and the player pays with a full lunge of snap-back.

The rule that really stops cheating is that **the end must be near the checked target**. Without it, a lunge is a free teleport. One refused plan isn't a cheater, though. The target may have died while the message was travelling. Count them, and look at the rate.

Leave some slack in the range, like the 1.3 above. The client's view is always a little ahead.

## The client follows the same limits

If the server cuts a lunge at 2000 units but the client doesn't know that, every long lunge snaps back. Run the same caps on the client when it makes the plan. The check on the server is then only for clients that lie.

## If the plan never arrives

The server waits a short time, then has two options: invent its own lunge, or do nothing. I do nothing. An invented lunge brings the corrections back, and sometimes the client didn't lunge on purpose. The message is reliable, so a real loss is rare.

## Traps

- **The montage has root motion too.** Animation root motion always wins over root motion sources. If one machine reads it from the montage and the other doesn't, they move in different ways. The cleanest fix is a montage without root motion in the lunge part.
- **Following a moving target.** Each machine sees the target in a different place, so reading it every frame brings the disagreement back. Freeze the end point when the lunge starts.
- **The instance name.** Two sources only count as the same one if their name, duration and settings match. Use a constant name, never a generated one.
- **One activation per lunge.** A single ability that waits for lunges all day reads old plans. [What GAS can predict](/articles/gas-prediction/) explains why.
- **Enemies.** Nobody predicts an AI character, so the server plans its lunge alone. Decide this from the pawn's network role and its controller.

## Finding what differs

Log one line on each machine when the lunge starts, with the same fields in the same order: start, end, duration, start time, target. Then compare the two lines.

| What differs | Look at |
|---|---|
| Start or end | Was the plan refused or changed? Is the rounding done on both? |
| Duration | Is the montage playing at a different speed? |
| Start time | Is the server using the client's timestamp? |
| Nothing, but it still snaps | Something else is moving the character, usually the montage |

Do this with lag and packet loss. With a perfect connection, almost any version of this looks fine.

*The code is simplified to show the idea. Written for UE 5.7.*
