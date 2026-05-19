/**
 * @fileoverview Type definitions for mobile web app
 * @module types
 */

/**
 * Message types for mobile client communication
 */
export enum MobileMessageType {
  /** Authentication request */
  AUTH_REQUEST = 'auth_request',
  /** Authentication response */
  AUTH_RESPONSE = 'auth_response',
  /** Command to send to PC agent */
  COMMAND = 'command',
  /** Result from PC agent */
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
export interface BaseMessage {
  /** Message ID */
  id: string;
  /** Message type */
  type: MobileMessageType;
  /** Timestamp */
  timestamp: number;
}

/**
 * Chat message for UI display
 */
export interface ChatMessage {
  /** Unique message ID */
  id: string;
  /** Message role */
  role: 'user' | 'assistant' | 'system';
  /** Message content */
  content: string;
  /** Timestamp */
  timestamp: number;
  /** Whether the message is streaming */
  isStreaming?: boolean;
}

/**
 * Connection status
 */
export type ConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'error';

/**
 * Mobile client configuration
 */
export interface MobileConfig {
  /** Relay server WebSocket URL */
  relayUrl: string;
  /** Authentication token */
  authToken: string;
  /** Session ID */
  sessionId: string;
  /** Target PC agent session ID (optional, auto-pairs to first available if unset) */
  targetAgentId: string;
  /** Enable debug logging */
  debug: boolean;
}

/**
 * Stream state
 */
export interface StreamState {
  /** Whether currently streaming */
  isStreaming: boolean;
  /** Current stream content */
  content: string;
  /** Chunk count */
  chunkCount: number;
}
