# Architecture

This document describes the high-level architecture of Nimusic — the system topology, data flow, service boundaries, and design decisions that shape the platform.

---

## Architecture Philosophy

**One Server. Many Clients.**

The server is the single source of truth. It owns the music library, metadata, search index, user data, streaming, and synchronization. Clients are responsible for playback, user interface, local caching, and platform-specific integrations.

This separation ensures:

- No business logic duplication across clients
- Consistent behavior regardless of platform
- New clients can be added without re-implementing core functionality
- The server can evolve independently of any specific client

---

## System Topology

```mermaid
graph TB
    subgraph Server["Server (Docker / Linux)"]
        FS["Music Filesystem"]
        FW["File Watcher"]
        SC["Scanner"]
        MP["Metadata Parser"]
        AE["Artwork Extractor"]
        LP["Lyrics Provider"]
        DB[(PostgreSQL)]
        Cache[(Redis)]
        Search[(Meilisearch)]
        API["REST API<br/>(Fastify)"]
        WS["WebSocket<br/>Server"]

        FS --> FW --> SC --> MP
        MP --> AE
        MP --> LP
        MP --> DB
        AE --> DB
        LP --> DB
        DB --> API
        Cache --> API
        Search --> API
        API --> WS
    end

    subgraph Clients
        Desktop["Desktop Client<br/>(Windows / Linux)<br/>Tauri + React"]
        Mobile["Mobile Client<br/>(Android)<br/>React Native"]
        Future["Future Clients<br/>(macOS / iOS / PWA)"]
    end

    API <-->|REST / HTTP| Desktop
    API <-->|REST / HTTP| Mobile
    API <-->|REST / HTTP| Future
    WS <-->|WebSocket| Desktop
    WS <-->|WebSocket| Mobile
    WS <-->|WebSocket| Future
```

---

## Server Responsibilities

| Responsibility      | Description                                                         |
| ------------------- | ------------------------------------------------------------------- |
| **Music Library**   | Manages the catalog of tracks, albums, artists, and genres          |
| **Metadata**        | Extracts, normalizes, stores, and serves music metadata             |
| **Streaming**       | Delivers audio files to clients via HTTP with range request support |
| **Authentication**  | Manages user sessions and access control (JWT)                      |
| **Search**          | Full-text and faceted search across the entire library              |
| **Queue Sync**      | Persists and synchronizes play queues across devices                |
| **Playlists**       | CRUD operations for user playlists and smart playlists              |
| **Radio**           | Generates radio stations based on seeds (artist, genre, track)      |
| **Auto DJ**         | Intelligent continuous playback based on listening patterns         |
| **Continuity**      | Coordinates multi-device handoff and state synchronization          |
| **User Management** | User creation, authentication, preferences, and permissions         |
| **LAN Detection**   | Detects local network clients and optimizes streaming path          |

## Client Responsibilities

| Responsibility         | Description                                             |
| ---------------------- | ------------------------------------------------------- |
| **Playback**           | Audio decoding and output (Web Audio API or native)     |
| **User Interface**     | Platform-appropriate UI built with shared design system |
| **Local Cache**        | Cached metadata and artwork for offline browsing        |
| **Offline Mode**       | Downloaded tracks playable without server connection    |
| **Device Integration** | System tray, media keys, notifications, Android Auto    |
| **Notifications**      | System-level notifications for playback events          |
| **Platform Features**  | Discord RPC, lock screen controls, car mode             |

---

## Data Flow

### Music Ingestion Pipeline

```mermaid
sequenceDiagram
    participant FS as Filesystem
    participant FW as File Watcher
    participant SC as Scanner
    participant MP as Metadata Parser
    participant AE as Artwork Extractor
    participant LP as Lyrics Provider
    participant DB as PostgreSQL
    participant SI as Search Index

    FS->>FW: File change detected
    FW->>SC: Emit scan event (add/modify/delete)
    SC->>MP: Parse audio file
    MP->>AE: Extract embedded artwork
    MP->>LP: Extract embedded lyrics
    MP->>DB: Upsert track metadata
    AE->>DB: Store artwork reference
    LP->>DB: Store lyrics
    DB->>SI: Sync to search index
```

### Client Playback Flow

```mermaid
sequenceDiagram
    participant User
    participant Client
    participant API as REST API
    participant Stream as Streaming
    participant WS as WebSocket

    User->>Client: Play track
    Client->>API: GET /api/v1/tracks/:id/stream
    API->>Stream: Resolve file path
    Stream-->>Client: Audio data (HTTP Range)
    Client->>Client: Decode & play audio
    Client->>API: POST /api/v1/playback/state
    API->>WS: Broadcast state update
    WS-->>Client: State sync (other devices)
```

### LAN vs Remote Streaming

```mermaid
flowchart TD
    A[Client starts playback] --> B{Is server on same LAN?}
    B -->|Yes| C[Direct LAN streaming<br/>Low latency, minimal overhead]
    B -->|No| D[Secure remote streaming<br/>TLS encrypted, optimized buffering]
    C --> E[Audio playback]
    D --> E
```

---

## Database Architecture

### Core Schema (Overview)

