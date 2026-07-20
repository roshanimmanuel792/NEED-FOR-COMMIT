# GAMEPLAY.md

# Need for Commits

**Version:** 1.0

**Status:** Locked

**Owner:** Gameplay Team

---

# Purpose

This document defines every gameplay system inside Need for Commits.

It is the authoritative source for progression, player actions, world evolution, and gameplay mechanics.

Every gameplay implementation must conform to this document.

If implementation differs from documentation, the documentation is considered correct until officially updated.

---

# Gameplay Vision

Need for Commits transforms software engineering into a persistent world that evolves alongside the player's development journey.

Players do not play to become developers.

Players are already developers.

The game celebrates that journey.

---

# The Core Gameplay Loop

The entire game revolves around one loop.

```text
Code

↓

Push to GitHub

↓

GitHub Activity Collected

↓

Daily Session Analysis

↓

Developer XP Awarded

↓

Build Points Generated

↓

Construction Queue Updated

↓

Construction Cycle Executes

↓

World Evolves

↓

Player Logs In

↓

Explore Updated World

↓

Drive

↓

Visit Friends

↓

Repeat
```

Everything else supports this loop.

---

# Primary Gameplay Pillars

Need for Commits has five gameplay pillars.

Every mechanic must reinforce one or more of them.

---

## Pillar 1 — Build

The player builds software.

Software builds the world.

Players never manually place buildings.

Players build software.

The game builds cities.

---

## Pillar 2 — Explore

Players should enjoy simply driving.

The world itself is content.

Roads matter.

Landmarks matter.

Scenery matters.

Driving should remain enjoyable even without objectives.

---

## Pillar 3 — Progress

Every productive coding session produces visible progress.

Progress occurs on two scales.

Small

Daily improvements.

Large

District unlocks.

Bridge openings.

New islands.

---

## Pillar 4 — Social

Players should naturally invite friends.

The world itself becomes the social profile.

Not statistics.

Not graphs.

Not badges.

A living city.

---

## Pillar 5 — Celebrate

Need for Commits celebrates software engineering.

It never dictates it.

---

# Core Gameplay Systems

The game consists of six connected systems.

```text
GitHub Activity

↓

Session Analysis

↓

Developer XP

↓

Build Points

↓

Construction Engine

↓

World Evolution
```

Each system exists independently.

---

# GitHub Activity

GitHub activity is the raw input.

The game should monitor activities such as:

* Commits
* Pull Requests
* Merged Pull Requests
* Issues Closed
* Releases
* Repository Creation
* Repository Updates

Raw activity is never directly used for progression.

Everything passes through Session Analysis.

---

# Session Analysis

This is the heart of progression.

The game evaluates an entire coding session rather than isolated events.

Example

A player writes code for several hours.

Makes multiple commits.

Merges a pull request.

Fixes issues.

Creates a release.

This becomes one coding session.

The session receives a quality evaluation.

The exact formula is intentionally hidden from players.

The goal is to reward meaningful work rather than mechanical repetition.

---

# Developer XP

Developer XP represents long-term growth.

It is permanent.

Developer XP never decreases.

Developer XP unlocks:

* Districts
* Bridges
* Tunnels
* Airports
* Islands
* Gameplay systems

Developer XP does not directly modify buildings.

---

# Developer Level

Developer Level is derived from Developer XP.

Example

Level 1

Starter Town

↓

Level 5

Bridge Opens

↓

Level 10

Industrial District

↓

Level 20

Airport

↓

Level 35

Mountain Highway

↓

Level 50

Entire Island

These values are placeholders.

Balancing occurs separately.

---

# Build Points

Build Points are construction resources.

Players do not manually earn buildings.

Instead

GitHub Session

↓

Build Points

↓

Construction Queue

↓

World Improvements

Players should think

"My coding funded construction."

Not

"I bought a building."

---

# Construction Queue

Every world has a persistent queue.

Example

```text
Construction Queue

Repository HQ

78%

Harbor Road

42%

Bridge Expansion

11%
```

Build Points contribute toward queued projects.

Construction completes during construction cycles.

---

# Construction Cycle

