---
title: Combos that stay in step online
description: A combo that feels right at zero ping drifts apart at 100 ms. One activation, reported steps and the right moment to apply them keep both machines on the same swing.
kind: deep-dive
tags: [gas, networking, animation]
date: 2027-01-01
order: 12
series: GAS in practice
seriesOrder: 4
system: melee-combat
draft: false
---

## The problem

Three swings in a row, each with its own montage. Offline it's easy. At 100 ms of ping, the client is on swing three while the server is on swing two. The server corrects the client, the animation jumps back, and the hit lands at the wrong moment.

Most of this comes from three choices made early on.

## Choice 1: one activation or many?

| | A new ability for each swing | One ability that loops |
|---|---|---|
| **Cooldown and cost** | Paid on every swing unless you work around it | Paid once |
| **If the server refuses one** | The next may already be running on its own | The whole combo stops cleanly |
| **Prediction** | Free for each swing | A new prediction window for each swing |
| **State, such as the swing number** | Must live somewhere else | A variable in the ability |

I use one activation that loops. The price is the third row. The prediction key from the activation only covers the first moment, so each new swing needs its own window:

```cpp
// Client: the player pressed in time.
FScopedPredictionWindow Window(AbilitySystem, /*CanGenerateNewKey*/ true);
StartSwing(Step + 1);
ServerStartSwing(Step + 1, AbilitySystem->ScopedPredictionKey);
```

On the server, open a window with the key you received before you start the swing. Anything predicted for that swing, such as effects and cues, then belongs to the same key on both sides. [What GAS can predict](/articles/gas-prediction/) has more on this.

## Choice 2: who counts?

At first, both machines counted for themselves. "The button was pressed in the window, so go to the next swing."

That breaks at the edge of the window. The client presses 10 ms before it closes. On the server, the window closes at a slightly different time, so it says no. From then on, they're on different swings.

So the client doesn't say "pressed". It says "**I'm now on swing 3**". The server plays swing 3. It can still refuse a step that makes no sense, but it never counts by itself.

## Choice 3: when does the server start it?

This one is the hardest to find. The swing number is right, and the animation still jitters.

The message with the swing number is a reliable RPC. The player's movement goes through a different road, the character movement component, which sends moves in batches. So the message often arrives **before** the moves that came before it. The server starts the swing too early on the client's timeline. With root motion, that means a different position. The server corrects the client, and the correction rewinds the client's montage too.

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Server
    C->>C: Move 41, move 42
    C->>C: Swing 3 starts
    C->>S: RPC: "swing 3"
    S->>S: Starts swing 3 too early
    C->>S: Moves 41 and 42
    S->>S: Runs them during the wrong swing
    S-->>C: Correction
```

The fix is to send the swing **inside the move**. The movement component can carry extra data with each move, so the next move says "swing 3 starts here". The server starts it right before running that move, exactly where the client did. [Predicting custom movement modes](/articles/cmc-movement-prediction/) shows how to add data to a move.

Two things to add:

- Mark that move as important. It's then sent again until the server confirms it, so a lost packet doesn't drop a swing.
- Keep the RPC as a backup, with a counter on both. The server uses whichever arrives first and ignores the second.

If you don't have root motion, you may not need this. A swing that starts 50 ms early on the server is hard to notice when it moves nothing.

## The montage that ended the combo

Another classic. The second swing starts, and the whole ability ends.

Two montages in the same slot can't play together. Starting swing two **interrupts** swing one. The task that waits for swing one reports "interrupted", and the ability has that wired to "end ability".

Every swing needs its own answer to "why did my montage stop?". If a newer swing replaced it, ignore it. Only end the ability when the **current** swing is interrupted.

```cpp
void UComboAbility::OnSwingInterrupted(int32 EndedStep)
{
    if (EndedStep == CurrentStep)
    {
        EndCombo();
    }
}
```

## Random swings that match

Each step can pick from several montages, so a combo doesn't look the same twice. But both machines must pick the same one. Calculate it from the activation's prediction key and the step:

```cpp
const uint32 Hash = HashCombine(GetTypeHash(ActivationKey.Current), GetTypeHash(Step));
const int32 Pick = Hash % Variants.Num();
```

Keys are almost consecutive numbers, so mix them with a hash. Used directly, they give a pattern that players notice.

## Messages that arrive early

Sometimes the client's message reaches the server before the server's task exists. GAS keeps the data for you, but a task that only listens for **new** data waits forever, and the combo gets stuck on the server.

Every task that waits for the client has to do two things when it starts: listen, and check whether the answer is already there.

## Check it

Log one line per swing on both machines: the activation key, the step, the montage and its position. Filter by the key, and put the two lists next to each other. Then play with 100 ms of lag, and press late on purpose.

*The code is simplified to show the idea. Written for UE 5.7.*
