# SYSTEM_DESIGN.md

# Need for Commits

**Version:** 1.0

**Status:** Foundational

**Owner:** Engineering Team

---

# Purpose

This document defines the technical architecture of Need for Commits.

It specifies:

* System boundaries
* Service responsibilities
* Data flow
* Event flow
* Module ownership
* Dependency rules
* Background jobs
* Save pipeline
* Construction pipeline
* Multiplayer synchronization

This document is the engineering source of truth.

---

# Guiding Philosophy

The architecture should outlive Version 1.

Every system must be:

* Modular
* Replaceable
* Testable
* Observable
* Scalable

The game should be able to evolve for years without requiring architectural rewrites.

---

# High-Level System

```text
                GitHub
                   │
                   ▼
        GitHub Integration Service
                   │
                   ▼
          Activity Collection
                   │
                   ▼
          Session Analyzer
          ┌────────┴────────┐
          ▼                 ▼
   Developer XP      Build Points
          │                 │
          └────────┬────────┘
                   ▼
         Construction Engine
                   │
                   ▼
          Persistent World
                   │
                   ▼
        Multiplayer Game Server
                   │
                   ▼
        React Three Fiber Client
```

Every block owns exactly one responsibility.

---

# Core Services

## Authentication Service

Responsibilities

* GitHub OAuth
* Session creation
* Token refresh
* User identity
* Permission checks

Never performs gameplay calculations.

---

## GitHub Integration Service

Responsibilities

* Fetch GitHub activity
* Retry failed requests
* Cache responses
* Normalize GitHub data

Never modifies the world directly.

---

## Session Analyzer

Input

GitHub activity.

Output

One analyzed coding session.

Responsibilities

* Aggregate activity
* Evaluate session
* Produce progression inputs

Does not know rendering.

Does not know multiplayer.

---

## Progression Service

Responsibilities

* Developer XP
* Developer Level
* Build Points

No rendering.

No networking.

Pure gameplay logic.

---

## Construction Engine

Responsibilities

* Receive Build Points
* Update construction queue
* Complete projects
* Generate world changes

This service is the only system allowed to modify persistent world progression.

---

## World Service

Responsibilities

* World loading
* World saving
* District state
* Building state
* Unlock state

The World Service owns the world.

No other service modifies persistent world data directly.

---

## Multiplayer Service

Responsibilities

* Player connections
* Presence
* Position synchronization
* Session management
* Chat (future)

Never calculates progression.

Never talks to GitHub.

---

## Rendering Client

Responsibilities

* Visualize the world
* Input handling
* Camera
* Vehicle rendering
* Effects

Never calculates XP.

Never modifies progression.

---

# Module Dependency Rules

Allowed

```text
GitHub
    ↓
Session
    ↓
Progression
    ↓
Construction
    ↓
World
    ↓
Rendering
```

Forbidden

Rendering → GitHub

Rendering → Database

GitHub → Rendering

Construction → UI

UI → Database

Gameplay → Three.js

---

# Event-Driven Architecture

Systems communicate through events.

Examples

```text
SessionAnalyzed

↓

DeveloperXPGranted

↓

BuildPointsGranted

↓

ConstructionQueued

↓

ConstructionCompleted

↓

WorldUpdated
```

No service should directly call unrelated services if an event is sufficient.

---

# World Lifecycle

Player logs in.

↓

Authenticate.

↓

Load persistent world.

↓

Check for pending construction.

↓

Apply completed construction.

↓

Load world state.

↓

Spawn player.

↓

Join multiplayer session.

---

# Daily Progression Pipeline

```text
GitHub Activity

↓

Collect

↓

Analyze

↓

Award XP

↓

Generate Build Points

↓

Update Construction Queue

↓

Wait For Construction Cycle

↓

Modify World

↓

Persist Changes
```

The world changes only after the construction cycle.

---

# Construction Cycle

Runs independently.

Steps

1. Read pending construction.
2. Apply Build Points.
3. Complete eligible projects.
4. Unlock districts if requirements are met.
5. Save world.
6. Emit WorldUpdated event.

No player interaction required.

---

# Save System

Persistent entities

* Player
* World
* Buildings
* Roads
* Unlocks
* Construction Queue
* Developer Progress

Never regenerate a world after creation.

Always modify existing data.

---

# Multiplayer Flow

Player joins.

↓

Authenticate.

↓

Load host world.

↓

Spawn.

↓

Receive nearby entities.

↓

Begin synchronization.

The host owns progression.

Visitors own only runtime state.

---

# Networking Rules

Server authoritative.

Client prediction is allowed.

Server validation is mandatory.

Client never owns progression.

---

# Database Ownership

Each service owns its data.

Example

Authentication

* Users
* Sessions

Progression

* XP
* Levels

World

* Buildings
* Districts
* Unlocks

Avoid shared ownership.

---

# Background Jobs

Construction Cycle

GitHub Sync

Cleanup

Analytics

Retry Queue

These jobs must not block gameplay.

---

# Error Recovery

GitHub unavailable

↓

Keep previous data.

Retry later.

Database unavailable

↓

Reject writes safely.

Keep world unchanged.

Construction failure

↓

Retry.

Never corrupt world state.

---

# Scalability

Design assumptions

* Thousands of players
* Millions of repositories
* Persistent worlds
* Horizontal backend scaling

Never assume a single server.

---

# Logging

Every major event should be logged.

Examples

Player login

GitHub sync

Construction complete

World save

Multiplayer join

Unexpected errors

Logs must be structured.

---

# Configuration

Gameplay values must be configurable.

Never hardcode:

* XP thresholds
* Unlock requirements
* Building limits
* Construction timing

Use configuration files or database-driven values.

---

# Security

Never trust the client.

Never expose GitHub access tokens.

Validate every request.

Rate-limit sensitive endpoints.

Sanitize external data.

---

# Performance Targets

Frontend

* 60 FPS target
* Smooth camera
* Fast scene loading

Backend

* Low request latency
* Efficient world loading
* Background processing for expensive tasks

---

# AI Development Rules

Every AI engineer must:

* Respect module boundaries.
* Never bypass services.
* Never duplicate business logic.
* Write tests for gameplay code.
* Keep systems loosely coupled.
* Document assumptions.

When uncertain:

Stop.

Leave a TODO.

Do not invent architecture.

---

# Definition of Done

A subsystem is complete only if:

✓ Responsibilities are clearly defined.

✓ Dependencies are minimal.

✓ Tests exist.

✓ Documentation is updated.

✓ Logs are meaningful.

✓ Performance budget is respected.

✓ Security review passes.

✓ No architectural principles are violated.

---

# Architecture Invariants

These rules must never be broken.

1. GitHub is an input, never the gameplay engine.
2. Progression is server-side.
3. Rendering is presentation only.
4. Persistent worlds are never regenerated.
5. Services communicate through clear interfaces or events.
6. Every module has one primary responsibility.
7. No circular dependencies.
8. Background work never blocks gameplay.
9. AI agents follow documentation before code.
10. Simplicity is preferred over cleverness.

---

# Long-Term Goal

Need for Commits should evolve from Version 1 into a platform capable of supporting new gameplay systems, districts, vehicles, multiplayer modes, and world mechanics **without changing the core architecture**.

A developer joining the project years later should be able to understand the system from this document and confidently extend it without rewriting it.
