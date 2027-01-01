---
title: Slow motion that works in co-op
description: Global time dilation slows everyone, stretches its own fade-out and stutters on clients. Here is how to keep the moment without breaking the game.
kind: deep-dive
tags: [networking]
date: 2027-01-01
order: 9
series: Game feel under the hood
seriesOrder: 1
system: game-feel
draft: false
---

## The problem

The last enemy falls and time slows down. In a single-player prototype, that's one line:

```cpp
UGameplayStatics::SetGlobalTimeDilation(this, 0.25f);
```

Then you add a second player, and four things break:

1. **It slows everyone.** One player's perfect dodge interrupts another player's fight.
2. **Two events fight.** A dodge and a kill both set it, and the first one to finish puts it back to normal.
3. **Clients see steps.** The value replicates with the world settings, which update about ten times a second. A smooth fade arrives as a staircase.
4. **The fade-out lasts far too long.** More on that below.

## Separate the feeling from the time

What makes a player feel the moment? The colour shift, the zoom, the sound dropping away, and the slow time. Only the last one touches the game rules.

So every event sends out one number, **how deep in the moment are we**, from 0 to 1. Camera, post-process and sound follow it on every machine, in every mode. Real time dilation is an extra layer, and it's only switched on when one person is playing.

| | Playing alone | Co-op |
|---|---|---|
| Camera, colour, sound | Yes | Yes |
| Time slows down | Yes | No |

If a second player starts to join during slow motion, leave it right away. Otherwise they load into a world that's running at a quarter speed.

## One judge on the server

Nobody sets the time directly. They ask, and the server picks a winner.

```mermaid
flowchart LR
    A[Perfect dodge] --> J[Server: highest priority wins]
    B[Last kill] --> J
    C[Boss defeated] --> J
    J -->|"which effect"| M1[Player 1 runs the fade]
    J -->|"which effect"| M2[Player 2 runs the fade]
```

The rules are short:

- The highest priority wins.
- At the same priority, the newer one wins.
- Every request has a maximum length, and so does the whole chain. Without the second limit, kills in a row can hold the game in slow motion for good.
- Requests return a handle, so a system can only cancel its own.

## Replicate the decision, not the value

The server sends a tiny struct, and only when the winner changes:

```cpp
USTRUCT()
struct FSlowMotionState
{
    GENERATED_BODY()

    /** Goes up with every new winner. */
    UPROPERTY() uint8 Serial = 0;

    /** Which effect is playing. Empty = none. */
    UPROPERTY() FGameplayTag Effect;

    /** Is real time dilation allowed right now? */
    UPROPERTY() bool bSlowTime = false;
};
```

Each machine looks up the effect's settings and runs the fade on its own, smoothly, every frame.

`Serial` looks unnecessary until two identical kills happen in a row. Without it, the struct is the same as before, nothing replicates, and the second kill has no effect.

Each machine now writes the time dilation itself, so the engine's own replicated value has to go. Otherwise it overwrites your smooth curve with its steps. Turn off replication of `TimeDilation` in your own world settings class.

## The fade that can't escape

This one is hard to spot. You fade out over 0.3 seconds, using the delta time from `Tick`. But that delta time is already slowed down, by you. At quarter speed, 0.3 seconds takes 1.2. The deeper the slow motion, the longer it holds on.

Use the real frame time instead:

```cpp
void USlowMotionSubsystem::Tick(float DeltaTime)
{
    // DeltaTime is already scaled by the dilation this class applies.
    const float RealDelta = FApp::GetDeltaTime();

    Elapsed += RealDelta;
    const float Progress = FMath::Clamp(Elapsed / FadeTime, 0.f, 1.f);

    // From wherever we are now, not from 1.
    Scale = FMath::Lerp(ScaleAtStart, TargetScale, Curve(Progress));
}
```

The second comment matters as much as the first. If a new effect starts while another is running, begin from the **current** scale. Starting from 1 gives a visible jump.

Use the same real clock for anything that plays over the moment. A 60 ms hit flash inside quarter-speed slow motion would last 240 ms, exactly when it should be sharpest.

## Keep the camera awake

When time slows, the camera's smoothing slows with it, and aiming feels like moving through mud. Give the camera real time back:

```cpp
// Limited, so a near-freeze doesn't turn into one giant step.
const float CameraDelta = FMath::Min(DeltaTime / CurrentDilation, 0.1f);
```

## Feeling instant

The player who lands the kill shouldn't wait for the server. Their machine starts the effect right away as a guess. When the server's decision arrives and it's the same effect, **keep going**. Restarting the fade is the hitch you wanted to avoid. If the server disagrees, fade out.

## The short version

Systems ask for slow motion, they never set it. Then no system has to know about the others, and a new effect is a data asset with a priority, a curve and a length.

*The code is simplified to show the idea. Written for UE 5.7.*
