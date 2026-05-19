# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

OpenCode Remote enables mobile devices to connect to a PC-based OpenCode AI coding agent through a cloud relay server. Three independently deployable components communicate over WebSocket.

## Commands

```bash
# Install all workspaces
npm install

# Development (3 terminals)
npm run dev:relay      # relay-server at ws://0.0.0.0:8080
npm run dev:pc         # pc-agent (connects to relay)
npm run dev:mobile     # mobile-web UI at http://localhost:3000

# Build and lint
npm run build          # tsc for relay/pc; tsc + vite build for mobile
npm run lint           # eslint across all workspaces

# Docker (relay + mobile only, pc-agent runs on user's PC)
docker-compose up -d
```

To run a single module's script: `cd <module> && npm run <script>` (e.g., `cd relay-server && npm run dev`).

## Architecture

Three npm workspaces under the root `package.json`:

### relay-server (Node.js + ws, CommonJS)
Cloud-based WebSocket message broker. Accepts connections from both PC agents and mobile clients on the same port, distinguished by URL path (`/pc` vs `/mobile`). Key classes in `src/`:
- `RelayServer` — orchestrates WSS, heartbeat, and graceful shutdown
- `ConnectionManager` — tracks connections in a `Map<string, ConnectionInfo>`; indexes PC agents by `agentSessions` (sessionId → ConnectionInfo)
- `MessageRouter` — routes COMMAND (mobile→PC), RESULT/STREAM_CHUNK (PC→mobile), handles PING/PONG
- `AuthHandler` — token comparison; all messages except AUTH_REQUEST are rejected until authenticated

### pc-agent (Node.js + ws, CommonJS)
Runs on the user's PC alongside OpenCode. Key classes in `src/`:
- `OpenCodePlugin` — main entry; receives commands, manages active sessions, streams results back
- `RelayClient` — WebSocket client with auth, Ping/Pong, exponential backoff reconnection

The `OpenCodePlugin.handleExecute` contains a `simulateExecution` placeholder — in production this would call OpenCode's actual API.

### mobile-web (React 18 + Vite + TypeScript, ESNext modules)
Responsive chat UI for mobile browsers. Key pieces in `src/`:
- `WebSocketService` — WebSocket lifecycle, auth, reconnection; event-handler registration pattern (`onMessage(type, handler)`)
- `App` — chat interface with streaming indicator; hooks into `WebSocketService` events via `useEffect`

### Message Protocol
All communication is JSON over WebSocket. Message types defined in each component's `types.ts` (enum values are string-identical across components). Flow: `AUTH_REQUEST` → `AUTH_RESPONSE` → `COMMAND` (mobile→relay→PC) → `STREAM_CHUNK` (PC→relay→mobile) → `STREAM_END`. Messages carry `id`, `type`, `timestamp`; routing relies on `sessionId`.

## Configuration

All three components use `.env` files (never committed). The same `AUTH_TOKEN` must be set across all three.

| Component | Key env vars |
|-----------|-------------|
| relay-server | `RELAY_AUTH_TOKEN` (required), `RELAY_PORT` (8080), `RELAY_HOST` (0.0.0.0) |
| pc-agent | `RELAY_URL`, `AUTH_TOKEN`, `SESSION_ID` (all required) |
| mobile-web | `VITE_RELAY_URL`, `VITE_AUTH_TOKEN`, `VITE_SESSION_ID` |

Templates at `relay-server/.env.example`, `pc-agent/.env.example`, `mobile-web/.env.example`.

## Important Notes

- The relay server determines connection type by URL path: `/pc` or `/agent` → PC_AGENT; everything else → MOBILE_CLIENT. Session ID is extracted from query params (`?sessionId=...`).
- PC agent uses `ws` (Node WebSocket library); mobile web uses browser-native `WebSocket`.
- relay-server and pc-agent target ES2020/CommonJS; mobile-web targets ES2020/ESNext modules with JSX.
- The relay server Dockerfile exposes port 8080; mobile-web Dockerfile serves static assets on port 80 (mapped to 3000 in docker-compose).
- There are no tests yet despite the development guide referencing Jest patterns.
