# NETWORKING.md

# Need for Commits

**Version:** 1.0

**Status:** Foundational

**Owner:** Multiplayer Engineering Team

---

# Purpose

This document defines the multiplayer networking architecture for Need for Commits.

It specifies:

* Client-server architecture
* Host World model
* Connection lifecycle
* Entity synchronization
* Vehicle synchronization
* Prediction & reconciliation
* Interest management
* Bandwidth optimization
* Scalability
* Security

This document is the source of truth for all multiplayer implementation.

---

# Design Goals

The networking system must:

* Feel responsive.
* Be server authoritative.
* Scale to thousands of concurrent players.
* Prevent cheating.
* Minimize bandwidth usage.
* Keep worlds persistent.
* Support future multiplayer modes.

---

# Multiplayer Philosophy

Need for Commits is **not** an MMO.

It is a **persistent social multiplayer game**.

The player's world is the primary experience.

Friends visit that world.

The world belongs to the host.

---

# Multiplayer Model

Every player owns:

* One persistent world
* One developer profile
* One progression timeline

Visitors temporarily join the host's world.

Visitors never permanently modify host progression.

---

# High-Level Architecture

```text id="net001"
          Client A
             │
             │
     ┌───────▼────────┐
     │ Game Server    │
     └───────▲────────┘
             │
      Client B
             │
      Client C
```

The server is always authoritative.

Clients never trust each other directly.

---

# Connection Lifecycle

```text id="net002"
Launch Game

↓

Authenticate

↓

Connect WebSocket

↓

Validate Session

↓

Load World

↓

Spawn Player

↓

Begin Synchronization
```

---

# Host World

Each multiplayer session has:

* One Host
* Zero or more Visitors

Host controls:

* World progression
* Construction state
* District unlocks
* Persistent environment

Visitors control:

* Their own vehicle
* Their own avatar
* Temporary interactions

---

# Server Authority

The server owns:

* Player positions
* Vehicle state
* World state
* Collision validation
* Multiplayer events
* Construction updates

Clients render.

Servers decide.

---

# Entity Types

Persistent Entities

* Buildings
* Roads
* Districts
* Landmarks

Runtime Entities

* Players
* Vehicles
* Effects
* Temporary objects

Persistent entities are loaded from the database.

Runtime entities exist only during active sessions.

---

# Player Synchronization

The server synchronizes:

* Position
* Rotation
* Velocity
* Current vehicle
* Animation state
* Connection status

Client interpolation smooths movement.

---

# Vehicle Synchronization

Vehicles synchronize:

* Position
* Rotation
* Speed
* Steering angle
* Acceleration
* Brake state

The server validates impossible movement.

---

# Client Prediction

Clients immediately simulate local input.

Example:

Player presses accelerate.

↓

Client predicts movement.

↓

Server validates.

↓

Correction applied if necessary.

This minimizes perceived latency.

---

# Server Reconciliation

If the server detects divergence:

1. Send authoritative state.
2. Client rewinds.
3. Reapply unacknowledged inputs.
4. Continue simulation.

Corrections should be subtle.

---

# Tick Rate

Recommended:

Simulation

20–30 ticks/sec

Network Updates

10–20 packets/sec

Rendering

60+ FPS

Rendering frequency should remain independent from networking frequency.

---

# Interest Management

Players receive updates only for nearby entities.

Example

```text id="net003"
Player

↓

Nearby Vehicles

↓

Nearby Players

↓

Nearby Effects
```

Distant entities are ignored or heavily simplified.

---

# Chunk-Based Streaming

The world is divided into chunks.

Only nearby chunks are synchronized.

Benefits:

* Lower bandwidth
* Faster loading
* Better scalability

---

# Level of Detail (Networking)

Nearby

High update frequency.

Far away

Reduced frequency.

Out of range

No updates.

---

# Event Synchronization

Examples:

* Player joined
* Player left
* Construction completed
* District unlocked
* Race started (future)

Events are reliable.

Continuous movement uses unreliable updates where appropriate.

---

# Packet Categories

Reliable

* Authentication
* World updates
* Construction
* Chat (future)

Unreliable

* Position
* Rotation
* Vehicle steering
* Camera direction

---

# Latency Handling

Target latency:

<100 ms

Acceptable:

100–200 ms

Graceful degradation above 200 ms.

Never disconnect solely due to moderate latency.

---

# Bandwidth Optimization

Techniques:

* Delta compression
* Quantized positions
* Packet batching
* Update throttling
* Entity prioritization

Only send changes.

Never resend unchanged state.

---

# Join Flow

```text id="net004"
Visitor

↓

Request Join

↓

Authenticate

↓

Load Host World

↓

Download Snapshot

↓

Spawn

↓

Receive Live Updates
```

---

# World Snapshot

When joining:

Receive:

* Districts
* Buildings
* Roads
* Unlocks
* Active players

The snapshot establishes the initial world state before realtime updates begin.

---

# Disconnect Handling

If a visitor disconnects:

* Remove runtime entity.
* Preserve host world.
* Notify nearby players.

If the host disconnects:

End multiplayer session.

Visitors return to menus or their own worlds.

---

# Cheat Prevention

Never trust:

* Position updates
* Speed
* Collision results
* Progression values
* XP values

Validate everything server-side.

---

# Security

Use:

* Encrypted transport (TLS)
* Authenticated sessions
* Signed JWTs
* Rate limiting
* Input validation

Reject malformed packets.

---

# Error Recovery

Temporary packet loss:

Interpolate.

Short disconnect:

Attempt reconnection.

Server restart:

Restore persistent world.

Runtime entities respawn.

---

# Scalability

Networking should support:

* Thousands of concurrent sessions
* Independent host worlds
* Horizontal scaling
* Stateless game gateways where possible

Persistent data remains in backend services.

---

# Monitoring

Track:

* Latency
* Packet loss
* Tick duration
* Active sessions
* Disconnect rate
* Average bandwidth

These metrics guide optimization.

---

# Future Multiplayer Features

Reserved for later versions:

* Clubs
* Convoys
* Cooperative events
* Time trials
* World showcases
* Live tournaments

The networking architecture must support these without fundamental redesign.

---

# Networking Invariants

These rules never change.

1. Server authoritative.
2. Host owns persistent world.
3. Visitors cannot permanently modify host progression.
4. Clients predict; servers validate.
5. Only nearby entities synchronize.
6. World snapshots precede realtime updates.
7. Reliable events are separated from continuous state updates.
8. Security is enforced server-side.
9. Runtime state is distinct from persistent state.
10. Multiplayer never compromises world persistence.

---

# Definition of Done

A networking feature is complete only if:

* Synchronization is deterministic.
* Security is reviewed.
* Packet size is measured.
* Latency tested.
* Reconnection handled.
* Documentation updated.
* Performance targets met.
* Server authority preserved.

---

# Long-Term Vision

The networking layer should make multiplayer feel effortless.

Players should simply invite friends, join each other's worlds, drive together, admire evolving cities, and continue their software journeys—without thinking about packets, latency, or synchronization.

The best networking system is one players never notice because it quietly delivers a smooth, secure, and reliable shared experience.
