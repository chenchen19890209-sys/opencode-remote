/**
 * @fileoverview WebSocket Service - Manages WebSocket connection for mobile client
 * @module WebSocketService
 */

import { v4 as uuidv4 } from 'uuid';
import {
  MobileMessageType,
  BaseMessage,
  MobileConfig,
  ConnectionStatus,
} from '../types';

/**
 * WebSocket Service class
 * 
 * Manages the WebSocket connection to the relay server.
 * Handles connection lifecycle, message sending/receiving, and reconnection.
 * 
 * @class WebSocketService
 */
export class WebSocketService {
  /** Service configuration */
  private config: MobileConfig;

  /** WebSocket instance */
  private ws: WebSocket | null;

  /** Current connection status */
  private status: ConnectionStatus;

  /** Message handlers map */
  private messageHandlers: Map<MobileMessageType, Function[]>;

  /** Connection event handlers */
  private connectHandlers: Function[];
  private disconnectHandlers: Function[];
  private errorHandlers: Function[];
  private statusHandlers: Function[];

  /** Reconnect timer */
  private reconnectTimer: number | null;

  /** Whether to attempt reconnection */
  private shouldReconnect: boolean;

  /**
   * Creates a new WebSocketService instance
   * 
   * @param config - Mobile client configuration
   */
  constructor(config: MobileConfig) {
    this.config = config;
    this.ws = null;
    this.status = 'disconnected';
    this.messageHandlers = new Map();
    this.connectHandlers = [];
    this.disconnectHandlers = [];
    this.errorHandlers = [];
    this.statusHandlers = [];
    this.reconnectTimer = null;
    this.shouldReconnect = true;

    if (config.debug) {
      console.debug('[WebSocketService] Initialized');
    }
  }

  /**
   * Connects to the relay server
   * 
   * Creates a WebSocket connection and sets up event handlers.
   * 
   * @returns Promise that resolves when connected
   */
  public connect(): Promise<void> {
    if (this.status === 'connected') {
      console.warn('[WebSocketService] Already connected');
      return Promise.resolve();
    }

    this.setStatus('connecting');
    this.shouldReconnect = true;

    return new Promise((resolve, reject) => {
      try {
        const url = `${this.config.relayUrl}/mobile?sessionId=${this.config.sessionId}`;

        if (this.config.debug) {
          console.debug(`[WebSocketService] Connecting to ${url}`);
        }

        this.ws = new WebSocket(url);

        this.ws.onopen = () => {
          console.log('[WebSocketService] Connection opened');
          this.sendAuthRequest();
        };

        this.ws.onmessage = (event) => {
          this.handleMessage(event.data);
        };

        this.ws.onclose = (event) => {
          console.log(
            `[WebSocketService] Connection closed: ${event.code} ${event.reason}`
          );
          this.handleDisconnect();
        };

        this.ws.onerror = (error) => {
          console.error('[WebSocketService] Connection error:', error);
          this.notifyErrorHandlers(error);
          reject(error);
        };

        const checkConnected = () => {
          if (this.status === 'connected') {
            resolve();
          } else if (this.status === 'error') {
            reject(new Error('Connection failed'));
          } else {
            setTimeout(checkConnected, 100);
          }
        };
        checkConnected();
      } catch (error) {
        console.error('[WebSocketService] Failed to connect:', error);
        reject(error);
      }
    });
  }

  /**
   * Disconnects from the relay server
   */
  public disconnect(): void {
    console.log('[WebSocketService] Disconnecting...');

    this.shouldReconnect = false;
    this.clearReconnectTimer();

    if (this.ws) {
      this.ws.close(1000, 'Client disconnecting');
      this.ws = null;
    }

    this.setStatus('disconnected');
    this.notifyDisconnectHandlers();
  }

