# WORLD_GENERATION.md

# Need for Commits

**Version:** 1.0

**Status:** Locked

**Owner:** World Generation Team

---

# Purpose

This document defines how a player's GitHub profile is transformed into a persistent, evolving world.

The goal is **not** to generate random cities.

The goal is to generate a city that feels handcrafted, memorable, and personal while remaining technically deterministic.

---

# Design Goals

The world generator must:

* Produce believable cities.
* Produce unique cities.
* Preserve world identity forever.
* Never relocate existing landmarks.
* Scale for years of player progression.
* Feel handcrafted despite procedural generation.

---

# Core Philosophy

The player is **not** generating a city.

The player is **growing** one.

Generation happens once.

Evolution happens forever.

---

# Generation Lifecycle

```text
Player Login
        │
        ▼
GitHub Authentication
        │
        ▼
Create World (First Login Only)
        │
        ▼
Generate World Seed
        │
        ▼
Generate Starter Town
        │
        ▼
Generate Road Network
        │
        ▼
Place Initial Buildings
        │
        ▼
Persist World
```

After this point

The world is **never regenerated**.

---

# World Seed

Every player owns one immutable World Seed.

Example

```text
World Seed

891274613
```

Purpose

* Deterministic generation
* Stable layouts
* Repeatable world building

The seed never changes.

---

# Persistent World

After creation

The following remain fixed forever:

* District locations
* Road layout
* Rivers
* Mountains
* Coastline
* Building plots
* Landmarks

Only evolution changes.

Never regeneration.

---

# Generation Stages

The generator operates in stages.

---

## Stage 1

Terrain

Generate

* Coastline
* Hills
* Mountains
* Rivers
* Forest regions

Terrain never changes.

---

## Stage 2

Road Skeleton

Generate

* Highways
* Main roads
* Future expansion routes

Road hierarchy exists before buildings.

Roads define cities.

---

## Stage 3

Starter Town

Always handcrafted.

Contains

* Garage
* Starter House
* Fuel Station
* Small Park
* Coffee Shop
* Repository District
* Main Square

Every player begins here.

---

## Stage 4

District Reservation

Reserve land for

Downtown

Industrial

Airport

Harbor

Mountains

AI District

Future Islands

Not all districts are unlocked immediately.

Only reserved.

---

## Stage 5

Repository Placement

Repositories occupy reserved plots.

The placement is deterministic.

A repository never changes plots.

Example

Need for Commits

↓

Lot A14

Forever.

---

## Stage 6

Decoration

Populate

Trees

Street lights

Signs

Benches

Parking

Small props

Decoration density increases with progression.

---

# Repository Building Rules

Every repository owns

Exactly one building.

The building has

Identity.

History.

Evolution.

Buildings never merge.

Buildings never move.

---

# Landmark Selection

Some repositories become landmarks.

Criteria (conceptual)

* Long-term importance
* Project maturity
* Progression significance

Landmarks occupy premium locations.

---

# District Unlocks

Districts are never generated later.

They already exist.

Progression simply removes access restrictions.

Examples

Bridge opens.

Tunnel opens.

Gate unlocks.

The player discovers an already-existing district.

---

# Expansion Philosophy

Expansion should feel believable.

Wrong

New city appears overnight.

Correct

Previously inaccessible region becomes available.

---

# Building Evolution

Buildings evolve in place.

Example

```text
Level 1

Small Office

↓

Level 2

Modern Office

↓

Level 3

Corporate Building

↓

Level 4

Technology Campus

↓

Level 5

City Landmark
```

The footprint remains stable.

Visual richness increases.

---

# Construction Philosophy

Evolution should be visible.

Examples

Scaffolding

Construction cranes

Road barriers

Workers

Finished buildings

The player should feel that construction happened.

Not teleportation.

---

# Density Rules

Early game

Open space.

Small town.

Late game

Dense downtown.

More traffic.

More lighting.

More decoration.

Growth increases richness rather than clutter.

---

# Roads

Roads are generated first.

Buildings adapt to roads.

Never generate roads around buildings.

Hierarchy

Neighborhood

↓

Collector

↓

Avenue

↓

Highway

---

# Bridges

Bridges connect progression regions.

Bridges never exist without purpose.

Every bridge unlock should feel meaningful.

---

# Tunnels

Tunnels represent entering a new chapter.

The first drive through a newly opened tunnel should feel memorable.

---

# Coastline

The coastline is permanent.

Future gameplay

* Scenic drives
* Harbor
* Ferries
* Events

Version 1

Visual only.

---

# Mountains

Mountains provide

* Scenic driving
* Curved roads
* Elevation
* Tunnels
* Lookout points

Never place dense urban buildings here.

---

# Downtown

Downtown is always the visual centerpiece.

Repository landmarks naturally migrate here over time through upgrades, **not relocation**.

---

# Empty Space

Not every plot requires a building.

Empty areas improve readability.

Use

* Parks
* Parking lots
* Trees
* Lakes
* Plazas

---

# Visual Balance

Avoid

* Skyscrapers everywhere.
* Empty deserts.
* Uniform buildings.

Create rhythm.

Large.

Small.

Dense.

Open.

---

# Traffic Generation

Traffic depends on progression.

Early

Few vehicles.

Late

Busy roads.

Traffic never affects progression.

Traffic exists for immersion.

---

# World Evolution

The generator never changes terrain.

The evolution engine changes

Buildings

Road quality

Decoration

Lighting

Infrastructure

District accessibility

---

# Save Rules

Persist

* Building positions
* Levels
* Decorations
* Unlocks
* Construction Queue
* World Seed

Never save generated meshes.

Always regenerate visual meshes from persistent data.

---

# Deterministic Generation

Given

World Seed

*

Persistent Save

↓

The same world must always be reconstructed.

Determinism is mandatory.

---

# Performance Rules

Generate only visible chunks.

Use

LOD

GPU Instancing

Chunk Streaming

Object Pooling

Frustum Culling

Never generate the entire city at runtime if unnecessary.

---

# Forbidden Behaviors

Never

* Move repository buildings.
* Regenerate the city.
* Rearrange districts.
* Replace the road network.
* Delete landmarks.
* Spawn random skyscrapers.
* Create disconnected maps.

---

# AI Rules

Any AI modifying world generation must ensure:

✓ Existing saves remain valid.

✓ World identity is preserved.

✓ Repository locations never change.

✓ Construction appears believable.

✓ Roads remain readable.

✓ District identity remains consistent.

If a proposed change breaks persistence, reject the implementation.

---

# Acceptance Criteria

The generator is successful if:

* Two different players receive recognizably different worlds.
* The same player always receives the same world.
* Buildings evolve without moving.
* Progression never invalidates previous exploration.
* The city feels handcrafted despite procedural systems.
* Players develop emotional attachment to locations.

---

# Future Extensions

Future versions may introduce:

* Seasonal decorations
* Dynamic events
* Landmark customization
* Alternate architectural styles
* Community monuments
* Special districts

These additions must extend the existing world rather than replace it.

---

# Final Principle

Need for Commits should never feel like a random map generator.

It should feel like **a city that has quietly grown alongside the player's software engineering journey**, preserving every milestone while making tomorrow's world slightly richer than yesterday's.
