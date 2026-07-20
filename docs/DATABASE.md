# DATABASE.md

# Need for Commits

**Version:** 1.0

**Status:** Foundational

**Owner:** Backend Engineering Team

---

# Purpose

This document defines the persistent data model for Need for Commits.

It specifies:

* Database philosophy
* Entity relationships
* Table ownership
* Primary keys
* Foreign keys
* Indexing strategy
* Versioning
* Migration rules
* Performance guidelines

This document is the single source of truth for database design.

---

# Database Philosophy

The database stores **truth**.

It does **not** store rendered objects.

It does **not** store temporary runtime state.

It stores only persistent gameplay information.

The client reconstructs the world from this persistent state.

---

# Database Technology

Primary Database

* PostgreSQL

Future Additions

* Redis (Caching)
* Object Storage (Assets)
* Analytics Warehouse

---

# Design Principles

The schema must be:

* Normalized
* Predictable
* Extensible
* Versioned
* Auditable

Avoid premature denormalization.

---

# Core Entities

The system revolves around six core domains.

```text id="m2k7ya"
Player
   │
   ├────────► GitHub Account
   │
   ├────────► Developer Progress
   │
   ├────────► World
   │              │
   │              ├────► District
   │              ├────► Building
   │              ├────► Road
   │              └────► Construction Queue
   │
   └────────► Session History
```

---

# Primary Tables

## players

Stores player identity.

Fields

* id (UUID)
* username
* display_name
* avatar_url
* created_at
* updated_at

---

## github_accounts

Stores GitHub integration.

Fields

* id
* player_id
* github_user_id
* username
* oauth_reference
* connected_at

Never store raw OAuth tokens unencrypted.

---

## developer_progress

Stores long-term progression.

Fields

* player_id
* developer_level
* developer_xp
* build_points
* lifetime_sessions
* total_projects
* updated_at

---

## worlds

One row per player world.

Fields

* id
* player_id
* world_seed
* current_version
* created_at

World seed never changes.

---

## districts

Stores district state.

Fields

* id
* world_id
* district_type
* unlocked
* unlock_time

---

## buildings

Stores repository buildings.

Fields

* id
* world_id
* repository_id
* plot_id
* building_level
* construction_state

Position never changes after creation.

---

## repositories

Stores tracked repositories.

Fields

* id
* player_id
* github_repository_id
* name
* visibility
* created_at

Repository identity is permanent.

---

## roads

Stores persistent road upgrades.

Fields

* id
* world_id
* road_type
* upgrade_level

Road geometry is generated.

Only progression is persisted.

---

## construction_queue

Stores pending construction.

Fields

* id
* world_id
* project_type
* target_entity
* required_points
* current_points
* status

---

## sessions

Stores analyzed coding sessions.

Fields

* id
* player_id
* start_time
* end_time
* quality_score
* processed_at

---

## achievements (Future)

Stores unlocked achievements.

Not Version 1.

---

# Relationships

```text id="j3ptxv"
Player

↓

World

↓

Districts

↓

Buildings

↓

Construction Queue
```

Repositories belong to Players.

Buildings reference Repositories.

---

# Foreign Keys

Every relationship uses UUID foreign keys.

Cascade deletes are **restricted**.

Deleting a player requires explicit cleanup.

---

# Repository Identity

Each repository receives one internal identifier.

GitHub repository rename

↓

Internal ID remains unchanged.

The building never loses identity.

---

# Construction Persistence

Construction survives:

* Logout
* Server restart
* Deployment
* Database failover

Construction state is durable.

---

# Save Philosophy

Persist:

* Unlocks
* Progress
* Buildings
* Construction
* World metadata

Do NOT persist:

* Physics state
* Camera
* Vehicle velocity
* Temporary particles

---

# Indexing Strategy

Index:

* player_id
* world_id
* github_repository_id
* construction status
* session timestamps

Composite indexes should be added only after measuring performance.

---

# Versioning

Every world stores:

```text id="d6oypj"
world_version
```

Purpose

* Future migrations
* Save compatibility
* Backward support

---

# Migration Rules

Database migrations must be:

* Incremental
* Reversible
* Tested
* Version controlled

Never edit old migrations.

Always create new ones.

---

# Soft Deletes

Gameplay data should rarely be deleted.

Prefer

* archived_at
* inactive
* hidden

instead of permanent deletion.

---

# Auditability

Important changes should be traceable.

Examples

* World creation
* GitHub reconnect
* Level unlock
* Construction completion

---

# Backup Strategy

Daily backups.

Point-in-time recovery.

Automated verification.

Recovery should be tested regularly.

---

# Performance Targets

Queries should prioritize:

* World loading
* Session analysis
* Construction updates
* Multiplayer joins

Avoid N+1 query patterns.

---

# Security

Encrypt sensitive credentials.

Use prepared statements.

Validate all input.

Apply least-privilege database access.

---

# AI Development Rules

AI-generated schema changes must:

* Preserve existing data.
* Include migrations.
* Document new tables.
* Add indexes only when justified.
* Avoid breaking compatibility.

---

# Database Invariants

These rules never change.

1. One player owns one persistent world.
2. World seed is immutable.
3. Repository identity is permanent.
4. Buildings never change plots.
5. Construction is durable.
6. Gameplay state is separate from runtime state.
7. UUIDs are used for primary entities.
8. Every schema change requires a migration.
9. Backward compatibility is preferred.
10. Persistent data must survive application restarts.

---

# Definition of Done

A database feature is complete only if:

* Schema exists.
* Migration exists.
* Foreign keys are correct.
* Indexes are justified.
* Tests pass.
* Documentation is updated.
* Performance has been reviewed.
* Existing worlds remain compatible.

---

# Long-Term Vision

The database should support millions of players, persistent worlds, and years of progression without requiring disruptive redesigns.

Persistence is not just storage—it is the foundation of every player's history.

Every building, district, and milestone should remain part of that history for the lifetime of the game.
