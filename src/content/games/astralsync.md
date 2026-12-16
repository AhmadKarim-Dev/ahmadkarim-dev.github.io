---
title: AstralSync
studio: kiagu
role: Programming Lead & Lead Gameplay Programmer
genre: Anime action RPG
years: 2026 –
status: in-development
summary: Dark-fantasy anime action RPG with online multiplayer, for PC, console and mobile.
highlights:
  - Lead the gameplay team and own the code architecture
  - GAS ability framework and client-predicted movement modes
  - Networked reality switch, HUD and editor tools
platforms: [PC, Console, Mobile]
cover: /games/astralsync.webp
links:
  - { label: Website, url: 'https://astralsync.kiagu.com/' }
tags: [gas, cmc, networking, ui, tools]
order: 1
---

## The game

AstralSync is a dark-fantasy anime action RPG with online multiplayer, in development at Kiagu Studios in Unreal Engine 5 for PC, console and mobile.

## What I worked on

- **Team lead and architecture:** lead the gameplay programming team, set the code architecture and review gameplay, UI and networking work.
- **Ability framework:** built on the Gameplay Ability System, extended with additinal tasks and features to support more data driven abilities so game designers can balance/control abilities without code.
- **Predicted movement:** custom movement modes on a custom Character Movement Component, predicted on the client and confirmed by the server.
- **Networking:** multiplayer architecture and replication for gameplay systems, lag compensation in addition to prediction/rollback support.
- **Reality switch:** the world can switch between two realities in multiplayer, and every object and character belongs to one reality or both. I solved the networking side so each player only sees and interacts with what exists in their reality, and switching stays in sync for everyone.
- **HUD:** the in-game HUD for the player, enemies and the environment.
- **Editor tools:** a custom plugin for managing and adjusting curve data, and environment tools for level design.
