---
title: Loot and inventory
summary: Chests with weighted loot, a bag, and quick bars for weapons, abilities and potions. The server owns every item, and items are built from small parts, so a new one needs no code.
tags: [ui, networking]
video:
  youtubeId: 1KYtyzFlqgA                  # Chests and equipment
  thumbnail: /media/loot-inventory/cover.jpg
preview: /media/loot-inventory/loop.mp4    # plays on card hover
clips:
  - { youtubeId: 4CZCQ4xJedI, caption: 'The same chest opened more than once. Its weapons are picked from a weighted loot table each time' }
source: video-only
glance:
  - { label: Engine, value: UE 5.7 }
  - { label: Language, value: 'C++ and UMG' }
  - { label: Networking, value: 'Server-owned items' }
  - { label: UI, value: 'CommonUI with view models' }
  - { label: Input, value: 'Mouse, gamepad and touch' }
  - { label: Built on, value: Lyra }
related: []
featured: false
order: 6
draft: false
---

## What it does

Open a chest, and its items jump out into the world. Walk up to one to see its stats next to what you're holding, pick it up, and it goes to a free slot or to the bag. From the inventory you can equip, swap, compare and drop, with the mouse, a gamepad or touch.

![The inventory: weapon, ability and utility slots on the left, the bag in the middle, and a details panel comparing twin daggers with the weapon in hand](/media/loot-inventory/inventory.webp)

## An item is a set of parts

An item definition is almost empty. What it can do comes from the parts added to it:

| Part | What it gives the item |
|---|---|
| Display | Icon and description. The icon can change with a condition, such as a weapon coated in poison |
| Stats | Damage, attack speed, critical chance and so on |
| Equippable | It can go on a quick bar, and what it gives the character while it's there |
| Stackable | How many fit in one stack |
| Pickup rules | Whether duplicates are allowed, and what happens when there's no room |

A potion is stackable and a sword isn't, because the sword doesn't have that part. No code asks "is this a potion?". An ability is an item too, so chests, the bag and the quick bars handle it without any special case.

The numbers on the stats panel come from the same table row that the damage uses. If a designer changes the sword, the panel and the hit change together.

## Quick bars

Weapons, abilities and potions all use one quick bar component with different settings.

| Bar | Slots | How it behaves |
|---|---|---|
| Weapons | 3 | One in hand at a time. The first slot is bare hands and can't be lost |
| Abilities | 6 | All of them are ready at once, each on its own key |
| Utility | 2 | Ready at once, and uses up a stack |

An ability in a slot takes that slot's key, so moving it to another slot changes its key with it.

## Loot

A chest points to a loot profile. The profile lists loot tables and how many times to roll each one.

![A loot profile that rolls the ability table twice without duplicates, and the potion table once](/media/loot-inventory/loot-profile.webp)
![A loot table with one fixed item and a list of weighted items](/media/loot-inventory/loot-table.webp)

- **Fixed items** always drop.
- **Weighted items** are picked at random. An item with weight 3 is three times as likely to be picked as one with weight 1.
- **Without duplicates,** a picked item leaves the pool and the rest share the odds again.
- **Quantity** is a range, so one entry could drop one to three potions.

The chest rolls when it's opened, not before, so a designer can choose the table by difficulty, quest progress or whoever opened it. It then stays open, and anything left on the ground stays there.

Because the roll only needs a profile and a seed, it can be tested without playing. I ran 400 rolls on each of the chests in the video to check that the results follow the weights and that nothing repeats when it shouldn't.

The editor also checks the data. It warns about an item that can never drop, or a chest that asks for more different items than its table has.

## Who owns what

The server owns the items. The inventory screen never moves anything by itself. It sends a request, such as "put this in slot 2" or "drop three of these", and the server checks every part of it.

1. The player drags an item to a slot.
2. The screen lights up the slots that can take it, and sends the request when it's dropped.
3. The server checks that the player owns the item, that the slot takes that type and that the slot isn't protected.
4. The change comes back to every machine, or the player gets a message that says why it was refused.

> **Rule of thumb:** let the screen guess what is allowed so it can guide the player, but never let it be the one that decides. The same check has to run again on the server.

## One screen, three kinds of input

What is selected, what is being moved and what can go where live in a view model, not in the widgets. Dragging with a mouse and "pick up, then choose a slot" on a gamepad or touch screen are two ways to change the same state.

The widgets only report what was clicked or dropped. That means the same slots, grid and details panel can be used again for a shop or a storage chest by writing what should happen, not how it looks.
