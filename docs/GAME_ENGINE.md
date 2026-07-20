# GAME_ENGINE.md

# Need for Commits

**Version:** 1.0

**Status:** Foundational

**Owner:** Core Engine Team

---

# Purpose

This document defines the internal game engine architecture for Need for Commits.

It specifies:

* Engine philosophy
* Game loop
* Engine subsystems
* Scene management
* Entity architecture
* Rendering pipeline
* Physics integration
* Asset streaming
* Camera system
* Audio architecture
* Performance budgets
* Plugin architecture

This document is the source of truth for all engine-level implementation.

---

# Engine Philosophy

The engine exists to serve gameplay.

The player should never notice the engine.

It should provide:

* Stable performance
* Predictable behavior
* Modular systems
* Easy extensibility

Every subsystem should have one clearly defined responsibility.

---

# Core Design Goals

The engine must:

* Maintain 60 FPS on target hardware.
* Support large persistent worlds.
* Stream assets seamlessly.
* Scale to future content.
* Remain framework-independent where possible.

---

# Engine Layers

```text id="eng001"
Input

↓

Game Logic

↓

Physics

↓

World Simulation

↓

Rendering

↓

Audio

↓

Presentation
```

Each layer communicates downward through defined interfaces.

---

# Game Loop

```text id="eng002"
Read Input

↓

Update Gameplay

↓

Physics Step

↓

World Update

↓

Animation Update

↓

Render Frame

↓

Present
```

The order must remain consistent.

---

# Fixed vs Variable Updates

## Fixed Update

Runs at a constant timestep.

Used for:

* Physics
* Collision
* Vehicle simulation

---

## Variable Update

Runs once per rendered frame.

Used for:

* Camera
* UI
* Visual effects
* Animation blending

Physics should never depend on frame rate.

---

# Engine Subsystems

The engine is divided into independent subsystems.

## Input System

Responsibilities:

* Keyboard
* Mouse
* Controller
* Input mapping
* Rebinding

---

## World System

Responsibilities:

* Chunk loading
* District state
* Road state
* Building management

---

## Vehicle System

Responsibilities:

* Vehicle spawning
* Driving mechanics
* Vehicle switching
* Physics integration

---

## Construction System

Responsibilities:

* Construction visuals
* Progress display
* Scaffolding
* Upgrade transitions

---

## Rendering System

Responsibilities:

* Scene rendering
* Lighting
* Shadows
* Materials
* Post-processing

---

## Audio System

Responsibilities:

* Music
* Ambient sounds
* Vehicle audio
* UI sounds
* Environmental effects

---

## Multiplayer System

Responsibilities:

* Remote entities
* Synchronization
* Interpolation
* Prediction support

---

## UI System

Responsibilities:

* HUD
* Menus
* Notifications
* Map
* Accessibility

---

# Entity Architecture

Need for Commits uses an **Entity-Component-System (ECS)-inspired** architecture.

Every game object consists of:

```text id="eng003"
Entity

↓

Components

↓

Systems
```

---

# Entity

An Entity is only an identifier.

Examples:

* Player
* Vehicle
* Building
* Traffic Car
* Tree

Entities contain no behavior.

---

# Components

Examples:

* Transform
* Render
* Physics
* Vehicle
* Audio
* Health (future)
* Construction
* Network
* Animation

Components store data only.

---

# Systems

Systems operate on entities with matching components.

Examples:

* VehicleSystem
* RenderSystem
* AudioSystem
* PhysicsSystem
* ConstructionSystem

Systems contain behavior.

---

# Scene Management

Scenes represent logical game states.

Examples:

* Main Menu
* Loading Screen
* Player World
* Multiplayer Session
* Settings

Scene transitions should be smooth and asynchronous.

---

# Chunk Streaming

The world is divided into chunks.

Chunks are:

* Loaded
* Updated
* Unloaded

based on player location.

Streaming must be invisible.

---

# Asset Pipeline

Asset categories:

* Models
* Textures
* Materials
* Audio
* Fonts
* Animations

Assets are loaded asynchronously whenever possible.

---

# Rendering Pipeline

```text id="eng004"
World

↓

Visible Entities

↓

Frustum Culling

↓

LOD Selection

↓

GPU Instancing

↓

Lighting

↓

Post Processing

↓

Frame Output
```

Rendering should avoid unnecessary draw calls.

---

# Lighting

Use physically based rendering where appropriate.

Lighting should support:

* Day
* Night
* Dynamic weather (future)

Performance takes priority over visual excess.

---

# Camera System

Supports:

* Third-person driving
* Free-look
* Smooth follow
* Collision avoidance

Future:

* Cinematic replay
* Photo mode

---

# Physics Integration

Physics engine:

Rapier

Responsibilities:

* Vehicle movement
* Collision
* Trigger zones

Physics is deterministic within server-authoritative constraints.

---

# Animation System

Supports:

* Vehicle suspension
* Wheel rotation
* Steering
* Character animations (future)

Animation state is independent of gameplay logic.

---

# Audio Architecture

Categories:

* Music
* Ambient
* Engine
* Tire
* UI
* Construction
* Environmental

Audio is event-driven.

---

# Input Architecture

Input Actions

Examples:

* Accelerate
* Brake
* Steer Left
* Steer Right
* Drift
* Interact
* Pause

Gameplay systems consume actions, not raw keyboard events.

---

# Update Order

Recommended order:

1. Input
2. Networking
3. Gameplay
4. Physics
5. Construction
6. Animation
7. Camera
8. Audio
9. Rendering
10. UI

This order should remain stable.

---

# Performance Budgets

Target:

Frame Time

<16.67 ms

World Loading

<2 seconds

Chunk Loading

Invisible to player

Memory usage should remain predictable.

---

# Plugin Architecture

Future systems should be implemented as plugins where practical.

Examples:

* Weather
* Clubs
* Economy
* Photo Mode
* Events

Plugins interact through public engine interfaces.

---

# Debug Tools

Provide:

* FPS counter
* Physics visualization
* Chunk viewer
* Network statistics
* Entity inspector
* Performance profiler

Developer tooling is a first-class feature.

---

# Error Handling

Subsystem failures should degrade gracefully.

Example:

Audio failure

↓

Continue gameplay.

Rendering issue

↓

Display fallback.

Avoid crashing the game whenever possible.

---

# Testing Strategy

Every subsystem requires:

* Unit tests
* Integration tests
* Performance benchmarks
* Stress tests

Regression tests should accompany engine changes.

---

# Engine Invariants

These rules never change.

1. Gameplay drives the engine—not the reverse.
2. Physics uses a fixed timestep.
3. Rendering is separate from gameplay logic.
4. ECS principles guide entity behavior.
5. Assets stream asynchronously.
6. Chunk loading is transparent.
7. Systems communicate through defined interfaces.
8. Plugins extend rather than modify the core.
9. Performance budgets are enforced.
10. Maintainability is preferred over premature optimization.

---

# Definition of Done

An engine feature is complete only if:

* Performance budget is respected.
* Tests pass.
* Documentation is updated.
* Public APIs are documented.
* Profiling shows acceptable impact.
* No subsystem boundaries are violated.

---

# Long-Term Vision

The engine should quietly power a living, evolving world where players spend years driving through cities shaped by their software engineering journey.

It should remain modular enough to support new gameplay systems, rendering improvements, multiplayer modes, and future platforms without requiring a complete rewrite.

The engine is not the product.

The engine exists to make **Need for Commits** feel effortless, immersive, and enduring.
