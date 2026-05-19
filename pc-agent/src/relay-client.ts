/**
 * @fileoverview Relay Client - WebSocket client for connecting to relay server
 * @module RelayClient
 */

import WebSocket from 'ws';
import { EventEmitter } from 'events';
import { v4 as uuidv4 } from 'uuid';
import {
  PCAgentConfig,
  PCMessageType,
  PCBaseMessage,
  PCCommandMessage,
  ConnectionStatus,
  PCAgentEvents,
} from './types';

/**
 * Relay Client class
 * 
 * Manages the WebSocket connection to the relay server.
 * Handles connection lifecycle, reconnection, and message sending/receiving.
 * 
 * @class RelayClient
 * @extends EventEmitter
 */
export class RelayClient extends EventEmitter {
  /** Client configuration */
  private config: PCAgentConfig;

  /** WebSocket instance */
  private ws: WebSocket | null;

  /** Current connection status */
  private status: ConnectionStatus;

  /** Reconnect attempt counter */
  private reconnectAttempts: number;

  /** Reconnect timer */
  private reconnectTimer: NodeJS.Timeout | null;

  /** Whether the client should keep trying to reconnect */
  private shouldReconnect: boolean;

  /** Connection ID assigned by server */
  private connectionId: string | null;

  /**
   * Creates a new RelayClient instance
   * 
   * @param config - PC Agent configuration
   */
  constructor(config: PCAgentConfig) {
    super();

    this.config = config;
    this.ws = null;
    this.status = ConnectionStatus.DISCONNECTED;
    this.reconnectAttempts = 0;
    this.reconnectTimer = null;
    this.shouldReconnect = true;
    this.connectionId = null;

    if (config.debug) {
      console.debug('[RelayClient] Initialized with config:', {
        relayUrl: config.relayUrl,
        sessionId: config.sessionId,
        agentName: config.agentName,
      });
    }
  }

  /**
   * Connects to the relay server
   * 
   * Creates a WebSocket connection and sets up event handlers.
   * Automatically handles authentication after connection.
   * 
   * @returns Promise that resolves when connected and authenticated
   */
  public async connect(): Promise<void> {
    if (this.status === ConnectionStatus.CONNECTED) {
      console.warn('[RelayClient] Already connected');
      return;
    }

    this.setStatus(ConnectionStatus.CONNECTING);
    this.shouldReconnect = true;

    return new Promise((resolve, reject) => {
      try {
        // Build WebSocket URL with session ID
        const url = `${this.config.relayUrl}/pc?sessionId=${this.config.sessionId}`;

        if (this.config.debug) {
          console.debug(`[RelayClient] Connecting to ${url}`);
        }

        // Create WebSocket connection
        this.ws = new WebSocket(url);

        // Set up event handlers
        this.ws.on('open', () => {
          console.log('[RelayClient] WebSocket connection opened');
          this.sendAuthRequest();
        });

        this.ws.on('message', (data) => {
          this.handleMessage(data.toString());
        });

        this.ws.on('close', (code, reason) => {
          console.log(
            `[RelayClient] WebSocket closed: ${code} ${reason.toString()}`
          );
          this.handleDisconnect();
        });

        this.ws.on('error', (error) => {
          console.error('[RelayClient] WebSocket error:', error);
          this.emit('error', error);
          reject(error);
        });

        // Set a timeout for connection
        const timeout = setTimeout(() => {
          if (this.status !== ConnectionStatus.CONNECTED) {
            reject(new Error('Connection timeout'));
          }
        }, 10000);

        // Listen for connected event to resolve
        this.once('connected', () => {
          clearTimeout(timeout);
          resolve();
        });
      } catch (error) {
        console.error('[RelayClient] Failed to connect:', error);
        reject(error);
      }
    });
  }

  /**
   * Disconnects from the relay server
   * 
   * Closes the WebSocket connection and stops reconnection attempts.
   */
  public disconnect(): void {
    console.log('[RelayClient] Disconnecting...');

    this.shouldReconnect = false;
    this.clearReconnectTimer();

    if (this.ws) {
      this.ws.close(1000, 'Client disconnecting');
      this.ws = null;
    }

    this.setStatus(ConnectionStatus.DISCONNECTED);
    this.emit('disconnected');
  }

