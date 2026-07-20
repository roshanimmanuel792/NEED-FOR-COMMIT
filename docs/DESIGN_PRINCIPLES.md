# DESIGN_PRINCIPLES.md

# Need for Commits

**Version:** 1.0

**Status:** Locked

---

# Purpose

This document defines the non-negotiable design principles of Need for Commits.

Every gameplay mechanic, UI element, system, algorithm, architectural decision, AI-generated feature, and future update must comply with these principles.

If a feature violates one or more principles, the feature must either be redesigned or rejected.

These principles are intentionally long-term and should remain stable across all versions of the game.

---

# Core Philosophy

Need for Commits is not a GitHub visualizer.

Need for Commits is not a portfolio.

Need for Commits is not a productivity tracker.

Need for Commits is a game that celebrates software engineering.

The player's GitHub journey becomes a living world.

The game exists to reward genuine software development through exploration, progression, and social interaction.

---

# Design Principle 1

## Celebrate Development

The game celebrates development.

It never manipulates development.

The game should never encourage players to write code solely to unlock content.

Players should naturally unlock content because they are already developing software.

Wrong

> Learn Rust to unlock District 4.

Correct

> Continue your development journey. Your world will naturally evolve.

---

# Design Principle 2

## Never Reward Spam

Spam must never become the optimal strategy.

Examples

Bad

* More commits always equals faster progression.

Bad

* Empty commits provide progression.

Bad

* Tiny meaningless commits level faster.

Instead

The game rewards meaningful development sessions.

Algorithms should evaluate the overall quality of development activity rather than raw event counts.

---

# Design Principle 3

## Respect Every Developer

Developers have different workflows.

Some developers

* Commit once per day.

Some

* Commit fifty times.

Some

* Work in monorepos.

Some

* Build many repositories.

Some

* Contribute to open source.

Some

* Build private applications.

The game should accommodate all legitimate workflows without bias.

---

# Design Principle 4

## Never Force Technologies

Programming languages are not gameplay mechanics.

Frameworks are not progression systems.

The game must never encourage players to switch technologies solely for rewards.

Every legitimate development path should remain equally enjoyable.

---

# Design Principle 5

## Long-Term Progress Matters

Need for Commits is designed for years.

Not weeks.

Players should feel that their world grows alongside their career.

Progression should remain meaningful after thousands of coding sessions.

Avoid progression systems that collapse after reaching high levels.

---

# Design Principle 6

## Every Login Should Feel Rewarding

Players should always discover something.

Examples

* Construction completed
* New buildings
* Improved skyline
* New bridge
* Better roads
* New decorations

The player should feel

"My work mattered."

---

# Design Principle 7

## Progress Should Be Visible

Invisible progression is weak progression.

Every meaningful increase should produce a visible change somewhere in the world.

Players should not wonder

"Did anything happen?"

They should immediately notice improvements.

---

# Design Principle 8

## Build Emotional Attachment

The city should become personal.

Players should recognize

"My garage."

"My AI building."

"My downtown."

"My first repository."

The world should feel like home.

---

# Design Principle 9

## Create Stories

Features should create memorable moments.

Examples

"My friend visited my city."

"We discovered the hidden mountain road."

"My AI tower finally became a skyscraper."

Stories are more valuable than statistics.

---

# Design Principle 10

## Exploration First

The world should reward exploration.

Players should enjoy driving without needing objectives.

The environment itself should provide enjoyment.

Roads should be fun.

Scenery should be memorable.

Districts should feel unique.

---

# Design Principle 11

## Social Before Competitive

Competition is optional.

Social interaction is essential.

Players should primarily

* Visit worlds
* Drive together
* Explore together

Leaderboards should never become the primary motivation.

---

# Design Principle 12

## No Punishment For Life

Players have jobs.

School.

Family.

Exams.

Vacations.

The game must respect real life.

No mechanic should punish players for taking breaks.

Construction simply pauses.

Nothing decays.

Nothing disappears.

---

# Design Principle 13

## Progress Should Feel Earned

