# API Reference

**English** | [中文](./api_CN.md)

## WebSocket Protocol

All communication between components uses WebSocket with JSON messages.

### Connection URLs

| Component | URL pattern | Example |
|-----------|-------------|---------|
| PC agent | `ws://host:port/pc?sessionId={id}` | `ws://localhost:8080/pc?sessionId=agent-001` |
| Mobile client | `ws://host:port/mobile?sessionId={id}` | `ws://localhost:8080/mobile?sessionId=mobile-001` |

Path detection on connect: URLs containing `/pc` or `/agent` are treated as PC agents; otherwise mobile clients (`relay-server/src/server.ts`).

## Message Types

### Base Message Structure

All messages follow this base structure:

```typescript
interface BaseMessage {
  id: string;        // Unique message ID (UUID)
  type: string;      // Message type
  timestamp: number; // Unix timestamp in milliseconds
}
```

### Authentication

#### AUTH_REQUEST

Sent by client to authenticate.

```typescript
interface AuthRequestMessage extends BaseMessage {
  type: 'auth_request';
  connectionType: 'pc_agent' | 'mobile_client';
  token: string;           // Authentication token
  sessionId: string;       // Session identifier
  agentName?: string;      // Display name (PC agent only)
}
```

#### AUTH_RESPONSE

Sent by server in response to authentication.

```typescript
interface AuthResponseMessage extends BaseMessage {
  type: 'auth_response';
  success: boolean;        // Whether auth succeeded
  connectionId?: string;   // Assigned connection ID
  error?: string;          // Error message if failed
}
```

### Commands

#### COMMAND

Sent by mobile client to execute a command on PC agent.

```typescript
interface CommandMessage extends BaseMessage {
  type: 'command';
  sessionId: string;       // Target session
  targetAgentId: string;   // Target agent ID
  payload: {
    action: 'execute' | 'cancel' | 'status';
    prompt?: string;       // User prompt (for execute)
    options?: object;      // Additional options
  };
}
```

### Results

#### RESULT

Sent by PC agent with command result.

```typescript
interface ResultMessage extends BaseMessage {
  type: 'result';
  sessionId: string;       // Source session
  payload: {
    status: 'success' | 'error' | 'partial';
    data?: any;            // Result data
    error?: string;        // Error message
  };
}
```

#### STREAM_CHUNK

Sent by PC agent during streaming execution.

```typescript
interface StreamChunkMessage extends BaseMessage {
  type: 'stream_chunk';
  sessionId: string;       // Source session
  chunk: string;           // Chunk content
  chunkIndex: number;      // Chunk sequence number
}
```

#### STREAM_END

Sent by PC agent when streaming is complete.

```typescript
interface StreamEndMessage extends BaseMessage {
  type: 'stream_end';
  sessionId: string;       // Source session
}
```

### Heartbeat

#### PING

Sent by server to check connection health.

```typescript
interface PingMessage extends BaseMessage {
  type: 'ping';
}
```

#### PONG

Sent by client in response to ping.

```typescript
interface PongMessage extends BaseMessage {
  type: 'pong';
}
```

### Errors

#### ERROR

Sent when an error occurs.

```typescript
interface ErrorMessage extends BaseMessage {
  type: 'error';
  requestId?: string;      // Original request ID
  error: string;           // Error message
}
```

## Environment Variables

### Relay Server

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `RELAY_HOST` | No | `0.0.0.0` | Server host address |
| `RELAY_PORT` | No | `8080` | Server port |
| `RELAY_AUTH_TOKEN` | Yes | - | Authentication token |
| `RELAY_HEARTBEAT_INTERVAL` | No | `30000` | Heartbeat interval (ms) |
| `RELAY_CONNECTION_TIMEOUT` | No | `300000` | Connection timeout (ms) |
| `RELAY_MAX_MESSAGE_SIZE` | No | `1048576` | Max message size (bytes) |
| `RELAY_DEBUG` | No | `false` | Enable debug logging |

### PC Agent

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `RELAY_URL` | Yes | - | Relay server WebSocket URL |
| `AUTH_TOKEN` | Yes | - | Authentication token |
| `SESSION_ID` | Yes | - | Unique session ID |
| `AGENT_NAME` | No | `My OpenCode Agent` | Agent display name |
| `RECONNECT_INTERVAL` | No | `5000` | Reconnect interval (ms) |
| `MAX_RECONNECT_ATTEMPTS` | No | `0` | Max reconnect attempts (0=infinite) |
| `WORK_DIR` | No | `.` | OpenCode working directory |
| `DEBUG` | No | `false` | Enable debug logging |

### Mobile Web

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `VITE_RELAY_URL` | No | `ws://localhost:8080` | Relay server URL |
| `VITE_AUTH_TOKEN` | No | `your-token` | Authentication token |
| `VITE_SESSION_ID` | No | `mobile-{timestamp}` | Session ID |
| `VITE_DEBUG` | No | `false` | Enable debug logging |

## Error Codes

| Code | Description |
|------|-------------|
| 1000 | Normal closure |
| 1001 | Server shutting down |
| 1008 | Authentication failed / Policy violation |

## Rate Limiting

Current implementation does not include rate limiting. For production use, consider:
- Implementing message rate limits per connection
- Adding connection limits per IP
- Using a reverse proxy with rate limiting (e.g., Nginx)