  /**
   * Sends a message to the relay server
   * 
   * @param message - The message to send
   * @returns True if the message was sent successfully
   */
  public sendMessage(message: PCBaseMessage): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      console.warn('[RelayClient] Cannot send message, not connected');
      return false;
    }

    try {
      const data = JSON.stringify(message);
      this.ws.send(data);

      if (this.config.debug) {
        console.debug(
          `[RelayClient] Sent message: ${message.type} (${data.length} bytes)`
        );
      }

      return true;
    } catch (error) {
      console.error('[RelayClient] Error sending message:', error);
      return false;
    }
  }

  /**
   * Sends an authentication request to the server
   * 
   * Called automatically after WebSocket connection is established.
   */
  private sendAuthRequest(): void {
    const authMessage: PCBaseMessage = {
      id: uuidv4(),
      type: PCMessageType.AUTH_REQUEST,
      timestamp: Date.now(),
    };

    // Add auth-specific fields
    const fullMessage = {
      ...authMessage,
      connectionType: 'pc_agent',
      token: this.config.authToken,
      sessionId: this.config.sessionId,
      agentName: this.config.agentName,
    };

    this.sendMessage(fullMessage);

    if (this.config.debug) {
      console.debug('[RelayClient] Sent authentication request');
    }
  }

  /**
   * Handles an incoming message from the server
   * 
   * @param data - The raw message data
   */
  private handleMessage(data: string): void {
    try {
      const message: PCBaseMessage = JSON.parse(data);

      if (this.config.debug) {
        console.debug(`[RelayClient] Received message: ${message.type}`);
      }

      switch (message.type) {
        case PCMessageType.AUTH_RESPONSE:
          this.handleAuthResponse(message);
          break;

        case PCMessageType.COMMAND:
          this.handleCommand(message as PCCommandMessage);
          break;

        case PCMessageType.PING:
          this.handlePing();
          break;

        case PCMessageType.REGISTERED:
          this.handleRegistered(message);
          break;

        default:
          if (this.config.debug) {
            console.debug(
              `[RelayClient] Unhandled message type: ${message.type}`
            );
          }
      }
    } catch (error) {
      console.error('[RelayClient] Error handling message:', error);
    }
  }

  /**
   * Handles authentication response from server
   * 
   * @param message - The auth response message
   */
  private handleAuthResponse(message: PCBaseMessage): void {
    const authMsg = message as any;

    if (authMsg.success) {
      console.log('[RelayClient] Authentication successful');
      this.connectionId = authMsg.connectionId || null;
      this.setStatus(ConnectionStatus.CONNECTED);
      this.reconnectAttempts = 0;
      this.emit('connected');
    } else {
      console.error(
        '[RelayClient] Authentication failed:',
        authMsg.error || 'Unknown error'
      );
      this.setStatus(ConnectionStatus.ERROR);
      this.disconnect();
    }
  }

  /**
   * Handles a command message from the server
   * 
   * Emits a 'command' event for the agent to process.
   * 
   * @param message - The command message
   */
  private handleCommand(message: PCCommandMessage): void {
    if (this.config.debug) {
      console.debug(
        `[RelayClient] Received command: ${message.payload.action}`
      );
    }

    this.emit('command', message);
  }

  /**
   * Handles a ping message from the server
   * 
   * Responds with a pong to keep the connection alive.
   */
  private handlePing(): void {
    const pongMessage: PCBaseMessage = {
      id: uuidv4(),
      type: PCMessageType.PONG,
      timestamp: Date.now(),
    };

    this.sendMessage(pongMessage);
  }

  /**
   * Handles a registered message from the server
   * 
   * @param message - The registered message
   */
  private handleRegistered(message: PCBaseMessage): void {
    const regMsg = message as any;
    this.connectionId = regMsg.connectionId || null;

    if (this.config.debug) {
      console.debug(
        `[RelayClient] Registered with server, connection ID: ${this.connectionId}`
      );
    }
  }

  /**
   * Handles WebSocket disconnection
   * 
   * Attempts to reconnect if configured to do so.
   */
  private handleDisconnect(): void {
    this.ws = null;
    this.setStatus(ConnectionStatus.DISCONNECTED);
    this.emit('disconnected');

    // Attempt reconnection
    if (this.shouldReconnect) {
      this.attemptReconnect();
    }
  }

  /**
   * Attempts to reconnect to the server
   * 
   * Uses exponential backoff for reconnection delays.
   */
  private attemptReconnect(): void {
    // Check max reconnect attempts
    if (
      this.config.maxReconnectAttempts > 0 &&
      this.reconnectAttempts >= this.config.maxReconnectAttempts
    ) {
      console.error(
        `[RelayClient] Max reconnect attempts (${this.config.maxReconnectAttempts}) reached`
      );
      this.setStatus(ConnectionStatus.ERROR);
      return;
    }

    this.reconnectAttempts++;
    this.setStatus(ConnectionStatus.RECONNECTING);

    // Calculate delay with exponential backoff
    const delay = Math.min(
      this.config.reconnectInterval * Math.pow(2, this.reconnectAttempts - 1),
      60000 // Max 60 seconds
    );

    console.log(
      `[RelayClient] Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts})`
    );

    this.reconnectTimer = setTimeout(() => {
      console.log('[RelayClient] Attempting reconnection...');
      this.connect().catch((error) => {
        console.error('[RelayClient] Reconnection failed:', error);
      });
    }, delay);
  }

  /**
   * Clears the reconnect timer
   */
  private clearReconnectTimer(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  /**
   * Updates the connection status
   * 
   * @param newStatus - The new status
   */
  private setStatus(newStatus: ConnectionStatus): void {
    if (this.status !== newStatus) {
      this.status = newStatus;
      this.emit('statusChange', newStatus);

      if (this.config.debug) {
        console.debug(`[RelayClient] Status changed to: ${newStatus}`);
      }
    }
  }

  /**
   * Gets the current connection status
   * 
   * @returns Current connection status
   */
  public getStatus(): ConnectionStatus {
    return this.status;
  }

  /**
   * Gets the connection ID assigned by the server
   * 
   * @returns Connection ID or null
   */
  public getConnectionId(): string | null {
    return this.connectionId;
  }

  /**
   * Checks if the client is connected
   * 
   * @returns True if connected
   */
  public isConnected(): boolean {
    return this.status === ConnectionStatus.CONNECTED;
  }
}
