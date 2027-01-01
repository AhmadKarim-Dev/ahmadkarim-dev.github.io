---
title: A method for debugging netcode
description: Make the connection bad, make the error visible, then compare two log lines. Steps for finding out why a character snaps back.
kind: tutorial
tags: [networking, cmc, tools]
date: 2027-01-01
order: 15
series: Multiplayer movement
seriesOrder: 3
system: predicted-movement-modes
draft: false
---

## Start with a bad connection

In the editor, the client and server are on the same machine. Almost everything works. So the first step is to make it worse, and keep it that way for the whole project, not only the week before release.

In the editor's Play settings, turn on network emulation and pick a profile. In a running game, use the console:

```text
Net PktLag=100
Net PktLoss=2
NetEmulation.PktEmulationProfile Average
NetEmulation.Off
```

`PktLag` and `PktLoss` act on the packets **sent by the machine where you type them**. Set the lag on both sides if you want it in both directions. The profiles cover sending and receiving:

| Profile | Ping | Packet loss, each way |
|---|---|---|
| Average | 60 to 120 ms | 1% |
| Bad | 200 to 400 ms | 5% |

Work with Average on, and check with Bad. Use a dedicated server in the editor, because a listen server hides mistakes: its host never predicts anything.

## Make the error visible

```text
p.NetShowCorrections 1
p.NetCorrectionLifetime 4
```

Every time the server corrects a character, you see two capsules. **Red** is where the client was, and **green** is where the server put it.

Now play, and learn when they appear:

| You see | It usually means |
|---|---|
| One pair when a move **starts** | The client and server start it on different moves |
| One pair when it **ends** | A timer runs on two different clocks |
| A steady stream during the move | A value is missing on one side, or the speed differs |
| The gap keeps growing | A speed or multiplier never reaches the server |
| Only with packet loss | A one-time request was lost |
| Only at high ping | Two moves were merged that shouldn't have been |
| At random, near walls | The two sides hit different collision |

Often, this table is enough to know where to look.

## Cut the problem in half

One change at a time, each with a clear answer:

1. **Turn off move merging** with `p.NetEnableMoveCombining 0`. If the problem disappears, a field is missing from `CanCombineWith`.
2. **Add loss without lag**, then lag without loss. They break different things.
3. **Remove the animation.** If the ability still snaps without its montage, it's not root motion.
4. **Cap the client at 30 fps.** If that starts it, something depends on the frame rate.

## Two lines, side by side

When the cause isn't clear, don't add twenty logs. Add **one**, at the moment the move starts, and print everything that must be equal on both machines. Same fields, same order, same format:

```text
Client  START key=7 start=(120.00, 40.00) end=(820.00, 40.00) dur=0.48 t=12.431
Server  START key=7 start=(120.00, 40.00) end=(820.00, 40.00) dur=0.48 t=12.398
```

Read down, not across. Here, everything matches except the time, so the server started at a different point in the client's moves. That's the bug, found without guessing.

What makes this work:

- **A shared key.** The ability's activation key is the same on both machines, so you can match the lines when there are many.
- **The client's clock.** Print the movement timestamp, not the world time. The two worlds don't share a clock.
- **If all fields match and it still snaps**, the cause is outside this system. Knowing that saves hours.

## Count, don't feel

"It looks better now" isn't a result. Count the corrections for each move, and keep the largest one. The movement component tells you about every correction on the client:

```cpp
void UMyMovement::OnClientCorrectionReceived(FNetworkPredictionData_Client_Character& ClientData, float TimeStamp,
    FVector NewLocation, FVector NewVelocity, UPrimitiveComponent* NewBase, FName NewBaseBoneName,
    bool bHasBase, bool bBaseRelativePosition, uint8 ServerMovementMode, FVector ServerGravityDirection)
{
#if !UE_BUILD_SHIPPING
    // NewLocation is relative when the character stands on a moving platform.
    if (!bBaseRelativePosition)
    {
        ++Corrections;
        LargestError = FMath::Max(LargestError, FVector::Dist(UpdatedComponent->GetComponentLocation(), NewLocation));
    }
#endif

    Super::OnClientCorrectionReceived(ClientData, TimeStamp, NewLocation, NewVelocity, NewBase, NewBaseBoneName,
        bHasBase, bBaseRelativePosition, ServerMovementMode, ServerGravityDirection);
}
```

Print one line when the move ends: how many corrections, and the largest. A clean move says 0. Do it twenty times and compare before and after.

The largest error still includes normal lag, because the client has moved on by the time the correction arrives. So use it to compare two versions at the same ping, not as an exact distance.

## Build it in

For each networked system, add two things on day one:

- A console variable that turns on its START and END lines.
- A way to draw what it believes: the target, the path, the current state.

Compile both out of the shipping build. They pay for themselves with the first bug.

## The order to follow

1. Can I see it with Average emulation? If not, make the connection worse.
2. When does it happen: at the start, during, or at the end?
3. Does turning off merging, loss or the montage change it?
4. Compare the two START lines.
5. Fix one thing, and count again.

And write down what you tested. "Works" means very little. "Works at 120 ms with 1% loss, twenty runs, no corrections" means something.

*Written for UE 5.7.*
