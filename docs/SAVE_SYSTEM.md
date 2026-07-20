# SAVE_SYSTEM.md

# Need for Commits

**Version:** 1.0

**Status:** Foundational

**Owner:** Core Engine Team

---

# Purpose

This document defines how Need for Commits persists player progression and world state.

It specifies:

* Save architecture
* Persistent data model
* World serialization
* Save lifecycle
* Autosave strategy
* Versioning
* Migration
* Backup & recovery
* Corruption handling
* Performance requirements

This document is the authoritative source for save management.

---

# Design Philosophy

The save system exists to preserve a player's journey.

A player's world is their history.

Every building.

Every district.

Every unlocked bridge.

Every construction project.

Every milestone.

Must survive updates, crashes, and years of gameplay.

---

# Core Principles

The save system must be:

* Reliable
* Atomic
* Versioned
* Recoverable
* Backward compatible
* Platform independent
* Deterministic

---

# Persistent Philosophy

Save only meaningful information.

Do **not** save everything.

Instead:

Save the minimum persistent state required to reconstruct the world.

---

# High-Level Architecture

```text id="save001"
Gameplay

↓

World State

↓

Serializer

↓

Database

↓

Restore

↓

World Reconstruction
```

The renderer never owns saved data.

---

# Save Categories

## Player Data

* Profile
* Preferences
* Statistics
* Progression

---

## World Data

* World seed
* District unlocks
* Buildings
* Roads
* Construction queue

---

## Repository Data

* Repository identity
* Building assignment
* Repository metadata

---

## Construction Data

* Current progress
* Pending projects
* Completed history

---

## Settings

* Graphics
* Audio
* Controls
* Accessibility

Settings are independent from gameplay progression.

---

# Runtime vs Persistent

Persistent

* Buildings
* Roads
* Districts
* Unlocks
* Developer XP

Runtime

* Vehicle speed
* Camera angle
* Physics state
* Temporary particles
* UI windows

Runtime state is reconstructed.

---

# Save Lifecycle

```text id="save002"
Player Action

↓

World Changes

↓

Save Queue

↓

Validation

↓

Database Write

↓

Confirmation
```

---

# Autosave Strategy

Autosave occurs after important events.

Examples

* Construction completed
* District unlocked
* Repository upgraded
* Player settings changed

Avoid saving every frame.

---

# Manual Save

Not required.

Need for Commits uses continuous persistence.

Players should never lose meaningful progress.

---

# Save Triggers

Trigger saves after:

* Login completion
* Construction cycle
* Progression update
* GitHub synchronization
* World unlock
* Settings update

---

# Save Queue

All save operations enter a queue.

Benefits:

* Prevent duplicate writes
* Batch operations
* Improve database performance

---

# Atomic Saves

Every save operation must be atomic.

Either:

Everything succeeds.

Or:

Nothing changes.

Partial saves are unacceptable.

---

# Serialization

Persistent objects are converted into portable data structures.

Never serialize:

* GPU objects
* Physics engine state
* Render components
* Temporary caches

---

# World Reconstruction

When loading:

```text id="save003"
Load Save

↓

Validate Version

↓

Load World Seed

↓

Generate Base World

↓

Apply Persistent Changes

↓

Spawn Runtime Objects
```

The base world comes from deterministic generation.

The save contains only evolution.

---

# Save Versioning

Every world stores:

```text id="save004"
save_version
```

Purpose:

* Compatibility
* Future upgrades
* Migrations

---

# Migration

When loading an older save:

1. Detect version.
2. Apply migrations sequentially.
3. Validate result.
4. Persist upgraded save.

Old saves should remain playable whenever practical.

---

# Backup Strategy

Automatic backups:

* Before major migrations
* Before destructive operations
* Scheduled snapshots

Backups should be encrypted and verified.

---

# Corruption Detection

Detect:

* Missing references
* Invalid versions
* Broken foreign keys
* Inconsistent progression

Never silently ignore corruption.

---

# Recovery Strategy

If corruption is detected:

1. Attempt repair.
2. Restore latest valid backup.
3. Notify player if recovery is incomplete.

Never overwrite the last known good state.

---

# World Identity

The following never change:

* World ID
* World Seed
* Repository building plots
* Landmark identity

Evolution modifies the world.

Identity remains constant.

---

# Save Frequency

Prioritize meaningful events over time intervals.

Example:

Good

Construction completes → Save

Poor

Save every 5 seconds regardless of changes

---

# Offline Support

If the player temporarily loses connectivity:

* Queue pending operations
* Resume synchronization when possible

Never discard local progress without validation.

---

# Database Transactions

Every save operation runs inside a transaction.

If any step fails:

Rollback.

Maintain consistency.

---

# Compression

Large payloads may be compressed before storage.

Compression must be transparent to gameplay systems.

---

# Performance Targets

Target save latency:

<100 ms

Large world reconstruction:

<2 seconds

Autosave should never visibly interrupt gameplay.

---

# Security

Protect:

* Player identity
* Save integrity
* Progression values

Never allow clients to directly modify persistent progression.

All saves are validated server-side.

---

# Monitoring

Track:

* Save duration
* Save failures
* Migration success
* Recovery attempts
* Backup health

Metrics should trigger alerts when thresholds are exceeded.

---

# Testing Requirements

The save system must pass:

* Load/save round-trip tests
* Migration tests
* Corruption recovery tests
* Backup restore tests
* Long-duration persistence tests

---

# Future Extensions

Potential additions:

* Cloud save redundancy
* Cross-device continuation
* Replay snapshots
* Historical world timelines

These features must build on the same persistence model.

---

# Save System Invariants

These rules never change.

1. Player history is never intentionally lost.
2. World identity is permanent.
3. Saves are atomic.
4. Runtime state is not persisted.
5. Every save is versioned.
6. Migrations are incremental.
7. Autosaves prioritize meaningful events.
8. Recovery is preferred over reset.
9. Clients never directly write persistent progression.
10. Persistent worlds survive updates and restarts.

---

# Definition of Done

A save-related feature is complete only if:

* Persistent data is correctly serialized.
* Reconstruction reproduces the expected world.
* Transactions are atomic.
* Version compatibility is maintained.
* Backup and recovery are tested.
* Documentation is updated.
* Performance targets are met.
* Security review passes.

---

# Long-Term Vision

The save system should be invisible to players.

Years after creating their world, a player should be able to log in and find every meaningful achievement exactly where they left it.

The save system is not merely a storage mechanism—it is the guardian of every developer's journey through Need for Commits.
