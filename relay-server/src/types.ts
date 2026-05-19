/**
 * @fileoverview Type definitions for the relay server
 * @module types
 */

import type { WebSocket } from 'ws';

/**
 * Connection type enumeration
 * Defines the type of WebSocket connection
 */
export enum ConnectionType {
  /** PC agent connection - receives commands and sends results */
  PC_AGENT = 'pc_agent',
  /** Mobile client connection - sends commands and receives results */
  MOBILE_CLIENT = 'mobile_client',
}

/**
 * Connection status enumeration
 * Tracks the current state of a connection
 */
export enum ConnectionStatus {
  /** Connection is being established */
  CONNECTING = 'connecting',
  /** Connection is active and ready */
  CONNECTED = 'connected',
  /** Connection is closing */
  CLOSING = 'closing',
  /** Connection has been closed */
  CLOSED = 'closed',
  /** Connection encountered an error */
  ERROR = 'error',
}

/**
 * Message types for communication between components
 */
export enum MessageType {
  /** Authentication request from client */
  AUTH_REQUEST = 'auth_request',
  /** Authentication response from server */
  AUTH_RESPONSE = 'auth_response',
  /** Command from mobile to PC */
  COMMAND = 'command',
  /** Result from PC to mobile */
  RESULT = 'result',
  /** Streaming data chunk */
  STREAM_CHUNK = 'stream_chunk',
  /** Stream completed */
  STREAM_END = 'stream_end',
  /** Error message */
  ERROR = 'error',
  /** Heartbeat ping */
  PING = 'ping',
  /** Heartbeat pong */
  PONG = 'pong',
  /** Connection registered */
  REGISTERED = 'registered',
  /** Connection unregistered */
  UNREGISTERED = 'unregistered',
}

/**
 * Base message interface
 * All messages extend this interface
 */
export interface BaseMessage {
  /** Unique message identifier */
  id: string;
  /** Message type */
  type: MessageType;
  /** Timestamp when message was created */
  timestamp: number;
}

/**
 * Authentication request message
 */
export interface AuthRequestMessage extends BaseMessage {
  type: MessageType.AUTH_REQUEST;
  /** Connection type (PC or mobile) */
  connectionType: ConnectionType;
  /** Authentication token */
  token: string;
  /** Optional session ID for mobile clients */
  sessionId?: string;
}

/**
 * Authentication response message
 */
export interface AuthResponseMessage extends BaseMessage {
  type: MessageType.AUTH_RESPONSE;
  /** Whether authentication was successful */
  success: boolean;
  /** Assigned connection ID */
  connectionId?: string;
  /** Error message if authentication failed */
  error?: string;
}

/**
 * Command message from mobile to PC
 */
export interface CommandMessage extends BaseMessage {
  type: MessageType.COMMAND;
  /** Target PC agent connection ID */
  targetAgentId: string;
  /** Session ID for tracking */
  sessionId: string;
  /** Command payload (prompt, action, etc.) */
  payload: CommandPayload;
}

/**
 * Command payload structure
 */
export interface CommandPayload {
  /** Command type */
  action: 'execute' | 'cancel' | 'status';
  /** User prompt or input */
  prompt?: string;
  /** Additional options */
  options?: Record<string, unknown>;
}

/**
 * Result message from PC to mobile
 */
export interface ResultMessage extends BaseMessage {
  type: MessageType.RESULT;
  /** Source PC agent connection ID */
  sourceAgentId: string;
  /** Session ID for tracking */
  sessionId: string;
  /** Result payload */
  payload: ResultPayload;
}

/**
 * Result payload structure
 */
export interface ResultPayload {
  /** Result status */
  status: 'success' | 'error' | 'partial';
  /** Result data */
  data?: unknown;
  /** Error message if failed */
  error?: string;
}

/**
 * Stream chunk message for streaming responses
 */
export interface StreamChunkMessage extends BaseMessage {
  type: MessageType.STREAM_CHUNK;
  /** Source PC agent connection ID */
  sourceAgentId: string;
  /** Session ID for tracking */
  sessionId: string;
  /** Chunk data */
  chunk: string;
  /** Chunk index for ordering */
  chunkIndex: number;
}

/**
 * Connection metadata
 */
export interface ConnectionInfo {
  /** Unique connection identifier */
  id: string;
  /** Connection type */
  type: ConnectionType;
  /** Connection status */
  status: ConnectionStatus;
  /** WebSocket instance */
  ws: WebSocket;
  /** Session ID (for mobile clients) */
  sessionId?: string;
  /** Connected at timestamp */
  connectedAt: number;
  /** Last activity timestamp */
  lastActivity: number;
}

/**
 * Server configuration options
 */
export interface ServerConfig {
  /** Server host address */
  host: string;
  /** Server port */
  port: number;
  /** Authentication token for clients */
  authToken: string;
  /** Heartbeat interval in milliseconds */
  heartbeatInterval: number;
  /** Connection timeout in milliseconds */
  connectionTimeout: number;
  /** Maximum message size in bytes */
  maxMessageSize: number;
  /** Enable debug logging */
  debug: boolean;
}

/**
 * Event emitter types
 */
export interface ServerEvents {
  /** Emitted when a PC agent connects */
  'agent:connected': (info: ConnectionInfo) => void;
  /** Emitted when a PC agent disconnects */
  'agent:disconnected': (info: ConnectionInfo) => void;
  /** Emitted when a mobile client connects */
  'client:connected': (info: ConnectionInfo) => void;
  /** Emitted when a mobile client disconnects */
  'client:disconnected': (info: ConnectionInfo) => void;
  /** Emitted when a message is received */
  'message:received': (message: BaseMessage, connection: ConnectionInfo) => void;
  /** Emitted when an error occurs */
  'error': (error: Error) => void;
}
