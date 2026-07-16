<p align="center">
  <img src="assets/alpinimus.png" alt="Nimusic" width="128" height="128" />
</p>

<h1 align="center">Nimusic</h1>

<p align="center">
  <strong>Your Music. Your Server. Everywhere.</strong>
</p>

<p align="center">
  A self-hosted music platform that delivers an audiophile-grade listening experience<br />
  through high-quality playback, organized metadata, and seamless access across all your devices.
</p>

<p align="center">
  <a href="docs/vision.md">Vision</a> ·
  <a href="docs/features/overview.md">Features</a> ·
  <a href="docs/roadmap.md">Roadmap</a> ·
  <a href="docs/architecture.md">Architecture</a> ·
  <a href="docs/README.md">Documentation</a>
</p>

---

## Why Nimusic?

Your music stays yours. No cloud dependency. No advertisements. No subscriptions. No vendor lock-in.

Nimusic is a fully self-hosted music platform built for audiophiles who demand control over their library and care about sound quality. It runs on your hardware, serves your collection, and connects all your devices — desktop, mobile, and beyond.

## Key Features

- **High-Fidelity Streaming** — Gapless playback with LAN-optimized delivery and secure remote access. Includes dynamic on-the-fly FFmpeg transcoding for lower bandwidth connections.
- **Local Files** — Play music stored on your computer directly through the desktop client, with automatic metadata extraction and album art.
- **Rich Metadata & Last.fm Integration** — Automatic tag extraction, album artwork, lyrics, and detailed audio information. Seamlessly fetches missing high-quality artwork and genres from Last.fm.
- **Multi-Device** — One server, native desktop client for Windows/Linux, and a built-in Web Admin dashboard.
- **Smart Playback** — Queue management, playlists, seamless seamless Local/Public server connection fallback.
- **Powerful Search** — Full-text search powered by PostgreSQL and Meilisearch.
- **Self-Hosted** — Deploy with Docker on your own Linux server.
- **Open Source** — Transparent, community-driven, built to last.

## Deployment via Docker

Nimusic can be deployed using Docker Compose. The server and web dashboard are bundled into a single image available on Docker Hub.

1. Download the `docker-compose.yml` file or create one based on the repository.
2. Create a `.env` file in the same directory (optional but recommended):
```env
# Port to expose the server on
PORT=3000

# Secret for authentication (change this!)
JWT_SECRET=super-secret-default-key-change-in-production

#Music Directory
MUSIC_DIRECTORIES=/path/to/your/music
```


3. Start the services:
```bash
docker compose up -d
```
The default Web Dashboard will be accessible at `http://localhost:3000/app` and the API at `http://localhost:3000/api/v1`.

## Tech Stack

| Layer          | Technology                         |
| -------------- | ---------------------------------- |
| Server         | Node.js · Fastify                  |
| Database       | PostgreSQL                         |
| Cache          | Redis                              |
| Search         | PostgreSQL Full-Text · Meilisearch |
| Desktop Client | React · TypeScript · Tauri         |
| Web Admin      | React · Vite                       |
| Mobile Client  | React Native                       |
| Monorepo       | TypeScript shared packages         |
| Deployment     | Docker                             |

## Project Status

Nimusic is in active development. See the [Roadmap](docs/roadmap.md) for current progress.

| Phase                                              | Status         |
| -------------------------------------------------- | -------------- |
| Phase 0 — Planning & Architecture                  | ✅ Complete    |
| Phase 1 — Server Foundation                        | ✅ Complete    |
| Phase 2 — Music Scanner & Metadata Engine          | ✅ Complete    |
| Phase 3 — Streaming & Playback Engine              | ✅ Complete    |
| Phase 4 — Desktop Client (Tauri)                   | ✅ Complete    |
| Phase 5 — Web Dashboard                            | ✅ Complete    |
| Phase 6 — Android Client (React Native)            | ⬜ Planned     |
| Phase 7 — Multi-Device Continuity                  | ⬜ Planned     |
| Phase 8 — Smart Features (Radio, Auto DJ, AI)      | ⬜ Planned     |
| Phase 9 — Plugin Ecosystem                         | ⬜ Planned     |
| Phase 10 — Public Release                          | ⬜ Planned     |

<p align="center">
  Built with care for people who love music.
</p>
