/**
 * @fileoverview WebSocket Server - Main relay server implementation
 * @module RelayServer
 */

import { WebSocketServer, WebSocket } from 'ws';
import { EventEmitter } from 'events';
import {
  MessageType,
  BaseMessage,
  AuthRequestMessage,
  ConnectionType,
  ConnectionStatus,
  ServerConfig,
  ServerEvents,
} from './types';
import { ConnectionManager } from './connection-manager';
import { MessageRouter } from './message-router';
import { AuthHandler } from './auth-handler';

/**
 * Relay Server class
 * 
 * Main server class that orchestrates all components:
 * - WebSocket server for accepting connections
 * - Connection manager for tracking connections
 * - Message router for routing messages
 * - Auth handler for authentication
 * 
 * Emits events for connection lifecycle and message handling.
 * 
 * @class RelayServer
 * @extends EventEmitter
 */
export class RelayServer extends EventEmitter {
  /** WebSocket server instance */
  private wss: WebSocketServer | null;

  /** Connection manager instance */
  private connectionManager: ConnectionManager;

  /** Message router instance */
  private messageRouter: MessageRouter;

  /** Auth handler instance */
  private authHandler: AuthHandler;

  /** Server configuration */
  private config: ServerConfig;

  /** Whether the server is running */
  private isRunning: boolean;

  /** Heartbeat interval timer */
  private heartbeatTimer: NodeJS.Timeout | null;

  /** Cleanup interval timer */
  private cleanupTimer: NodeJS.Timeout | null;

  /**
   * Creates a new RelayServer instance
   * 
   * @param config - Server configuration options
   */
  constructor(config: ServerConfig) {
    super();

    this.wss = null;
    this.config = config;
    this.isRunning = false;
    this.heartbeatTimer = null;
    this.cleanupTimer = null;

    // Initialize components
    this.connectionManager = new ConnectionManager(config);
    this.messageRouter = new MessageRouter(this.connectionManager, config);
    this.authHandler = new AuthHandler(config);

    console.log('[RelayServer] Initialized with config:', {
      host: config.host,
      port: config.port,
      debug: config.debug,
    });
  }

  /**
   * Starts the WebSocket server
   * 
   * Creates the WebSocket server, sets up connection handling,
   * and starts periodic tasks (heartbeat, cleanup).
   * 
   * @returns Promise that resolves when the server is listening
   */
  public async start(): Promise<void> {
    if (this.isRunning) {
      console.warn('[RelayServer] Server is already running');
      return;
    }

    return new Promise((resolve, reject) => {
      try {
        // Create WebSocket server
        this.wss = new WebSocketServer({
          host: this.config.host,
          port: this.config.port,
          maxPayload: this.config.maxMessageSize,
        });

        // Set up connection handler
        this.wss.on('connection', (ws, request) => {
          this.handleNewConnection(ws, request);
        });

        // Set up error handler
        this.wss.on('error', (error) => {
          console.error('[RelayServer] WebSocket server error:', error);
          this.emit('error', error);
        });

        // Set up listening handler
        this.wss.on('listening', () => {
          console.log(
            `[RelayServer] Server listening on ${this.config.host}:${this.config.port}`
          );

          this.isRunning = true;

          // Start periodic tasks
          this.startHeartbeat();
          this.startCleanup();

          resolve();
        });
      } catch (error) {
        console.error('[RelayServer] Failed to start server:', error);
        reject(error);
      }
    });
  }

  /**
   * Stops the WebSocket server
   * 
   * Gracefully closes all connections and stops the server.
   * 
   * @returns Promise that resolves when the server is stopped
   */
  public async stop(): Promise<void> {
    if (!this.isRunning || !this.wss) {
      console.warn('[RelayServer] Server is not running');
      return;
    }

    return new Promise((resolve) => {
      console.log('[RelayServer] Stopping server...');

      // Stop periodic tasks
      this.stopHeartbeat();
      this.stopCleanup();

      // Close all connections
      this.connectionManager.closeAll();
      this.authHandler.clearAll();
      this.parseErrorCount.clear();

      // Close the WebSocket server (wss is non-null: guarded above)
      const wss = this.wss!;
      wss.close(() => {
        console.log('[RelayServer] Server stopped');
        this.isRunning = false;
        this.wss = null;
        resolve();
      });
    });
  }

