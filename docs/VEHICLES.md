# VEHICLES.md

# Need for Commits

**Version:** 1.0

**Status:** Foundational

**Owner:** Gameplay Engineering & Vehicle Design Team

---

# Purpose

This document defines every aspect of the vehicle system.

It specifies:

* Vehicle philosophy
* Vehicle classes
* Driving mechanics
* Handling
* Physics goals
* Unlock philosophy
* Vehicle progression
* Multiplayer behavior
* Customization
* AI extensibility

This document is the authoritative specification for vehicle gameplay.

---

# Vehicle Philosophy

Cars are not rewards.

Cars are not collectibles.

Cars are the player's primary way of interacting with the world.

Driving should always feel enjoyable, even when the player has no specific objective.

---

# Design Goals

Vehicles must:

* Feel responsive.
* Be easy to learn.
* Reward skill.
* Be fun at every speed.
* Support exploration.
* Support multiplayer.
* Work equally well with keyboard and controller.

---

# Driving Identity

Need for Commits is **arcade-first**.

It is **not** a hardcore simulator.

Target inspiration:

* Need for Speed
* Burnout Paradise
* Forza Horizon (arcade handling)

Realism should never reduce enjoyment.

---

# Core Gameplay Loop

```text id="veh001"
Spawn

↓

Drive

↓

Explore

↓

Discover

↓

Return

↓

World Evolves

↓

Drive Again
```

Driving is the glue between every gameplay system.

---

# Vehicle Ownership

Each player owns a personal garage.

The garage stores:

* Owned vehicles
* Active vehicle
* Cosmetic presets
* Mileage
* Statistics

Vehicles are persistent.

---

# Starter Vehicle

Every player begins with one reliable starter car.

Goals:

* Easy to control.
* Balanced handling.
* Competitive enough to enjoy.

The starter car should never feel disposable.

---

# Vehicle Classes

Initial classes:

* Compact
* Sedan
* Sports
* Muscle
* Supercar
* SUV
* Pickup

Future:

* Electric
* Hypercar
* Classic
* Off-road
* Utility

Each class emphasizes a different driving style rather than raw superiority.

---

# Vehicle Attributes

Each vehicle has:

* Top Speed
* Acceleration
* Braking
* Handling
* Stability
* Grip
* Weight

No single vehicle should dominate every scenario.

---

# Handling Philosophy

Handling should feel:

* Predictable
* Responsive
* Forgiving

Players should understand why a mistake happened.

---

# Steering

Requirements:

* Progressive steering
* Smooth transitions
* High-speed stability
* Responsive low-speed turning

Keyboard steering should receive appropriate smoothing.

---

# Braking

Braking should:

* Feel powerful.
* Reward timing.
* Support controlled corner entry.

---

# Drifting

Version 1:

Light arcade drifting.

Future versions may introduce advanced drift tuning.

Drifting should be fun but not mandatory.

---

# Vehicle Damage

Version 1:

Visual damage only.

No gameplay penalties.

Players should experiment without fear of permanently harming their cars.

---

# Collision

Vehicles collide with:

* Buildings
* Barriers
* Terrain
* Traffic
* Other players

Collision response should feel satisfying while avoiding frustration.

---

# Traffic

Traffic exists to make the city feel alive.

Traffic vehicles:

* Follow traffic rules.
* Yield when appropriate.
* Respawn outside player view.

Traffic should never intentionally block progression.

---

# Camera Modes

Supported:

* Third-person follow
* Chase camera
* Hood view (future)
* Cockpit view (future)

Third-person follow is the default experience.

---

# Vehicle Progression

Vehicles are unlocked through game progression.

Unlocks should celebrate milestones rather than encourage grinding.

Version 1 avoids arbitrary purchase systems.

---

# Customization

Visual customization only.

Examples:

* Paint
* Wheels
* License plate
* Decals
* Window tint

Gameplay performance remains unchanged.

Future updates may introduce additional cosmetic options.

---

# Vehicle Switching

Players may switch vehicles at:

* Garage
* Future service stations

Vehicle switching is not allowed while driving.

---

# Multiplayer

Each player drives their own active vehicle.

Vehicle state synchronized:

* Position
* Rotation
* Velocity
* Steering
* Brake
* Lights

Vehicle customization is visible to all nearby players.

---

# Audio

Every vehicle includes:

* Engine idle
* Acceleration
* Gear changes
* Tire noise
* Skid sounds
* Collision audio

Audio should reinforce speed and weight.

---

# Accessibility

Support:

* Automatic transmission
* Keyboard-friendly steering
* Controller remapping
* Sensitivity adjustments
* Camera shake toggle

Driving should remain enjoyable for a wide range of players.

---

# Performance

Vehicle simulation must support:

* Multiple nearby players
* Traffic
* Stable frame rates

Vehicle systems should be deterministic where practical.

---

# Future Extensions

Potential additions:

* Vehicle collections
* Convoys
* Seasonal cosmetics
* Limited-time skins
* Advanced tuning
* Replay mode
* Photo mode integration

These features should extend—not replace—the core driving experience.

---

# Vehicle Invariants

These rules never change.

1. Driving is the primary interaction with the world.
2. Arcade handling takes priority over simulation.
3. Vehicles support exploration first.
4. Visual customization never creates gameplay advantages.
5. The starter vehicle remains enjoyable.
6. Vehicle progression celebrates milestones rather than grind.
7. Multiplayer synchronization is server authoritative.
8. Damage is cosmetic in Version 1.
9. Accessibility is considered from the beginning.
10. Fun is always more important than realism.

---

# Definition of Done

A vehicle feature is complete only if:

* Handling meets responsiveness goals.
* Multiplayer synchronization is stable.
* Performance budgets are respected.
* Audio and visual feedback are implemented.
* Accessibility options are available.
* Documentation is updated.
* Tests pass.

---

# Long-Term Vision

Players should remember their favorite car the same way they remember their favorite repository or district.

A vehicle should become part of a player's identity.

When someone sees a familiar car pull into their world, they should immediately know who has arrived.

Driving should transform movement into an experience worth repeating—even when there is no destination.
