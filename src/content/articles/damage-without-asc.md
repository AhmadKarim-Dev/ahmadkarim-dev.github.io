---
title: Gameplay effects on things without an ability system
description: Crates and barrels should take the same damage as enemies, without paying for an ability system component each. The effect already carries most of what you need.
kind: deep-dive
tags: [gas, networking]
date: 2027-01-01
order: 11
series: GAS in practice
seriesOrder: 3
system: advanced-ability-framework
draft: false
---

## The problem

The player's sword hits an enemy through a gameplay effect. Then it passes through a crate, and nothing happens, because a gameplay effect needs an ability system component (ASC) to land on.

You could give every crate one. For three barrels, that's fine. For hundreds, each one carries attributes, ability lists and replication, all to say "breaks after three hits".

You could also write separate damage code for props. Then every new weapon has to be set up twice, and the two drift apart.

There's a third way: send the **same effect** to both, and let the prop read what it needs.

## What's inside an effect

When an ability creates an effect spec, it can take a **snapshot** of the attacker's attributes. From then on, the spec carries the attacker's half of the damage formula, whatever it hits.

| Half | Needs | Without a target ASC |
|---|---|---|
| Attacker: attack power, bonuses | Snapshot in the spec | Still there |
| Target: defence, resistances | The target's ASC | Missing |

A crate has no defence or resistances. The half that's missing is the half it doesn't need.

## A door for the effect

Give props an interface, and check for it in the one place where your abilities apply effects to targets:

```cpp
if (UAbilitySystemComponent* TargetASC = UAbilitySystemGlobals::GetAbilitySystemComponentFromActor(Target))
{
    SourceASC->ApplyGameplayEffectSpecToTarget(*Spec.Data, TargetASC);
}
else if (IEffectReceiver* Receiver = Cast<IEffectReceiver>(Target))
{
    Receiver->ReceiveEffect(*Spec.Data, Hit);
}
```

Abilities don't know or care which one they hit. Targeting needs the same small change: anything that filters out "no ASC" has to let these actors through.

## Reading the number

```cpp
float AProp::GetDamageFrom(const FGameplayEffectSpec& Spec) const
{
    // A number made for props wins, so a designer can say "a crate always takes 1".
    const float Authored = Spec.GetSetByCallerMagnitude(TAG_Damage_Prop, /*WarnIfNotFound*/ false, -1.f);
    if (Authored >= 0.f)
    {
        return Authored;
    }

    static const FGameplayEffectAttributeCaptureDefinition Attack(
        UCombatSet::GetAttackAttribute(), EGameplayEffectAttributeCaptureSource::Source, /*bSnapshot*/ true);

    FAggregatorEvaluateParameters Params;
    Params.SourceTags = Spec.CapturedSourceTags.GetAggregatedTags();
    Params.TargetTags = &PropTags;

    float Value = 0.f;
    if (const auto* Capture = Spec.CapturedRelevantAttributes.FindCaptureSpecByDefinition(Attack, /*bOnlyIncludeValidCapture*/ true))
    {
        Capture->AttemptCalculateAttributeMagnitude(Params, Value);
    }
    return Value;
}
```

**Where the real number hides.** In Lyra, for example, a weapon's base damage is typed on the effect, as a modifier on the damage execution. Without a target ASC, that execution never runs, and nobody reads the modifier. The prop then takes 0 damage. So you also have to go through the effect's executions and read those modifiers yourself.

Also, a spec only holds the attributes its effect asked for. If an effect never captures attack power, there's nothing to find. Log a warning when the result is zero. A prop that silently never breaks is hard to track down.

## Health is just a number

With no attribute set, health is a plain integer. Most props need one of two modes: lose health by damage, or break after a number of hits.

Everything other players need to see goes in **one** replicated struct:

```cpp
USTRUCT()
struct FBreakState
{
    GENERATED_BODY()

    UPROPERTY() int16 Health = 0;
    UPROPERTY() uint8 HitCount = 0;
    UPROPERTY() bool bBroken = false;
    UPROPERTY() FVector_NetQuantize HitLocation;
    UPROPERTY() uint8 Seed = 0;
};
```

- **One struct, one notify.** The health, the hit position and the broken flag always arrive together, so a client never shows a break at the wrong place.
- **`HitCount` drives the hit effect**, not the change in health. Two hits that each take one health are then clearly two hits.
- **`Seed`** makes the pieces fly the same way on every screen.

Replication notifies don't run on the server, so call the function by hand there. Hits and breaks then go through the same code everywhere.

## Asleep until hit

This is what makes hundreds of props affordable. An untouched prop is **net dormant**, so the server doesn't even check it for changes.

The catch is that changes on a dormant actor don't replicate. Wake it on every change, not only the first one:

```cpp
void AProp::PublishState()
{
    FlushNetDormancy();
    ForceNetUpdate();
    OnRep_BreakState(); // Notifies don't run on the server.
}
```

If you only wake it on the first hit, the second hit after a quiet minute disappears for everyone except the server.

And don't destroy it the moment it breaks. Give the break a second or two to reach everyone. Otherwise, a player with a bad connection sees the crate vanish instead of break.

## When to use a real ASC instead

If the thing can be poisoned, slowed, shielded or healed, give it an ASC. This approach reads one number at one moment. It can't do anything that lasts.

*The code is simplified to show the idea. Written for UE 5.7.*