  /**
   * Handles a new WebSocket connection
   * 
   * Sets up message handlers, registers the connection,
   * and waits for authentication.
   * 
   * @param ws - The new WebSocket connection
   * @param request - The HTTP request that initiated the connection
   */
  private handleNewConnection(ws: WebSocket, request: any): void {
    console.log('[RelayServer] New connection attempt');

    // Determine connection type from URL path
    const url = request.url || '';
    let connectionType: ConnectionType;

    if (url.includes('/pc') || url.includes('/agent')) {
      connectionType = ConnectionType.PC_AGENT;
    } else {
      connectionType = ConnectionType.MOBILE_CLIENT;
    }

    // Extract session ID from query params if present
    const sessionId = this.extractSessionId(url);

    // Register the connection
    const connectionId = this.connectionManager.registerConnection(
      ws,
      connectionType,
      sessionId
    );

    // Set up message handler
    ws.on('message', (data) => {
      this.handleMessage(data, connectionId, ws);
    });

    // Set up close handler
    ws.on('close', () => {
      this.handleDisconnect(connectionId);
    });

    // Set up error handler
    ws.on('error', (error) => {
      console.error(
        `[RelayServer] Connection error ${connectionId}:`,
        error
      );
      this.emit('error', error);
    });

    // Send welcome message
    const welcomeMsg = {
      id: `welcome-${Date.now()}`,
      type: MessageType.REGISTERED,
      timestamp: Date.now(),
      connectionId,
      connectionType,
    };

    ws.send(JSON.stringify(welcomeMsg));

    console.log(
      `[RelayServer] Connection registered: ${connectionId} (type: ${connectionType})`
    );
  }

  /** Track consecutive parse errors per connection */
  private parseErrorCount: Map<string, number> = new Map();

