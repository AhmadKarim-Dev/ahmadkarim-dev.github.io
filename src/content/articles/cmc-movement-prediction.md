---
title: Predicting custom movement modes in the CMC
description: Why a move that feels perfect offline snaps back online, and what has to travel with every saved move to fix it.
kind: deep-dive
tags: [cmc, networking]
date: 2027-01-01
order: 1
series: Multiplayer movement
seriesOrder: 1
system: predicted-movement-modes
draft: false
---

## The problem

A custom movement mode usually starts as a flag set from input or an ability. In a single-player test it feels perfect. Online, the owning client enters the mode before the server hears about it, the two simulations disagree, and the server snaps the character back.

By default the server corrects the client when the two positions are more than about 1.7 cm apart (`MAXPOSITIONERRORSQUARED=3`). There is no room for "close enough".

## How the CMC predicts

Every frame, the client saves a record of its move, runs it right away and sends it. The server runs the same move and compares the result. If they disagree, the client goes back to the server's position and replays every move the server hasn't confirmed yet.

```mermaid
sequenceDiagram
    participant C as Owning client
    participant S as Server
    C->>C: Save the move, run it now
    C->>S: Send the move
    S->>S: Run the same move
    alt Positions match
        S-->>C: OK, forget that move
    else They differ
        S-->>C: Correction
        C->>C: Go back, replay the newer moves
    end
```

So one move can run three times: on the client, on the server, and again on the client during a replay. All three must start from the same state.

> **Rule of thumb:** if it changes how the character moves, it goes through the saved move, never through a separate RPC.

## Two ways to send a request

**A compressed flag** is the cheapest. The engine leaves four bits free, `FLAG_Custom_0` to `FLAG_Custom_3`.

```cpp
uint8 FSavedMove_Traversal::GetCompressedFlags() const
{
    uint8 Flags = Super::GetCompressedFlags();
    if (bWantsWallRun)
    {
        Flags |= FLAG_Custom_0;
    }
    return Flags;
}

void UTraversalMovement::UpdateFromCompressedFlags(uint8 Flags)
{
    Super::UpdateFromCompressedFlags(Flags);
    bWantsWallRun = (Flags & FSavedMove_Character::FLAG_Custom_0) != 0;
}
```

**Custom move data** is for everything else: a hook point, a rope length, a timer. Extend the struct the CMC already sends with each move.

```cpp
struct FTraversalMoveData : public FCharacterNetworkMoveData
{
    using Super = FCharacterNetworkMoveData;

    float WallRunTime = 0.f;

    virtual void ClientFillNetworkMoveData(const FSavedMove_Character& Move, ENetworkMoveType Type) override
    {
        Super::ClientFillNetworkMoveData(Move, Type);
        WallRunTime = static_cast<const FSavedMove_Traversal&>(Move).WallRunTime;
    }

    virtual bool Serialize(UCharacterMovementComponent& Movement, FArchive& Ar, UPackageMap* Map, ENetworkMoveType Type) override
    {
        Super::Serialize(Movement, Ar, Map, Type);

        // One bit while the value is at its default.
        SerializeOptionalValue<float>(Ar.IsSaving(), Ar, WallRunTime, 0.f);
        return !Ar.IsError();
    }
};

struct FTraversalMoveDataContainer : public FCharacterNetworkMoveDataContainer
{
    FTraversalMoveDataContainer()
    {
        NewMoveData     = &Moves[0];
        PendingMoveData = &Moves[1];
        OldMoveData     = &Moves[2];
    }

    FTraversalMoveData Moves[3];
};

// Keep the container as a member, and call this in the movement component's constructor:
// SetNetworkMoveDataContainer(MoveDataContainer);
```

The saved move itself is created in `AllocateNewMove`, on your own client prediction data class.

## The bug that compiles

I once had a location error that kept growing the longer a character ran. The walk speed was copied into the move data on the client, and read on the server. It was never written in `Serialize`, so the server always got the default value.

