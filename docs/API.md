# API.md

# Need for Commits

**Version:** 1.0

**Status:** Foundational

**Owner:** Backend Platform Team

---

# Purpose

This document defines the public API contract between the client, backend services, and external integrations.

It specifies:

* REST API conventions
* Authentication
* Authorization
* Request/response formats
* Error handling
* Versioning
* Rate limiting
* WebSocket integration
* API lifecycle

The API is the contract between the frontend and backend. Breaking changes must be carefully managed.

---

# Design Principles

The API must be:

* Predictable
* Versioned
* Stateless (except authenticated sessions)
* Secure
* Consistent
* Backward compatible where practical

---

# Base URL

```text
https://api.needforcommits.com/v1
```

Local Development

```text
http://localhost:3000/api/v1
```

---

# Authentication

Authentication uses GitHub OAuth.

Flow

```text id="gq2jfr"
Client

↓

GitHub OAuth

↓

Backend Callback

↓

JWT Session

↓

Authenticated Requests
```

The frontend never directly accesses privileged GitHub resources.

---

# Authorization

Every authenticated request contains:

```text
Authorization: Bearer <JWT>
```

Server validates:

* Signature
* Expiration
* Player identity
* Permissions

---

# API Versioning

All endpoints are versioned.

Example

```text
/api/v1/world
```

Breaking changes require a new version.

---

# Content Type

All requests and responses use JSON.

```text
Content-Type: application/json
```

---

# Response Format

Successful responses

```json
{
  "success": true,
  "data": {}
}
```

Error responses

```json
{
  "success": false,
  "error": {
    "code": "WORLD_NOT_FOUND",
    "message": "World could not be loaded."
  }
}
```

---

# Authentication Endpoints

## Start Login

```
GET /auth/github
```

Redirects player to GitHub OAuth.

---

## OAuth Callback

```
GET /auth/github/callback
```

Creates player session.

Returns JWT.

---

## Logout

```
POST /auth/logout
```

Invalidates current session.

---

## Current Player

```
GET /me
```

Returns:

* Player profile
* Developer level
* Avatar
* Connected GitHub account

---

# Player Endpoints

## Get Profile

```
GET /players/{id}
```

Returns public player profile.

---

## Update Preferences

```
PATCH /players/me/preferences
```

Updates settings such as:

* Graphics
* Audio
* Accessibility

Gameplay progression cannot be modified here.

---

# World Endpoints

## Load World

```
GET /world
```

Returns

* World metadata
* Districts
* Buildings
* Unlocks
* World version

---

## World Summary

```
GET /world/summary
```

Lightweight endpoint for menus.

---

## World Statistics

```
GET /world/stats
```

Returns:

* Buildings
* District count
* Construction progress
* Developer level

---

# Repository Endpoints

## List Repositories

```
GET /repositories
```

Returns synchronized repositories.

---

## Repository Details

```
GET /repositories/{id}
```

Returns:

* Metadata
* Building assignment
* Repository history

---

## Trigger Sync

```
POST /repositories/sync
```

Queues background synchronization.

Returns immediately.

---

# Progression Endpoints

## Developer Progress

```
GET /progression
```

Returns:

* XP
* Level
* Build Points
* Lifetime sessions

---

## Construction Queue

```
GET /construction
```

Returns active projects.

---

## Construction History

```
GET /construction/history
```

Returns completed construction events.

---

# Multiplayer Endpoints

## Active Worlds

```
GET /multiplayer/worlds
```

Returns joinable friend worlds.

---

## Invite Friend

```
POST /multiplayer/invite
```

Creates invitation.

---

## Join World

```
POST /multiplayer/join
```

Returns:

* Connection token
* Host endpoint
* Session ID

---

# Session Endpoints

## Session History

```
GET /sessions
```

Returns analyzed coding sessions.

---

## Session Details

```
GET /sessions/{id}
```

Returns detailed session analysis.

---

# Health Endpoints

## Health

```
GET /health
```

Returns service status.

---

## Version

```
GET /version
```

Returns API version.

---

# Administrative Endpoints

Not publicly accessible.

Protected by elevated authorization.

Examples

* Maintenance
* Feature flags
* Background jobs
* Analytics

---

# WebSocket

Realtime gameplay uses WebSocket.

REST manages persistent data.

WebSocket manages live gameplay.

---

# WebSocket Connection

```
wss://api.needforcommits.com/game
```

Authentication occurs immediately after connection.

---

# WebSocket Events

Client →

* Authenticate
* MoveVehicle
* JoinWorld
* LeaveWorld
* ChatMessage (future)

Server →

* PlayerJoined
* PlayerLeft
* WorldUpdated
* ConstructionCompleted
* VehiclePosition
* DistrictUnlocked

---

# HTTP Status Codes

200

Success

201

Created

204

No Content

400

Bad Request

401

Unauthorized

403

Forbidden

404

Not Found

409

Conflict

429

Rate Limited

500

Internal Server Error

503

Service Unavailable

---

# Error Codes

Examples

```
INVALID_SESSION

WORLD_NOT_FOUND

PLAYER_NOT_FOUND

GITHUB_SYNC_FAILED

RATE_LIMIT_EXCEEDED

CONSTRUCTION_PENDING

UNAUTHORIZED
```

Error codes remain stable across versions.

---

# Pagination

Large collections use cursor pagination.

Response

```json
{
  "items": [],
  "nextCursor": "abc123"
}
```

Avoid offset pagination for large datasets.

---

# Rate Limiting

Examples

Authentication

Low frequency.

GitHub Sync

Strictly limited.

Profile

Moderate.

World loading

Protected from abuse.

---

# Idempotency

Safe retries are required for:

* OAuth callback handling
* Construction jobs
* Repository synchronization

Clients may retry failed requests without duplicating gameplay effects.

---

# Validation

Every request validates:

* Authentication
* Authorization
* Payload schema
* Resource ownership

Invalid requests never reach business logic.

---

# Security

Never expose:

* GitHub OAuth tokens
* Internal database IDs
* Server secrets

Sanitize all input.

Escape all output where appropriate.

Apply HTTPS everywhere.

---

# Performance Goals

Typical API latency

Target

<100 ms

World loading

Target

<500 ms

Heavy processing should occur in background workers.

---

# Logging

Every request should log:

* Request ID
* Player ID
* Endpoint
* Duration
* Status code

Sensitive information must never be logged.

---

# Deprecation Policy

Deprecated endpoints remain available for one major version before removal.

Clients receive warning headers before retirement.

---

# API Invariants

These rules never change.

1. Every endpoint is versioned.
2. Authentication uses GitHub OAuth.
3. REST manages persistent state.
4. WebSocket manages realtime gameplay.
5. Responses use a consistent structure.
6. Breaking changes require a new API version.
7. Error codes remain stable.
8. Authorization is validated server-side.
9. Sensitive data is never exposed.
10. Background work never blocks API responsiveness.

---

# Definition of Done

An API endpoint is complete only if:

* Route implemented.
* Validation exists.
* Authorization enforced.
* Documentation updated.
* Tests pass.
* Logs added.
* Performance reviewed.
* Error responses standardized.

---

# Long-Term Vision

The API should remain stable as Need for Commits grows into a long-lived multiplayer platform.

Future clients—including mobile apps, companion dashboards, analytics tools, and community services—should be able to integrate using the same consistent API without requiring changes to the core gameplay systems.
