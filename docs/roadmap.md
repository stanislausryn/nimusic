# Roadmap

This document outlines the development phases for Nimusic, their deliverables, dependencies, and current status.

---

## Overview

```mermaid
graph LR
    P0["Phase 0<br/>Planning"]
    P1["Phase 1<br/>Server"]
    P2["Phase 2<br/>Scanner & Metadata"]
    P3["Phase 3<br/>Streaming & Playback"]
    P4["Phase 4<br/>Desktop"]
    P5["Phase 5<br/>Android"]
    P6["Phase 6<br/>Continuity"]
    P7["Phase 7<br/>Smart Features"]
    P8["Phase 8<br/>Plugins"]
    P9["Phase 9<br/>Release"]

    P0 --> P1 --> P2 --> P3 --> P4 --> P5 --> P6 --> P7 --> P8 --> P9
```

---

## Phase 0 — Planning & Architecture ✅

**Status:** Complete
**Goal:** Define the project vision, architecture, design system, and development roadmap.

### Deliverables

- [x] Vision & philosophy documentation
- [x] Branding & design system specification
- [x] Architecture design
- [x] Tech stack selection with rationale
- [x] Feature specification (MVP, nice-to-have, future)
- [x] Module specifications
- [x] Developer guidelines
- [x] Architectural Decision Records
- [x] Roadmap definition

---

## Phase 1 — Server Foundation (Docker Modular Monolith) ✅

**Status:** Complete
**Goal:** Establish the monorepo, tooling, Docker environment, Fastify server, database, and core REST API.

**Depends on:** Phase 0

### Deliverables

- [x] Monorepo initialization (workspace structure)
- [x] TypeScript configuration (shared across packages)
- [x] ESLint & Prettier configuration
- [x] Package scaffolding (`packages/types`, `packages/shared`, `packages/utils`)
- [x] Docker development environment (PostgreSQL, Redis, Meilisearch)
- [x] CI pipeline (lint, type-check, test)
- [x] Server application scaffold (Fastify)
- [x] Database migration framework (Drizzle ORM)
- [x] Environment configuration system
- [x] Development scripts (`scripts/`)
- [x] Authentication system (JWT-based)
- [x] User management (create, update, delete users)
- [x] Library endpoints (artists, albums, tracks)
- [x] Search endpoint (full-text, faceted)
- [x] Playlist CRUD
- [x] Queue management API
- [x] Streaming endpoint (audio file delivery)
- [x] Artwork endpoint (image delivery with caching)
- [x] Lyrics endpoint
- [x] API versioning (`/api/v1/`)
- [x] Rate limiting
- [x] Request validation (JSON Schema)
- [x] API documentation (OpenAPI / Swagger)
- [x] API client package (`packages/api-client`)

### Key Decisions

- Fastify for HTTP performance and plugin architecture
- Drizzle ORM for type-safe database access
- JWT for stateless authentication
- REST as the primary API protocol
- Cursor-based pagination for large collections
- HTTP Range requests for streaming seek support

---

## Phase 2 — Music Scanner & Metadata Engine ✅

**Status:** Complete
**Goal:** Build the file system watcher, audio file discovery pipeline, and metadata extraction/normalization engine.

**Depends on:** Phase 1

### Deliverables

- [x] File system watcher (recursive directory monitoring)
- [x] Audio file detection (MP3, FLAC, AAC, OGG, WAV, Opus, AIFF, WMA, APE, WV, DSD)
- [x] Scan events (add, modify, delete)
- [x] Incremental scanning (hash-based change detection)
- [x] Full library scan command
- [x] Scan progress reporting
- [x] Configurable scan directories (multiple roots)
- [x] Ignore patterns (exclude directories/files)
- [x] Scanner package (`packages/scanner`)
- [x] Tag extraction (ID3v2, Vorbis Comments, APE tags, MP4 atoms)
- [x] Metadata normalization (consistent schema from all tag formats)
- [x] Album artwork extraction (embedded + folder images)
- [x] Lyrics extraction (embedded + .lrc files)
- [x] Database schema (tracks, albums, artists, genres)
- [x] Bulk upsert pipeline (efficient for large libraries)
- [x] Full-text search indexing (PostgreSQL + Meilisearch)
- [x] Metadata package (`packages/metadata`)
- [x] Audio information extraction (codec, bitrate, sample rate, bit depth, channels, duration)
- [x] ReplayGain tag reading