Nothing warns you. Every step looks right on its own.

| Function | Job | If you forget the field |
|---|---|---|
| `Clear` | Reset a reused move | Values leak from an old move |
| `SetMoveFor` | Component to saved move | The request never leaves the client |
| `ClientFillNetworkMoveData` | Saved move to packet | The server gets a default |
| `Serialize` | Packet to network | The server gets a default |
| `MoveAutonomous` | Server reads the packet | The server ignores the value |
| `PrepMoveFor` | Saved move back to component | Replays start from the wrong state |
| `CanCombineWith` | Should two moves merge? | The change is lost in a merge |

What helped most was boring: keep the fields in the same order in all seven places, grouped by mode. A missing line is then easy to see.

## Whose clock?

My wall run rises, holds, then falls, based on how long the run has lasted. The first version had each machine time it. The server starts the run a little later than the client, so it also ended it later. The client dropped off the wall, the server said "you're still on it", and the character jittered up and down.

The fix is to send the client's run time with each move, and have the server use it.

```cpp
void UTraversalMovement::MoveAutonomous(float TimeStamp, float DeltaTime, uint8 Flags, const FVector& NewAccel)
{
    // Only the server reads the packet. On a client replay, PrepMoveFor has already restored the value.
    if (GetOwnerRole() == ROLE_Authority)
    {
        if (const auto* Data = static_cast<const FTraversalMoveData*>(GetCurrentNetworkMoveData()))
        {
            WallRunTime = FMath::Clamp(Data->WallRunTime, 0.f, MaxWallRunTime);
        }
    }

    Super::MoveAutonomous(TimeStamp, DeltaTime, Flags, NewAccel);
}
```

Using a client value is an act of trust, so clamp it. For something a player could abuse, like a hook point, check the range and the line of sight, and refuse the request if it fails. The client is then corrected out of the move.

## Moves that must not merge

To save bandwidth, the CMC merges two similar moves into one longer move. It compares its own data first: flags, movement mode, acceleration. It knows nothing about your fields.

A merge puts the character back at the start of the first move, then runs both as one. Your own timer isn't put back, so that time counts twice.

```cpp
bool FSavedMove_Traversal::CanCombineWith(const FSavedMovePtr& NewMove, ACharacter* Character, float MaxDelta) const
{
    const auto* New = static_cast<const FSavedMove_Traversal*>(NewMove.Get());

    if (bWantsWallRun != New->bWantsWallRun) return false;
    if (!FMath::IsNearlyEqual(WallRunTime, New->WallRunTime, KINDA_SMALL_NUMBER)) return false;

    return Super::CanCombineWith(NewMove, Character, MaxDelta);
}
```

A running timer differs on every move, so moves don't merge during a wall run. That's correct, and it only costs bandwidth while the mode is active. Compare a value only when it matters, or you turn merging off for the whole game.

## Requests that happen once

"Start the hook" exists on one move only. Moves are sent unreliably, so that packet can be lost.

The CMC has an answer: an important move that hasn't been confirmed is sent again with the next packets. A new movement mode or a changed flag already counts as important. A custom one-shot request doesn't, until you say so.

```cpp
bool FSavedMove_Traversal::IsImportantMove(const FSavedMovePtr& LastAckedMove) const
{
    return bHookRequested || Super::IsImportantMove(LastAckedMove);
}
```

## Checklist

- [x] The mode starts inside the movement update, not in input code.
- [x] Every field is in all seven functions, in the same order.
- [x] Timers that drive movement are sent, not measured again on the server.
- [x] `CanCombineWith` compares every field that changes the result.
- [x] One-shot requests are important moves.
- [x] The server checks or clamps what it receives.
- [x] Tested with lag and packet loss, not only in a local session. [Debugging netcode](/articles/debugging-netcode/) covers how.

*The code is simplified to show the idea. Written for UE 5.7.*