Construction never occurs instantly.

Construction occurs during scheduled world updates.

Example

Yesterday

Player coded.

Today

Player logs in.

The world evolved.

The player experiences discovery rather than immediate gratification.

---

# World Evolution

World evolution exists on two scales.

---

## Small Evolution

Occurs frequently.

Examples

* More floors
* Better roads
* Trees
* Traffic
* Street lights
* Decorations
* Parking lots
* Sidewalk improvements

These changes reinforce activity.

---

## Major Evolution

Occurs infrequently.

Examples

Bridge unlocked.

Tunnel opened.

Island unlocked.

Airport constructed.

Race circuit built.

These moments should feel memorable.

---

# Repository Buildings

Every repository maps to one persistent building.

The building evolves.

It is never replaced.

Players develop emotional attachment.

Repository growth influences:

Building Level

Visual complexity

Landmark importance

Architectural richness

Not physical relocation.

---

# Starter Experience

Every player begins with

Garage

Starter Home

Town Center

Road Network

Small Downtown

One Driving Circuit

Nobody begins with an empty world.

---

# Driving

Driving is a core mechanic.

Driving should always feel enjoyable.

Driving is not merely transportation.

The world exists to be explored.

Vehicle handling should prioritize fun over simulation.

---

# Multiplayer Gameplay

Every player owns one world.

Friends visit.

Visitors cannot permanently modify the host world.

Progression belongs to the host.

Visitors experience the host's journey.

---

# Daily Login Experience

Every login should create anticipation.

Example

```text
Welcome Back

Construction Complete

Repository HQ Expanded

Harbor Road Finished

Developer XP +34

Build Points Applied

One New Landmark Constructed
```

Players should immediately understand yesterday's impact.

---

# Progression Philosophy

The game rewards consistency.

Not obsession.

Not spam.

Progress should remain meaningful across years of development.

---

# Failure States

Need for Commits intentionally avoids punishment.

No durability.

No city destruction.

No building decay.

No missed streak penalties.

The absence of coding pauses construction.

Nothing more.

---

# Gameplay Rules

The following rules are permanent.

1. GitHub activity drives progression.
2. Session quality matters more than event quantity.
3. Progress is permanent.
4. Construction is delayed.
5. Buildings persist.
6. Exploration remains valuable.
7. Multiplayer enhances the experience.
8. Players never lose progress.
9. Every repository becomes part of the world.
10. The world should always tell the story of the player.

---

# Gameplay Anti-Goals

The game must never become:

A productivity tracker.

A GitHub dashboard.

A commit farming simulator.

A language learning incentive.

A leaderboard-first experience.

A grind for arbitrary numbers.

---

# Edge Cases

## Massive GitHub Profiles

Players with thousands of repositories should not produce unmanageable cities.

Solution

Repositories may be grouped into campuses or districts while preserving important repositories as landmarks.

---

## Private Repositories

Respect user privacy.

Do not reveal names or details without explicit permission.

Only use metadata the player has chosen to expose to the game.

---

## Long Breaks

Returning after months away should feel welcoming.

Construction resumes from the latest analyzed sessions.

No punishment.

---

## New Players

The starter world should already feel beautiful.

Growth enhances beauty rather than creating it from nothing.

---

# Acceptance Criteria

Version 1 gameplay is considered successful if:

* Players immediately understand the relationship between GitHub activity and world evolution.
* Driving through the world is enjoyable without additional objectives.
* Repository buildings feel meaningful.
* Daily construction creates anticipation.
* Players want to invite friends to explore.
* Players recognize their city as a reflection of their development journey.

---

# Future Gameplay (Out of Scope for V1)

* Championships
* Drift events
* Seasonal festivals
* Vehicle customization
* Clubs
* Competitive rankings
* Economy
* Marketplace
* AI NPCs
* Dynamic weather systems
* Community events

These systems must never compromise the core gameplay loop defined in this document.

---

# Final Gameplay Principle

The player is never trying to "win" Need for Commits.

The player is building a world that tells the story of their software engineering journey.

Every gameplay system exists to make that story richer, more personal, and more enjoyable to revisit.
