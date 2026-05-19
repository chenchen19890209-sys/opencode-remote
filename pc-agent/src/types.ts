/**
 * @fileoverview Type definitions for the PC agent
 * @module types
 */

/**
 * PC Agent configuration options
 */
export interface PCAgentConfig {
  /** Relay server WebSocket URL */
  relayUrl: string;
  /** Authentication token */
  authToken: string;
  /** Session ID for this agent instance */
  sessionId: string;
  /** Agent display name */
  agentName: string;
  /** Reconnect interval in milliseconds */
  reconnectInterval: number;
  /** Maximum reconnect attempts (0 = infinite) */
  maxReconnectAttempts: number;
  /** Enable debug logging */
  debug: boolean;
  /** OpenCode working directory */
  workDir: string;
}

/**
 * Message types for PC agent communication
 */
export enum PCMessageType {
  /** Authentication request */
  AUTH_REQUEST = 'auth_request',
  /** Authentication response */
  AUTH_RESPONSE = 'auth_response',
  /** Command received from mobile */
  COMMAND = 'command',
  /** Result to send to mobile */
  RESULT = 'result',
  /** Stream chunk */
  STREAM_CHUNK = 'stream_chunk',
  /** Stream ended */
  STREAM_END = 'stream_end',
  /** Error message */
  ERROR = 'error',
  /** Ping */
  PING = 'ping',
  /** Pong */
  PONG = 'pong',
  /** Connection registered */
  REGISTERED = 'registered',
}

/**
 * Base message interface
 */
export interface PCBaseMessage {
  /** Message ID */
  id: string;
  /** Message type */
  type: PCMessageType;
  /** Timestamp */
  timestamp: number;
}

/**
 * Command message from mobile client
 */
export interface PCCommandMessage extends PCBaseMessage {
  type: PCMessageType.COMMAND;
  /** Session ID */
  sessionId: string;
  /** Command payload */
  payload: {
    /** Action type */
    action: 'execute' | 'cancel' | 'status';
    /** User prompt */
    prompt?: string;
    /** Additional options */
    options?: Record<string, unknown>;
  };
}

/**
 * Connection status enumeration
 */
export enum ConnectionStatus {
  /** Disconnected */
  DISCONNECTED = 'disconnected',
  /** Connecting */
  CONNECTING = 'connecting',
  /** Connected */
  CONNECTED = 'connected',
  /** Reconnecting */
  RECONNECTING = 'reconnecting',
  /** Error */
  ERROR = 'error',
}

/**
 * Event types for PC agent
 */
export interface PCAgentEvents {
  /** Emitted when connected to relay */
  connected: () => void;
  /** Emitted when disconnected */
  disconnected: () => void;
  /** Emitted when a command is received */
  command: (command: PCCommandMessage) => void;
  /** Emitted on error */
  error: (error: Error) => void;
  /** Emitted when status changes */
  statusChange: (status: ConnectionStatus) => void;
}