  /**
   * Handles an incoming message from a client
   *
   * Parses the message, validates authentication, and routes it.
   *
   * @param data - The raw message data
   * @param connectionId - The ID of the sending connection
   * @param ws - The WebSocket of the sending connection
   */
  private handleMessage(
    data: Buffer | ArrayBuffer | Buffer[],
    connectionId: string,
    ws: WebSocket
  ): void {
    try {
      const raw = data.toString().trim();

      // Ignore empty messages (some clients send empty ping frames)
      if (raw === '') {
        return;
      }

      // Parse the message
      const message: BaseMessage = JSON.parse(raw);

      // Reset parse error count on successful parse
      this.parseErrorCount.delete(connectionId);

      if (this.config.debug) {
        console.debug(
          `[RelayServer] Received message from ${connectionId}: ${message.type}`
        );
      }

      // Handle authentication request
      if (message.type === MessageType.AUTH_REQUEST) {
        this.authHandler.processAuthRequest(
          message as AuthRequestMessage,
          connectionId,
          ws
        );
        return;
      }

      // Check if connection is authenticated
      if (!this.authHandler.isAuthenticated(connectionId)) {
        console.warn(
          `[RelayServer] Unauthenticated message from ${connectionId}`
        );

        ws.close(1008, 'Not authenticated');
        return;
      }

      // Get connection info
      const connection = this.connectionManager.getConnection(connectionId);

      if (!connection) {
        console.warn(
          `[RelayServer] Connection not found: ${connectionId}`
        );
        return;
      }

      // Emit message received event
      this.emit('message:received', message, connection);

      // Route the message
      this.messageRouter.routeMessage(message, connection);
    } catch (error) {
      // Track consecutive parse errors per connection
      const errCount = (this.parseErrorCount.get(connectionId) || 0) + 1;
      this.parseErrorCount.set(connectionId, errCount);

      const raw = data.toString().substring(0, 200);
      console.error(
        `[RelayServer] Error handling message from ${connectionId} (attempt ${errCount}):`,
        error instanceof Error ? error.message : error,
        `| raw: ${raw}`
      );

      // Close connection after too many bad messages
      if (errCount >= 5) {
        console.warn(
          `[RelayServer] Closing connection ${connectionId} after ${errCount} bad messages`
        );
        try {
          ws.close(1008, 'Too many invalid messages');
        } catch (_) {
          // ignore close errors
        }
        this.parseErrorCount.delete(connectionId);
        return;
      }

      // Send error response
      try {
        const errorMsg = {
          id: `error-${Date.now()}`,
          type: MessageType.ERROR,
          timestamp: Date.now(),
          error: 'Invalid message format',
        };

        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify(errorMsg));
        }
      } catch (sendError) {
        console.error('[RelayServer] Error sending error message:', sendError);
      }
    }
  }

  /**
   * Handles a client disconnecting
   * 
   * Cleans up connection state and emits events.
   * 
   * @param connectionId - The ID of the disconnected connection
   */
  private handleDisconnect(connectionId: string): void {
    console.log(`[RelayServer] Connection disconnected: ${connectionId}`);

    // Clean up parse error tracking
    this.parseErrorCount.delete(connectionId);

    // Get connection info before removing
    const connection = this.connectionManager.getConnection(connectionId);

    if (connection) {
      // Emit disconnect event
      if (connection.type === ConnectionType.PC_AGENT) {
        this.emit('agent:disconnected', connection);
      } else {
        this.emit('client:disconnected', connection);
      }
    }

    // Remove from authenticated set
    this.authHandler.removeAuthenticated(connectionId);

    // Remove from connection manager (also happens on ws.close)
    this.connectionManager.removeConnection(connectionId);
  }

  /**
   * Extracts session ID from URL
   * 
   * @param url - The URL to extract from
   * @returns The session ID or undefined
   */
  private extractSessionId(url: string): string | undefined {
    try {
      const urlObj = new URL(url, 'http://localhost');
      return urlObj.searchParams.get('sessionId') || undefined;
    } catch {
      return undefined;
    }
  }

  /**
   * Starts the heartbeat timer
   * 
   * Periodically sends ping messages to all connections
   * to keep them alive and detect stale connections.
   */
  private startHeartbeat(): void {
    this.heartbeatTimer = setInterval(() => {
      const activeConnections = this.connectionManager.getActiveAgents();

      for (const connection of activeConnections) {
        try {
          if (connection.ws.readyState === WebSocket.OPEN) {
            const pingMsg = {
              id: `ping-${Date.now()}`,
              type: MessageType.PING,
              timestamp: Date.now(),
            };

            connection.ws.send(JSON.stringify(pingMsg));
          }
        } catch (error) {
          console.error(
            `[RelayServer] Error sending heartbeat to ${connection.id}:`,
            error
          );
        }
      }
    }, this.config.heartbeatInterval);

    if (this.config.debug) {
      console.debug(
        `[RelayServer] Heartbeat started (interval: ${this.config.heartbeatInterval}ms)`
      );
    }
  }

  /**
   * Stops the heartbeat timer
   */
  private stopHeartbeat(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;

      if (this.config.debug) {
        console.debug('[RelayServer] Heartbeat stopped');
      }
    }
  }

  /**
   * Starts the cleanup timer
   * 
   * Periodically cleans up stale connections.
   */
  private startCleanup(): void {
    // Run cleanup every minute
    const cleanupInterval = 60000;

    this.cleanupTimer = setInterval(() => {
      const cleaned = this.connectionManager.cleanupStaleConnections();

      if (cleaned > 0) {
        console.log(
          `[RelayServer] Cleaned up ${cleaned} stale connections`
        );
      }
    }, cleanupInterval);

    if (this.config.debug) {
      console.debug(
        `[RelayServer] Cleanup timer started (interval: ${cleanupInterval}ms)`
      );
    }
  }

  /**
   * Stops the cleanup timer
   */
  private stopCleanup(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;

      if (this.config.debug) {
        console.debug('[RelayServer] Cleanup timer stopped');
      }
    }
  }

  /**
   * Gets the connection manager instance
   * 
   * @returns The ConnectionManager instance
   */
  public getConnectionManager(): ConnectionManager {
    return this.connectionManager;
  }

  /**
   * Gets the message router instance
   * 
   * @returns The MessageRouter instance
   */
  public getMessageRouter(): MessageRouter {
    return this.messageRouter;
  }

  /**
   * Gets the auth handler instance
   * 
   * @returns The AuthHandler instance
   */
  public getAuthHandler(): AuthHandler {
    return this.authHandler;
  }

  /**
   * Gets the server configuration
   * 
   * @returns The ServerConfig object
   */
  public getConfig(): ServerConfig {
    return this.config;
  }

  /**
   * Checks if the server is running
   * 
   * @returns True if the server is running
   */
  public getIsRunning(): boolean {
    return this.isRunning;
  }
}