  /**
   * Sends a message to the relay server
   * 
   * @param message - The message to send
   * @returns True if the message was sent successfully
   */
  public sendMessage(message: BaseMessage): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      console.warn('[WebSocketService] Cannot send message, not connected');
      return false;
    }

    try {
      const data = JSON.stringify(message);
      this.ws.send(data);

      if (this.config.debug) {
        console.debug(
          `[WebSocketService] Sent message: ${message.type} (${data.length} bytes)`
        );
      }

      return true;
    } catch (error) {
      console.error('[WebSocketService] Error sending message:', error);
      return false;
    }
  }

  /**
   * Sends a command to the PC agent
   * 
   * @param prompt - The user prompt
   * @param targetAgentId - Target agent ID (optional)
   * @returns The message ID
   */
  public sendCommand(prompt: string, targetAgentId?: string): string {
    const messageId = uuidv4();

    const message: BaseMessage = {
      id: messageId,
      type: MobileMessageType.COMMAND,
      timestamp: Date.now(),
    };

    const fullMessage = {
      ...message,
      sessionId: this.config.sessionId,
      targetAgentId: targetAgentId || this.config.targetAgentId || '',
      payload: {
        action: 'execute',
        prompt,
      },
    };

    this.sendMessage(fullMessage);

    if (this.config.debug) {
      console.debug(`[WebSocketService] Sent command: ${messageId}`);
    }

    return messageId;
  }

  /**
   * Sends an authentication request
   */
  private sendAuthRequest(): void {
    const message: BaseMessage = {
      id: uuidv4(),
      type: MobileMessageType.AUTH_REQUEST,
      timestamp: Date.now(),
    };

    const fullMessage = {
      ...message,
      connectionType: 'mobile_client',
      token: this.config.authToken,
      sessionId: this.config.sessionId,
    };

    this.sendMessage(fullMessage);
  }

  /**
   * Handles an incoming message
   * 
   * @param data - The raw message data
   */
  private handleMessage(data: string): void {
    try {
      const message: BaseMessage = JSON.parse(data);

      if (this.config.debug) {
        console.debug(`[WebSocketService] Received: ${message.type}`);
      }

      if (message.type === MobileMessageType.AUTH_RESPONSE) {
        this.handleAuthResponse(message);
        return;
      }

      const handlers = this.messageHandlers.get(message.type) || [];
      for (const handler of handlers) {
        handler(message);
      }
    } catch (error) {
      console.error('[WebSocketService] Error handling message:', error);
    }
  }

  /**
   * Handles authentication response
   * 
   * @param message - The auth response message
   */
  private handleAuthResponse(message: BaseMessage): void {
    const authMsg = message as any;

    if (authMsg.success) {
      console.log('[WebSocketService] Authentication successful');
      this.setStatus('connected');
      this.notifyConnectHandlers();
    } else {
      console.error(
        '[WebSocketService] Authentication failed:',
        authMsg.error
      );
      this.setStatus('error');
      this.disconnect();
    }
  }

  /**
   * Handles disconnection
   */
  private handleDisconnect(): void {
    this.ws = null;
    this.setStatus('disconnected');
    this.notifyDisconnectHandlers();

    if (this.shouldReconnect) {
      this.attemptReconnect();
    }
  }

  /**
   * Attempts to reconnect
   */
  private attemptReconnect(): void {
    const delay = 3000;

    console.log(`[WebSocketService] Reconnecting in ${delay}ms...`);

    this.reconnectTimer = window.setTimeout(() => {
      console.log('[WebSocketService] Attempting reconnection...');
      this.connect().catch((error) => {
        console.error('[WebSocketService] Reconnection failed:', error);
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
      this.notifyStatusHandlers(newStatus);
    }
  }

  /**
   * Registers a message handler
   * 
   * @param type - The message type to handle
   * @param handler - The handler function
   */
  public onMessage(
    type: MobileMessageType,
    handler: (message: BaseMessage) => void
  ): void {
    if (!this.messageHandlers.has(type)) {
      this.messageHandlers.set(type, []);
    }
    this.messageHandlers.get(type)!.push(handler);
  }

  /**
   * Registers a connect handler
   * 
   * @param handler - The handler function
   */
  public onConnect(handler: () => void): void {
    this.connectHandlers.push(handler);
  }

  /**
   * Registers a disconnect handler
   * 
   * @param handler - The handler function
   */
  public onDisconnect(handler: () => void): void {
    this.disconnectHandlers.push(handler);
  }

  /**
   * Registers an error handler
   * 
   * @param handler - The handler function
   */
  public onError(handler: (error: any) => void): void {
    this.errorHandlers.push(handler);
  }

  /**
   * Registers a status change handler
   * 
   * @param handler - The handler function
   */
  public onStatusChange(handler: (status: ConnectionStatus) => void): void {
    this.statusHandlers.push(handler);
  }

  /**
   * Notifies connect handlers
   */
  private notifyConnectHandlers(): void {
    for (const handler of this.connectHandlers) {
      handler();
    }
  }

  /**
   * Notifies disconnect handlers
   */
  private notifyDisconnectHandlers(): void {
    for (const handler of this.disconnectHandlers) {
      handler();
    }
  }

  /**
   * Notifies error handlers
   * 
   * @param error - The error
   */
  private notifyErrorHandlers(error: any): void {
    for (const handler of this.errorHandlers) {
      handler(error);
    }
  }

  /**
   * Notifies status change handlers
   * 
   * @param status - The new status
   */
  private notifyStatusHandlers(status: ConnectionStatus): void {
    for (const handler of this.statusHandlers) {
      handler(status);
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
   * Checks if connected
   * 
   * @returns True if connected
   */
  public isConnected(): boolean {
    return this.status === 'connected';
  }
}
