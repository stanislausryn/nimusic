# Nimusic Documentation

Welcome to the Nimusic documentation. This is the central index for all project documentation.

**Nimusic** is a self-hosted music platform that delivers an audiophile-grade listening experience through high-quality playback, organized metadata, and seamless access across all your devices.

---

## Core

| Document                                      | Description                                                      |
| --------------------------------------------- | ---------------------------------------------------------------- |
| [Vision](vision.md)                           | Project vision, core philosophy, and target audience             |
| [Philosophy](philosophy.md)                   | Deep dive into the principles that guide every decision          |
| [Branding](branding.md)                       | Logo, color palette, typography, brand personality, voice & tone |
| [Design System](design-system.md)             | Design tokens, layout system, component patterns, accessibility  |
| [Design Principles](design-principles.md)     | UI/UX principles with rationale                                  |
| [Architecture](architecture.md)               | System topology, data flow, database schema, API design, caching |
| [Tech Stack](tech-stack.md)                   | Technology choices with rationale and alternatives considered    |
| [Roadmap](roadmap.md)                         | Development phases, deliverables, dependencies, status           |
| [Folder Structure](folder-structure.md)       | Monorepo layout, package purposes, dependency graph              |
| [Supported Platforms](supported-platforms.md) | Server, desktop, mobile, and future platform specifications      |
| [Glossary](glossary.md)                       | Standard terminology for domain, audio, and technical concepts   |

---

## Features

| Document                                 | Description                                                     |
| ---------------------------------------- | --------------------------------------------------------------- |
| [Overview](features/overview.md)         | Feature categorization, prioritization framework, non-goals     |
| [MVP](features/mvp.md)                   | Core features with acceptance criteria                          |
| [Nice-to-Have](features/nice-to-have.md) | Enhancement features with priority and technical considerations |
| [Future](features/future.md)             | Long-term features with complexity and dependency analysis      |

---

## Modules

Technical specifications for each system module.

| Document                                      | Module                                 | Owner           |
| --------------------------------------------- | -------------------------------------- | --------------- |
| [Scanner](modules/scanner.md)                 | File system watching & audio discovery | Server          |
| [Metadata](modules/metadata.md)               | Tag extraction, normalization, storage | Server          |
| [Playback](modules/playback.md)               | Client-side gapless audio engine       | Client          |
| [Streaming](modules/streaming.md)             | Server-side audio file delivery        | Server          |
| [Queue](modules/queue.md)                     | Play queue management & persistence    | Server + Client |
| [Playlist](modules/playlist.md)               | User playlists & smart playlists       | Server          |
| [Radio](modules/radio.md)                     | Seed-based radio station generation    | Server          |
| [Auto DJ](modules/autodj.md)                  | Intelligent continuous playback        | Server          |
| [Search](modules/search.md)                   | Full-text & faceted search             | Server          |
| [Lyrics](modules/lyrics.md)                   | Lyrics extraction & display            | Server + Client |
| [Artwork](modules/artwork.md)                 | Album art extraction & delivery        | Server          |
| [Local Network](modules/local-network.md)     | LAN detection & optimized streaming    | Server + Client |
| [Synchronization](modules/synchronization.md) | Multi-device continuity & handoff      | Server          |

---

## Developer

| Document                                              | Description                                                |
| ----------------------------------------------------- | ---------------------------------------------------------- |
| [Contribution Guide](developer/contribution-guide.md) | How to contribute: PR process, commit conventions, setup   |
| [Coding Standards](developer/coding-standards.md)     | TypeScript conventions, naming, file organization, testing |
| [Project Structure](developer/project-structure.md)   | Developer guide to navigating the monorepo                 |
| [API Guidelines](developer/api-guidelines.md)         | REST API design conventions, pagination, authentication    |

---

## Decisions

Architectural Decision Records (ADRs) documenting significant design decisions.

| ADR                                         | Title                      | Status   |
| ------------------------------------------- | -------------------------- | -------- |
| [ADR-001](decisions/adr-001-self-hosted.md) | Self-Hosted Architecture   | Accepted |
| [ADR-002](decisions/adr-002-local-first.md) | Local-First Networking     | Accepted |
| [ADR-003](decisions/adr-003-tech-stack.md)  | Technology Stack Selection | Accepted |
