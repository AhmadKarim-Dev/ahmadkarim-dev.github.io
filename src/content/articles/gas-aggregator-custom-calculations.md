---
title: 'Stacking buffs, but only the worst debuff per category'
description: GAS can keep only the strongest debuff on an attribute, but not one per category. A small custom rule on the aggregator adds it.
kind: deep-dive
tags: [gas, networking]
date: 2027-01-01
order: 2
series: GAS in practice
seriesOrder: 1
system: advanced-ability-framework
draft: false
---

## The problem

Two enemies slow the player, one by 50% and one by 30%. The player is also standing in mud, which slows by 20%, and wears boots that add 10% speed. How fast should they run, starting from 600?

Designers usually want this:

- Every buff counts.
- Two slows of the same kind don't add up. The stronger one wins.
- Different kinds of slow do add up. Mud is not an enemy slow.

GAS gives you two rules out of the box. Neither one is this.

| Rule | What applies | Speed |
|---|---|---|
| Default: everything applies | +10% −50% −30% −20% | 60 |
| Engine's "most negative" rule | +10% −50% | 360 |
| What we want: worst per category | +10% −50% −20% | 240 |

The default almost freezes the player. The engine's second rule is a ready-made one called `MostNegativeMod_AllPositiveMods`. It keeps every buff and only the worst debuff, but for the whole attribute, so the mud does nothing.

## Where the rule lives

Each attribute with active effects has an **aggregator**, which holds all the modifiers on it. Before it adds them up, it marks each one as qualified or not, for example because of tag requirements. Then it calls an optional function of yours that can change those marks.

```mermaid
flowchart LR
    A[All modifiers] --> B[Engine: tag requirements]
    B --> C[Your rule: switch some off]
    C --> D[Add up what is left]
```

You plug the rule in when the aggregator is created, from the attribute set:

```cpp
void UMyAttributeSet::OnAttributeAggregatorCreated(const FGameplayAttribute& Attribute, FAggregator* NewAggregator) const
{
    Super::OnAttributeAggregatorCreated(Attribute, NewAggregator);

    if (NewAggregator && Attribute == GetMoveSpeedAttribute())
    {
        // The aggregator keeps a raw pointer, so this must live as long as the program.
        static FAggregatorEvaluateMetaData Rule(&KeepWorstDebuffPerCategory);
        NewAggregator->EvaluationMetaData = &Rule;
    }
}
```

## Naming the category

The category is a gameplay tag on the effect itself, such as `Effect.Category.Slow.Enemy` or `Effect.Category.Slow.Terrain`. A designer adds one tag, and that's the whole setup. An effect without a category always applies, so old effects keep working.

## The rule

Go through the modifiers once. Skip everything that isn't a debuff with a category. Switch those off, and remember the worst one of each category. At the end, switch the winners back on.

```cpp
static void KeepWorstDebuffPerCategory(const FAggregatorEvaluateParameters&, const FAggregator* Aggregator)
{
    struct FWinner
    {
        const FAggregatorMod* Mod = nullptr;
        float Change = 0.f;
    };

    const float Base = Aggregator->GetBaseValue();
    TMap<FGameplayTag, FWinner> Winners;

    Aggregator->ForEachMod([&](const FAggregatorModInfo& Info)
    {
        if (!Info.Mod->Qualifies())
        {
            return; // Already refused by its tag requirements.
        }

        // What this modifier would do on its own.
        const float Change = GetChangeAlone(Info.Op, Info.Mod->EvaluatedMagnitude, Base);
        if (Change >= 0.f)
        {
            return; // Buffs always apply.
        }

        const FGameplayTag Category = FindCategoryTag(Info.Mod->ActiveHandle);
        if (!Category.IsValid())
        {
            return; // No category: always applies.
        }

        Info.Mod->SetExplicitQualifies(false);

        const FWinner* Current = Winners.Find(Category);
        if (!Current || Change < Current->Change)
        {
            Winners.Add(Category, FWinner{ Info.Mod, Change });
        }
    });

    for (const TPair<FGameplayTag, FWinner>& Winner : Winners)
    {
        Winner.Value.Mod->SetExplicitQualifies(true);
    }
}
```

`GetChangeAlone` turns each operation into a plain number, so a multiplier and a flat value can be compared. A 50% slow on a base of 600 is −300. A flat −100 is −100. Override modifiers return 0 here, so the rule leaves them alone.

`FindCategoryTag` looks up the active effect from its handle and reads its asset tags. It's the slowest part, so it runs last, only for debuffs.

## Two things that are easy to get wrong

**Ties.** Two slows can have exactly the same strength. It's tempting to break the tie with the effect handle, because it's a unique number. Don't: a predicted effect has a different handle on the client than on the server, so each machine could pick a different winner. If both use the same operation and the same strength, either one gives the same result. If the operations differ, break the tie by operation.

**Live tags.** The category must come from the effect, never from tags on the target. GAS recalculates the attribute when one of its effects changes. If your rule also depended on the target's tags, the value would stay wrong until something else touched it.

## Base or current value?

"Only the worst per category" decides **which** modifiers apply. How the survivors stack is a separate choice, made on each effect:

| Operation | Two 50% slows, if both apply |
|---|---|
| Multiply (Additive) | 0%: the percentages are added first |
| Multiply (Compound) | 25%: each one multiplies what is left |

Keep these two decisions apart. Designers then change the stacking on the effect, and the category rule never needs to know.

## Limits

- Comparing a percentage with a flat value is approximate, because both are measured against the base. Use one operation per category and it's exact.
- The client's copy of an attribute doesn't know every modifier on the server, so predicted percentage changes can still be slightly off for a moment. That's true with or without this rule. [What GAS can predict](/articles/gas-prediction/) has an example.

## Check it

Log the kept modifier per category on each evaluation, behind a console variable. Then apply three slows in every order and compare the results. The order must never matter.

*The code is simplified to show the idea. Written for UE 5.7.*