```mermaid
erDiagram
    USER ||--o{ PLAYLIST : creates
    USER ||--o{ QUEUE : has
    USER ||--o{ FAVORITE : marks
    USER ||--o{ PLAY_HISTORY : generates

    ARTIST ||--o{ ALBUM : releases
    ARTIST ||--o{ TRACK : performs
    ALBUM ||--o{ TRACK : contains
    TRACK ||--o{ PLAYLIST_TRACK : "included in"
    TRACK ||--o{ QUEUE_ITEM : "queued as"
    TRACK ||--o{ FAVORITE : "favorited as"
    TRACK ||--o{ PLAY_HISTORY : "played as"
    TRACK ||--o{ LYRICS : has

    PLAYLIST ||--o{ PLAYLIST_TRACK : contains

    TRACK {
        uuid id PK
        string title
        int track_number
        int disc_number
        int duration_ms
        string file_path
        string file_hash
        string codec
        int bitrate
        int sample_rate
        int bit_depth
        int channels
        float replay_gain_track
        float replay_gain_album
        timestamp created_at
        timestamp updated_at
    }

    ALBUM {
        uuid id PK
        string title
        int year
        string artwork_path
        string genre
        timestamp created_at
    }

    ARTIST {
        uuid id PK
        string name
        string sort_name
        string artwork_path
        timestamp created_at
    }
```

### Database Design Principles

- **UUIDs** as primary keys for all entities (portable, merge-safe)
- **Timestamps** (`created_at`, `updated_at`) on all mutable entities
- **Soft deletes** for user-generated content (playlists, favorites)
- **Normalized** — separate tables for artists, albums, tracks with proper foreign keys
- **Many-to-many** relationships via join tables (track-artist, playlist-track)
- **Indexes** on all columns used in search, sort, and filter operations

---

## API Architecture

### Design Principles

- RESTful resource-oriented endpoints
- Versioned: `/api/v1/`
- JSON request and response bodies
- JWT authentication via Authorization header
- Cursor-based pagination for list endpoints
- HTTP Range requests for streaming
- Consistent error response format

### Endpoint Groups

| Group     | Base Path           | Purpose                                |
| --------- | ------------------- | -------------------------------------- |
| Auth      | `/api/v1/auth`      | Login, logout, token refresh           |
| Users     | `/api/v1/users`     | User management                        |
| Library   | `/api/v1/library`   | Library-level operations (scan, stats) |
| Artists   | `/api/v1/artists`   | Artist listing, detail, tracks         |
| Albums    | `/api/v1/albums`    | Album listing, detail, tracks          |
| Tracks    | `/api/v1/tracks`    | Track listing, detail, stream          |
| Search    | `/api/v1/search`    | Full-text search                       |
| Playlists | `/api/v1/playlists` | Playlist CRUD                          |
| Queue     | `/api/v1/queue`     | Queue management                       |
| Playback  | `/api/v1/playback`  | Playback state sync                    |
| Radio     | `/api/v1/radio`     | Radio station generation               |
| System    | `/api/v1/system`    | Server info, health check              |

See: [API Guidelines](developer/api-guidelines.md)

---

## Event System

Real-time communication uses WebSocket for push notifications:

| Event                   | Direction        | Purpose                                  |
| ----------------------- | ---------------- | ---------------------------------------- |
| `playback.state`        | Server → Clients | Playback state changed on another device |
| `queue.updated`         | Server → Clients | Queue modified on another device         |
| `library.scan.progress` | Server → Clients | Scan progress updates                    |
| `library.scan.complete` | Server → Clients | Scan finished                            |
| `library.updated`       | Server → Clients | New tracks/albums/artists available      |

---

## Caching Strategy

### Redis

| Cache Target     | TTL   | Purpose                         |
| ---------------- | ----- | ------------------------------- |
| Session tokens   | 24h   | Active session validation       |
| Search results   | 5min  | Frequently repeated searches    |
| Library stats    | 10min | Dashboard counters              |
| Artwork metadata | 1h    | Artwork resolution/path lookups |
| User preferences | 30min | Frequently accessed settings    |

### Client-Side Cache

- Metadata cached in local storage / SQLite for offline browsing
- Artwork cached with HTTP ETag / Last-Modified headers
- Queue and playback state persisted locally

---

## Security

### Authentication

- JWT tokens (access + refresh token pair)
- Access token: short-lived (15 minutes)
- Refresh token: long-lived (30 days), stored securely
- Password hashing: bcrypt with salt

### Transport

- HTTPS required for remote access
- LAN connections can use HTTP for performance
- WebSocket connections authenticated via token

### Authorization

- Role-based access control (admin, user)
- Admin: user management, library configuration, system settings
- User: playback, playlists, favorites, queue

---

## Future Evolution

The current architecture is a modular monolith — all server components run in a single process. As the project grows, the architecture can evolve:

1. **Service extraction** — Scanner and Metadata Engine can become separate services communicating via message queue
2. **Horizontal scaling** — API servers can be load-balanced behind a reverse proxy
3. **Plugin isolation** — Plugins run in sandboxed processes with defined IPC
4. **CDN integration** — Artwork delivery can be offloaded to a CDN for remote users

These changes can be made incrementally without breaking the API contract or requiring client updates.
