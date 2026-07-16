# Features — Overview

This document provides the feature categorization framework for Nimusic, links to detailed specifications, and defines the non-goals that bound the project scope.

---

## Feature Categories

Nimusic features are organized into three tiers based on priority and implementation timeline:

| Tier                                | Description                                                          | When       |
| ----------------------------------- | -------------------------------------------------------------------- | ---------- |
| **[MVP](mvp.md)**                   | Core features required for a functional, usable music platform       | Phases 1–4 |
| **[Nice-to-Have](nice-to-have.md)** | Features that enhance the experience but are not required for launch | Post-MVP   |
| **[Future](future.md)**             | Advanced features planned for long-term development                  | Phase 8+   |

## Feature Status Legend

| Status         | Meaning                          |
| -------------- | -------------------------------- |
| ⬜ Planned     | Designed but not yet implemented |
| 🔄 In Progress | Currently being developed        |
| ✅ Complete    | Implemented and tested           |
| ❌ Deferred    | Considered and postponed         |

---

## Prioritization Framework

When evaluating new features or prioritizing existing ones, apply these criteria in order:

1. **Does it serve the core mission?** — Nimusic exists to play music from a self-hosted library. Features that do not directly support this are lower priority.
2. **Does it work offline / self-hosted?** — Features requiring external services must degrade gracefully without them.
3. **Does it impact existing users?** — Breaking changes or UI disruptions to existing workflows are avoided.
4. **Is it maintainable?** — Features that add significant maintenance burden must justify their value.
5. **Is there community demand?** — User requests and contributor interest influence prioritization.

---

## Non-Goals

These are things Nimusic will **never** be. This list is as important as the feature list — it defines the boundaries of the project.

| Non-Goal                  | Rationale                                                                                  |
| ------------------------- | ------------------------------------------------------------------------------------------ |
| **Music downloader**      | Nimusic serves music you already own. Acquisition is out of scope.                         |
| **Torrent client**        | No file-sharing or peer-to-peer functionality.                                             |
| **Cloud storage service** | Files stay on your filesystem. Nimusic does not upload, replicate, or manage file storage. |
| **Social media platform** | No profiles, feeds, follows, or social features.                                           |
| **DRM platform**          | Nimusic will never restrict access to your own music files.                                |
| **Advertising platform**  | No ads, analytics, or tracking of any kind.                                                |
| **Subscription service**  | No paid tiers or premium features. Everything is free and open source.                     |

---

## Feature Index

### MVP Features

- Login & Authentication
- Music Library (Artists, Albums, Tracks)
- Search
- Queue Management
- Playlists
- Streaming (Gapless Playback)
- Lyrics Display
- Metadata Display
- LAN-First Streaming with Remote Fallback
- Radio
- Smart Auto DJ

→ [Full MVP Specification](mvp.md)

### Nice-to-Have Features

- AI Recommendation, Last.fm Scrobbling, Equalizer
- Chromecast, Android Auto, Car Mode
- Multi-User, Folder Browsing, Sleep Timer
- ReplayGain, Crossfade, Visualizer
- Offline Download, Share Playlist, Multiple Libraries
- Favorites, Recently Played, Pinned Items
- Discord Rich Presence

→ [Full Nice-to-Have Specification](nice-to-have.md)

### Future Features

- Native DSD Playback, DSP, Multi-Room
- Plugin System, Podcast, Audiobook
- MusicBrainz / Discogs Integration
- OpenSubsonic Compatibility
- Extension Marketplace, Webhook API, GraphQL API

→ [Full Future Specification](future.md)