### Key Decisions

- Use `chokidar` for cross-platform file watching
- Hash-based change detection (file content hash or mtime + size)
- Event-driven architecture — scanner emits events, does not write to database directly
- Use `music-metadata` library for tag parsing
- Normalize all metadata to a canonical schema before storage
- Artwork stored as optimized files on the filesystem, referenced by path in database
- Lyrics stored in database with support for synced (timestamped) and unsynced formats

See: [Scanner Module](modules/scanner.md), [Metadata Module](modules/metadata.md)

---

## Phase 3 — Streaming & Playback Engine ✅

**Status:** Complete
**Goal:** Build the server-side streaming infrastructure and the client-side audio playback engine with gapless support.

**Depends on:** Phase 2

### Deliverables

- [x] Audio playback core (Web Audio API / platform-native)
- [x] Gapless playback (pre-buffering next track)
- [x] Queue engine (play, pause, next, previous, shuffle, repeat)
- [x] Volume control with ReplayGain support
- [x] Playback state persistence
- [x] LAN detection and optimized streaming path
- [x] Secure remote streaming fallback
- [x] Player package (`packages/player`)

### Key Decisions

- Web Audio API for desktop (Tauri), native audio for Android
- Gapless achieved through dual-buffer approach (pre-decode next track)
- Player state synchronized to server for multi-device continuity

See: [Playback Module](modules/playback.md), [Streaming Module](modules/streaming.md)

---

## Phase 4 — Desktop Client (Tauri) 🔄

**Status:** In Progress
**Goal:** Build the native desktop application for Windows and Linux using Tauri + React.

**Depends on:** Phase 3

### Deliverables

- [x] Tauri application shell
- [x] React-based UI with design system implementation
- [x] Shared UI package (`packages/ui`)
- [ ] Library views (artists, albums, tracks, genres)
- [ ] Album detail view with track list
- [ ] Artist detail view
- [ ] Search interface
- [ ] Queue panel
- [ ] Playlist management
- [ ] Settings panel
- [ ] Now Playing view with lyrics
- [ ] System tray integration
- [ ] Media key support
- [ ] Keyboard shortcuts
- [ ] Native window controls (custom title bar)
- [ ] Native notifications
- [ ] Drag and drop support
- [ ] Discord Rich Presence (optional)
- [ ] Production build (.exe for Windows, .AppImage/.deb/.rpm for Linux)

### Key Decisions

- Tauri over Electron for smaller binary size and lower resource usage
- React for UI consistency with future mobile client
- Shared UI components in `packages/ui` for cross-client reuse
- Application must feel native — not like a wrapped website

---

## Phase 5 — Android Client (React Native) ⬜

**Status:** Planned
**Goal:** Build the native Android client with React Native.

**Depends on:** Phase 3 (can run in parallel with Phase 4)

### Deliverables

- [ ] React Native application
- [ ] Library browsing (artists, albums, tracks)
- [ ] Search interface
- [ ] Playback with notification controls
- [ ] Queue management
- [ ] Playlist support
- [ ] Offline download
- [ ] Background playback
- [ ] Lock screen controls
- [ ] Android Auto integration (future)
- [ ] Production build (.apk, .aab for Play Store)

### Key Decisions

- React Native for shared TypeScript ecosystem and UI component reuse
- Native audio module for gapless playback on Android
- Offline mode with SQLite for local metadata cache

---

## Phase 6 — Multi-Device Continuity ⬜

**Status:** Planned
**Goal:** Enable seamless playback handoff between devices.

