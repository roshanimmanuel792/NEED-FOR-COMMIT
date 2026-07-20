# PROGRESSION.md

# Need for Commits

**Version:** 1.0

**Status:** Draft 1 (Foundational)

**Owner:** Gameplay Systems Team

---

# Purpose

This document defines the complete progression philosophy and progression systems of Need for Commits.

It specifies:

- How players progress.
- How GitHub activity is interpreted.
- How worlds evolve.
- How Developer XP works.
- How Build Points work.
- How construction works.
- Anti-spam philosophy.
- Edge cases.
- Long-term scalability.

This document is the authoritative source for progression.

If gameplay code conflicts with this document, this document wins.

---

# Design Goals

The progression system must:

- Reward genuine software development.
- Never encourage artificial GitHub activity.
- Work for every programming language.
- Work for every development workflow.
- Scale from beginners to senior engineers.
- Remain meaningful after years of use.
- Produce visible world evolution.

---

# Core Philosophy

Need for Commits is **not** rewarding commits.

Need for Commits is rewarding **development**.

A commit is merely evidence that development happened.

The game evaluates the *developer's journey*, not Git operations.

---

# Progression Overview

The complete progression pipeline is:

```text
GitHub Activity
        │
        ▼
Daily Session Collection
        │
        ▼
Session Analysis
        │
        ├────────────► Developer XP
        │
        └────────────► Build Points
                         │
                         ▼
                 Construction Queue
                         │
                         ▼
                 Construction Cycle
                         │
                         ▼
                  World Evolution
```

Every system is independent.

---

# Three Progression Layers

The game contains three progression layers.

## Layer 1

Developer XP

Permanent.

Represents the player.

---

## Layer 2

Build Points

Construction resource.

Represents the city's growth capacity.

---

## Layer 3

Construction

Visible improvements.

Represents the world.

---

# Developer XP

Developer XP is permanent.

It never decreases.

It represents the player's long-term engineering journey.

Developer XP unlocks:

- Districts
- Bridges
- Islands
- Airports
- Major race routes
- New gameplay systems

Developer XP never directly upgrades buildings.

---

# Developer Level

Developer XP converts into Developer Level.

Players see only:

```text
Developer Level

XP Progress Bar
```

Internal formulas remain hidden.

This prevents optimization around numbers instead of meaningful development.

---

# Why Hide The Formula?

Players optimize visible systems.

If the formula is public:

Players will game it.

If the formula is hidden:

Players naturally continue developing software.

This aligns with the philosophy.

---

# Build Points

Build Points represent construction resources.

Players do not spend Build Points manually.

Version 1 automatically allocates them through the Construction Engine.

Future versions may introduce planning tools, but V1 keeps this automatic.

---

# Construction Queue

Every world maintains a persistent queue.

Example

```text
Repository HQ

74%

Harbor Expansion

42%

New Bridge

9%
```

Construction progresses only during construction cycles.

---

# Construction Cycle

Construction is intentionally delayed.

Reason:

Immediate rewards reduce anticipation.

Instead:

Player codes today.

Construction occurs later.

Player returns.

Discovers changes.

This creates a stronger emotional reward loop.

---

# Session Philosophy

Need for Commits evaluates coding sessions.

Not individual commits.

A session represents a meaningful block of development work.

Example

Morning

5 commits

↓

Afternoon

Merge PR

↓

Evening

Release

↓

One Session

Not seven isolated events.

---

# Session Analysis

The analyzer evaluates multiple signals.

Examples include:

- Commit activity
- Repository updates
- Pull request merges
- Issues resolved
- Releases
- Active development duration
- Repository diversity (carefully weighted)
- Consistency

No single signal determines progression.

---

# Anti-Spam Philosophy

The game must never reward:

- Empty commits
- Automated commit spam
- Artificial commit splitting
- Meaningless repository creation

Instead, the analyzer considers the entire session.

A productive day should outperform a spammy day.

---

# Daily Processing

The game processes sessions in batches.

Not continuously.

Benefits:

- Better performance
- Better GitHub API usage
- Better emotional pacing
- Simpler architecture

Players return to discover completed work rather than watching tiny changes happen instantly.

---

# Small Progression

Small progression happens frequently.

Examples

- Buildings gain floors.
- Street lights appear.
- Trees are planted.
- Roads improve.
- Traffic increases.
- Decorative details appear.

These changes reinforce consistency.

---

# Major Progression

Major progression happens rarely.

Examples

- Bridge opens.
- Tunnel opens.
- Airport unlocks.
- Island becomes accessible.
- Entire district unlocks.

These are milestone moments.

---

# Repository Evolution

Each repository maps to one persistent building.

Repositories evolve.

Buildings evolve.

The building never changes identity.

This creates emotional attachment.

Example

```
Need for Commits

↓

Small Office

↓

Software Company

↓

Technology Campus

↓

City Landmark
```

---

# New Player Experience

Every player starts with:

- Garage
- Starter home
- Downtown
- Small road network
- One driving loop

Nobody starts with an empty world.

Growth enhances the world.

Growth never creates the world from nothing.

---

# Long-Term Scaling

The system must support players with years of history.

Growth should shift from:

Quantity

to

Quality.

Late-game progression emphasizes:

- Richer districts
- Better architecture
- Landmark improvements
- Infrastructure upgrades

Instead of infinitely taller buildings.

---

# Private Repositories

Privacy always comes first.

Repository names are never exposed without permission.

Only approved metadata is used.

Private work should still contribute to progression while respecting confidentiality.

---

# Inactivity

Players are never punished.

No XP decay.

No building decay.

No destroyed cities.

Construction simply pauses.

When activity resumes, progression continues.

---

# Monorepositories

Large monorepos are valid workflows.

The analyzer must not assume that "more repositories" means "better developer."

Repository count is only one contextual signal.

---

# Open Source

Open-source contributors should naturally progress through meaningful activity.

The system should recognize contribution patterns without forcing users into open source.

---

# Failure Handling

If GitHub synchronization fails:

- Preserve the existing world.
- Retry later.
- Never delete progress.
- Never roll back completed construction.

Progression must be resilient.

---

# Design Invariants

These rules must never change without redesigning the progression system.

1. Progression celebrates development.
2. Session quality is more important than raw counts.
3. Progress is permanent.
4. Construction is delayed.
5. Every repository has a persistent identity.
6. Players are never punished for inactivity.
7. The formula remains intentionally opaque.
8. Progression must remain fair across different workflows.
9. Build Points never bypass the construction queue.
10. Every visible upgrade should reinforce the feeling that the world reflects the player's engineering journey.

---

# Acceptance Criteria

The progression system is successful when:

- Players understand that coding grows the world.
- Players do not feel pressured to spam commits.
- Different development styles feel equally valid.
- Daily logins reveal satisfying world evolution.
- Long-term progression remains motivating.
- Friends can immediately recognize that each world reflects its owner's journey.

---

# Future Extensions (Not V1)

Possible additions:

- Construction themes
- District prestige
- Historical monuments
- Community landmarks
- Seasonal architecture
- Achievement landmarks
- Developer legacy timeline

These features must build on—not replace—the progression system defined above.

---

# Final Principle

The player should never think:

> "I need more commits."

The player should think:

> "I had a productive day building software."

The game's job is to transform that effort into a world worth returning to.