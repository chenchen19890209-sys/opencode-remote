# Architecture Design

**English** | [中文](./architecture_CN.md)

## Overview

OpenCode Remote is a modular, pluggable system that enables mobile devices to remotely access a PC-based OpenCode AI coding agent. The architecture follows a client-server model with a cloud-based relay server as the intermediary.

## System Components

### 1. Relay Server

The relay server is the central message broker that facilitates communication between PC agents and mobile clients.

**Responsibilities:**
- Accept WebSocket connections from PC agents and mobile clients
- Authenticate connections using token-based authentication
- Route messages between PC agents and mobile clients
- Manage connection lifecycle and handle reconnections
- Provide heartbeat mechanism for connection health monitoring

**Technology Stack:**
- Node.js with TypeScript
- WebSocket (ws library)
- EventEmitter for internal event handling

**Key Classes:**
- `RelayServer`: Main server class orchestrating all components
- `ConnectionManager`: Tracks and manages all active connections
- `MessageRouter`: Routes messages between connections
- `AuthHandler`: Handles authentication logic

### 2. PC Agent

The PC agent runs on the user's PC and integrates with OpenCode to provide remote access capabilities.

**Responsibilities:**
- Connect to the relay server and maintain the connection
- Receive commands from mobile clients via the relay
- Execute commands using OpenCode's capabilities
- Stream results back to mobile clients
- Handle reconnection automatically

**Technology Stack:**
- Node.js with TypeScript
- WebSocket client
- OpenCode plugin system

**Key Classes:**
- `OpenCodePlugin`: Main plugin class integrating with OpenCode
- `RelayClient`: WebSocket client for relay server communication

### 3. Mobile Web

The mobile web application provides a responsive UI for mobile users to interact with their OpenCode agent.

**Responsibilities:**
- Connect to the relay server via WebSocket
- Provide chat interface for sending prompts
- Display streaming responses from the agent
- Handle connection status and reconnection

**Technology Stack:**
- React 18 with TypeScript
- Vite for build tooling
- WebSocket API

**Key Components:**
- `App`: Main application component
- `WebSocketService`: Service for WebSocket communication

## Data Flow

### Command Execution Flow

```
Mobile Client                    Relay Server                    PC Agent
     │                               │                              │
     │─── Command (prompt) ─────────▶│                              │
     │                               │─── Forward Command ─────────▶│
     │                               │                              │
     │                               │                              │─── Execute ───▶ OpenCode
     │                               │                              │
     │                               │◀─── Stream Chunk ────────────│
     │◀─── Stream Chunk ─────────────│                              │
     │                               │                              │
     │                               │◀─── Stream End ──────────────│
     │◀─── Stream End ───────────────│                              │
```

### Connection Lifecycle

```
1. Client initiates WebSocket connection
2. Server accepts and assigns connection ID
3. Client sends AUTH_REQUEST with token
4. Server validates token and sends AUTH_RESPONSE
5. Client is now authenticated and can send/receive messages
6. Heartbeat mechanism keeps connection alive
7. On disconnect, client attempts automatic reconnection
```

## Security Model

### Authentication

- Token-based authentication for all connections
- Single shared token for simplicity (can be extended to per-user tokens)
- Auth token must be kept secret and transmitted over secure connections

### Connection Security

- Use WSS (WebSocket Secure) in production
- Token validation before accepting any messages
- Connection timeout for inactive connections

### Message Security

- Message size limits to prevent abuse
- Input validation on all received messages
- Session isolation between different mobile clients

## Scalability Considerations

### Horizontal Scaling

The relay server can be scaled horizontally by:
- Using a load balancer to distribute connections
- Implementing sticky sessions for WebSocket connections
- Using a message queue (Redis, RabbitMQ) for inter-server communication

### Connection Limits

- Configurable max connections per server
- Connection pooling for efficient resource usage
- Automatic cleanup of stale connections

## Extensibility

### Plugin Architecture

The PC agent uses a plugin architecture that allows:
- Adding new command handlers
- Integrating with different AI providers
- Customizing message processing

### Custom Message Types

New message types can be added by:
- Extending the MessageType enum
- Adding handlers in the MessageRouter
- Implementing corresponding client-side handling

## Configuration

All components are configurable via environment variables:

| Component | Config File | Key Variables |
|-----------|-------------|---------------|
| Relay Server | `.env` | RELAY_PORT, RELAY_AUTH_TOKEN |
| PC Agent | `.env` | RELAY_URL, AUTH_TOKEN, SESSION_ID |
| Mobile Web | `.env` | VITE_RELAY_URL, VITE_AUTH_TOKEN |

## Deployment Options

### Docker Compose

Simplest deployment using Docker Compose for all components.

### Manual Deployment

Deploy each component separately for more control.

### FRP (optional)

The PC agent connects **outbound** to the relay, so the PC usually does not need a public IP. Use FRP only when the **relay server** is on a private network or you must expose an internal WebSocket endpoint.