**Depends on:** Phase 4, Phase 5

### Deliverables

- [ ] Real-time playback state synchronization
- [ ] Device-to-device handoff (transfer playback between clients)
- [ ] Queue synchronization across devices
- [ ] WebSocket-based event system
- [ ] Conflict resolution for simultaneous edits

### Key Decisions

- Server-mediated synchronization (no peer-to-peer)
- WebSocket for real-time events, REST for state reconciliation
- Last-writer-wins with conflict detection for queue edits

See: [Synchronization Module](modules/synchronization.md)

---

## Phase 7 — Smart Features (Radio, Auto DJ, AI) ⬜

**Status:** Planned
**Goal:** Deliver intelligent playback features that enhance the listening experience.

**Depends on:** Phase 6

### Deliverables

- [ ] Radio station generation (seed by artist, genre, track)
- [ ] Smart Auto DJ (continuous playback based on listening patterns)
- [ ] AI-powered music recommendations (future)
- [ ] Smart playlists (rule-based auto-updating playlists)
- [ ] Last.fm scrobbling integration
- [ ] Listening history analytics

### Key Decisions

- Radio and Auto DJ run server-side to maintain consistency across devices
- AI recommendations can be optional and privacy-respecting (local models preferred)

See: [Auto DJ Module](modules/autodj.md)

---

## Phase 8 — Plugin Ecosystem ⬜

**Status:** Planned
**Goal:** Enable community-driven extensions.

**Depends on:** Phase 7

### Deliverables

- [ ] Plugin SDK definition
- [ ] Plugin lifecycle management (install, enable, disable, uninstall)
- [ ] Hook system for server-side extensions
- [ ] Extension points (metadata sources, lyrics providers, scrobbling)
- [ ] Sandboxed plugin execution
- [ ] Plugin marketplace (future)

### Key Decisions

- Plugins run server-side in sandboxed environments
- Well-defined extension points — plugins cannot modify core behavior arbitrarily
- Plugin API versioned independently from the core API

---

## Phase 9 — Public Release ⬜

**Status:** Planned
**Goal:** Prepare Nimusic for public release with polished documentation, installers, and community infrastructure.

**Depends on:** Phase 8

### Deliverables

- [ ] Comprehensive user documentation
- [ ] Installation guides (Docker, desktop, mobile)
- [ ] Contributor onboarding guide
- [ ] Release automation (GitHub Releases, changelogs)
- [ ] Desktop installers (.exe, .msi, .AppImage, .deb, .rpm)
- [ ] Android builds (.apk, .aab)
- [ ] Docker Hub images
- [ ] Project website
- [ ] Community channels (GitHub Discussions, Discord)

---

## Summary

| Phase | Name                                     | Status         | Depends On |
| ----- | ---------------------------------------- | -------------- | ---------- |
| 0     | Planning & Architecture                  | ✅ Complete    | —          |
| 1     | Server Foundation (Docker Modular Monolith) | ✅ Complete | Phase 0    |
| 2     | Music Scanner & Metadata Engine          | ✅ Complete    | Phase 1    |
| 3     | Streaming & Playback Engine              | ✅ Complete    | Phase 2    |
| 4     | Desktop Client (Tauri)                   | 🔄 In Progress | Phase 3    |
| 5     | Android Client (React Native)            | ⬜ Planned     | Phase 3    |
| 6     | Multi-Device Continuity                  | ⬜ Planned     | Phase 4, 5 |
| 7     | Smart Features (Radio, Auto DJ, AI)      | ⬜ Planned     | Phase 6    |
| 8     | Plugin Ecosystem                         | ⬜ Planned     | Phase 7    |
| 9     | Public Release                           | ⬜ Planned     | Phase 8    |

> **Note:** Phase 4 (Desktop) and Phase 5 (Android) can be developed in parallel since both depend on Phase 3 (Streaming & Playback Engine) and share the `packages/player` and `packages/ui` packages.