Unlocks should not feel random.

Players should understand why progression happened.

Systems should be predictable without exposing every internal formula.

---

# Design Principle 14

## Simplicity Over Complexity

Complex internal systems.

Simple player experience.

Players should never need documentation to understand progression.

---

# Design Principle 15

## Consistency

Every mechanic should reinforce the same fantasy.

Fantasy

"I am building my developer world."

Avoid mechanics that contradict this fantasy.

---

# Design Principle 16

## Every Repository Matters

Repositories should never become menu items.

Repositories become locations.

Players should emotionally connect with projects.

Major repositories become landmarks.

---

# Design Principle 17

## Multiplayer Enhances Single Player

The game should remain enjoyable alone.

Multiplayer should enhance—not replace—the experience.

---

# Design Principle 18

## Performance Is Gameplay

Poor performance damages immersion.

Target

* Stable FPS
* Fast loading
* Low latency

Optimize continuously.

---

# Design Principle 19

## Accessibility

The game should be enjoyable regardless of:

* Screen size
* Hardware capability
* Development experience

Quality settings should scale appropriately.

---

# Design Principle 20

## Every World Is Unique

No two cities should feel identical.

Even players with similar GitHub activity should have distinct worlds through procedural variation and player progression.

---

# Design Principle 21

## AI Is An Engineer, Not A Designer

AI coding agents must never invent gameplay mechanics.

If documentation is missing

Stop.

Ask.

Document assumptions.

Never silently redesign the game.

---

# Design Principle 22

## Documentation Is Source Of Truth

Code follows documentation.

Documentation does not follow code.

If gameplay changes

Documentation must change first.

Implementation follows documentation.

---

# Design Principle 23

## Modular Architecture

Every system should be replaceable.

Examples

World Generation

↓

Can be rewritten independently.

Rendering

↓

Independent.

Gameplay

↓

Independent.

Networking

↓

Independent.

Avoid tightly coupled systems.

---

# Design Principle 24

## Persistent Worlds

The player's world is permanent.

Updates modify the existing world.

The game never regenerates a completely different city.

Players should build memories tied to locations.

---

# Design Principle 25

## Construction Is Anticipation

Immediate updates reduce excitement.

Need for Commits intentionally batches construction.

Yesterday's work becomes tomorrow's discoveries.

Players should anticipate logging in.

---

# Design Principle 26

## Technical Debt Is A Bug

Shortcuts become future problems.

Architecture quality is a gameplay feature.

Maintainability matters.

Readable code matters.

Testing matters.

---

# Design Principle 27

## Browser First

The browser experience is the primary platform.

Design systems around browser constraints.

Streaming.

Instancing.

LOD.

Efficient networking.

---

# Design Principle 28

## Security By Default

Never trust the client.

Gameplay calculations belong on the server.

Authentication must be secure.

Cheating should be difficult.

---

# Design Principle 29

## Data Driven Design

Avoid hardcoding gameplay values.

Buildings.

Progression.

XP.

Construction.

Vehicles.

Unlocks.

Should all be configurable through data.

This allows balancing without rewriting code.

---

# Design Principle 30

## The North Star

Every feature must answer these questions.

Does it celebrate software development?

Does it respect different coding styles?

Does it make the world feel more alive?

Does it create memorable stories?

Does it make tomorrow's login exciting?

Would players proudly invite friends into their world because of it?

If the answer to any of these questions is no, the feature should be reconsidered.

---

# AI Agent Checklist

Before implementing any feature, every AI agent should verify:

✓ Does this encourage spam commits?

✓ Does this force technology choices?

✓ Does this respect different developer workflows?

✓ Does this preserve modular architecture?

✓ Does this improve the player's emotional attachment?

✓ Does this strengthen the core gameplay loop?

✓ Does this maintain the fantasy of "building your developer world"?

If any answer is "No," stop implementation and revisit the design.

---

# Final Principle

Need for Commits is not about becoming the biggest city.

It is about creating a world that tells the story of your journey as a developer.

Everything else is secondary.
