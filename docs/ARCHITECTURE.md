# ARCHITECTURE.md

# Need for Commits

**Version:** 1.0

**Status:** Foundational

**Owner:** Platform Engineering

---

# Purpose

This document defines the software architecture of Need for Commits.

Unlike `SYSTEM_DESIGN.md`, which explains **how systems communicate**, this document defines:

* Repository structure
* Code organization
* Technology stack
* Coding standards
* Shared packages
* Dependency rules
* Build system
* Configuration
* CI/CD philosophy

This document is the source of truth for how the codebase should be organized.

---

# Architecture Philosophy

The architecture must prioritize:

* Maintainability
* Scalability
* Testability
* Readability
* Predictability
* AI-assisted development

Every engineer—or AI agent—should be able to locate code without guessing.

---

# Guiding Principles

1. One responsibility per module.
2. Favor composition over inheritance.
3. Prefer explicit code over clever abstractions.
4. Keep business logic independent of frameworks.
5. Never mix rendering with gameplay logic.
6. Shared code belongs in shared packages.
7. Documentation evolves with implementation.

---

# Technology Stack

## Frontend

* React
* TypeScript
* React Three Fiber
* Three.js
* Rapier Physics
* Zustand (state management)
* React Router

---

## Backend

* Node.js
* TypeScript
* Fastify (preferred)
* WebSocket
* GitHub API
* Background Workers

---

## Database

* PostgreSQL

---

## Cache

* Redis

---

## Authentication

* GitHub OAuth

---

## Infrastructure

* Docker
* GitHub Actions
* Object Storage (future)
* CDN (future)

---

# Monorepo Structure

```text id="t2vhrk"
need-for-commits/

├── apps/
│   ├── client/
│   ├── server/
│   ├── worker/
│   └── admin/
│
├── packages/
│   ├── ui/
│   ├── game-engine/
│   ├── world/
│   ├── progression/
│   ├── github/
│   ├── networking/
│   ├── config/
│   ├── shared/
│   ├── assets/
│   └── types/
│
├── docs/
├── scripts/
├── tools/
├── tests/
└── infrastructure/
```

Applications are deployment targets.

Packages contain reusable logic.

---

# Package Responsibilities

## ui

Reusable React components.

No gameplay logic.

---

## world

World simulation.

Roads.

Districts.

Buildings.

Construction state.

---

## progression

Developer XP.

Build Points.

Unlock logic.

Construction calculations.

---

## github

GitHub API integration.

OAuth.

Repository sync.

Activity normalization.

---

## networking

WebSocket protocol.

Packet serialization.

Connection management.

---

## shared

Utilities.

Constants.

Validation.

Formatting.

Logging helpers.

---

## config

Application configuration.

Feature flags.

Environment parsing.

Gameplay tuning.

---

## assets

Static assets.

Models.

Textures.

Audio.

Fonts.

---

## types

Shared TypeScript types.

Enums.

Interfaces.

Domain models.

---

# Client Architecture

```text id="d6n4cm"
App

↓

Router

↓

Game Scene

↓

Systems

↓

Entities

↓

Rendering
```

Rendering never owns business logic.

---

# Backend Architecture

```text id="o8j2pw"
API

↓

Services

↓

Domain Logic

↓

Repositories

↓

Database
```

Controllers stay thin.

Business logic lives in services.

---

# Domain Layer

Contains:

* Progression
* World
* Construction
* Multiplayer
* Sessions

No framework-specific code.

The domain layer should be portable.

---

# Repository Pattern

Database access belongs only in repositories.

Example

```text id="cg9mkw"
PlayerRepository

WorldRepository

ConstructionRepository

SessionRepository
```

Services never write SQL directly.

---

# Configuration

All configurable values belong outside source code.

Examples

* XP thresholds
* Construction timing
* Feature flags
* WebSocket limits
* Spawn rates

Configuration must support different environments.

---

# Dependency Rules

Allowed

```text id="r2jfxu"
UI

↓

Services

↓

Repositories

↓

Database
```

Forbidden

Database → UI

UI → SQL

World → GitHub API

Rendering → PostgreSQL

---

# State Management

Client state categories:

## UI State

Menus.

Dialogs.

Notifications.

---

## Session State

Authentication.

Current player.

Connection.

---

## World State

Loaded chunks.

Buildings.

Roads.

Entities.

---

## Gameplay State

Vehicle.

Camera.

Race state.

Construction animations.

Each category remains isolated.

---

# Asset Organization

```text id="h1lv8r"
assets/

models/

textures/

materials/

audio/

music/

fonts/

icons/

animations/
```

Avoid mixing asset types.

---

# Coding Standards

Use:

* TypeScript strict mode
* ESLint
* Prettier

Naming:

* PascalCase for components/classes.
* camelCase for variables/functions.
* UPPER_SNAKE_CASE for constants.

Avoid abbreviations unless universally understood.

---

# Error Handling

Never silently ignore errors.

Every unexpected error should:

* Be logged.
* Include context.
* Preserve user progress.
* Fail safely.

---

# Logging

Levels

* Debug
* Info
* Warning
* Error
* Critical

Logs should be structured and searchable.

---

# Testing Strategy

## Unit Tests

Business logic.

Progression.

Construction.

Utilities.

---

## Integration Tests

API.

Database.

GitHub integration.

---

## End-to-End Tests

Authentication.

World loading.

Construction cycle.

Multiplayer join flow.

---

# Build Pipeline

Every commit should execute:

1. Install dependencies.
2. Type checking.
3. Linting.
4. Unit tests.
5. Integration tests.
6. Production build.

Deployment occurs only after all checks pass.

---

# CI/CD Philosophy

Automate everything repeatable.

Manual work should be minimized.

Human review remains essential for architecture and gameplay decisions.

---

# Documentation Rules

Every package must contain:

* README
* Public API documentation
* Architecture notes (if complex)

Major design changes require documentation updates in the same pull request.

---

# Security Guidelines

Never expose:

* GitHub access tokens
* Internal API keys
* Database credentials
* Session secrets

Validate all external input.

Apply rate limiting to public endpoints.

---

# Performance Philosophy

Optimize only after measuring.

Premature optimization is discouraged.

Critical paths:

* World loading
* Rendering
* Multiplayer synchronization
* Construction updates

---

# AI Development Guidelines

AI-generated code must:

* Follow folder structure.
* Respect module boundaries.
* Reuse existing packages.
* Avoid duplicate implementations.
* Include documentation when introducing new public APIs.

AI should prefer extending existing systems over creating parallel ones.

---

# Architecture Invariants

These rules must never be violated.

1. One monorepo.
2. Clear package ownership.
3. Business logic independent of frameworks.
4. Thin controllers.
5. Repository pattern for persistence.
6. Shared types in one location.
7. No circular dependencies.
8. Documentation accompanies architecture.
9. Services communicate through defined interfaces.
10. Simplicity is preferred over unnecessary abstraction.

---

# Definition of Done

A feature is complete only when:

* Code is merged.
* Tests pass.
* Documentation is updated.
* Performance budget is respected.
* Security review passes.
* Logging is implemented.
* Public APIs are documented.
* No architectural rules are broken.

---

# Long-Term Vision

The codebase should remain understandable after years of development.

A new engineer—or an AI coding agent—should be able to navigate the repository, identify ownership, understand dependencies, and contribute confidently without restructuring the project.

The architecture should support the evolution of Need for Commits into a long-lived multiplayer platform while preserving consistency, maintainability, and engineering quality.
