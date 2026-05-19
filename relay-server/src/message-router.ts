/**
 * @fileoverview Message Router - Routes messages between PC agents and mobile clients
 * @module MessageRouter
 */

import { WebSocket } from 'ws';
import {
  MessageType,
  BaseMessage,
  CommandMessage,
  ResultMessage,
  StreamChunkMessage,
  ConnectionType,
  ConnectionInfo,
  ServerConfig,
} from './types';
import { ConnectionManager } from './connection-manager';

/**
 * Message Router class
 * 
 * Responsible for:
 * - Routing messages between PC agents and mobile clients
 * - Handling message validation and transformation
 * - Managing message queues for reliable delivery
 * - Broadcasting messages to multiple clients
 * 
 * @class MessageRouter
 */
export class MessageRouter {
  /** Connection manager instance for looking up connections */
  private connectionManager: ConnectionManager;

  /** Server configuration */
  private config: ServerConfig;

  /** Message queue for pending messages */
  private messageQueue: Map<string, BaseMessage[]>;

  /**
   * Creates a new MessageRouter instance
   * 
   * @param connectionManager - The ConnectionManager instance to use
   * @param config - Server configuration options
   */
  constructor(
    connectionManager: ConnectionManager,
    config: ServerConfig
  ) {
    this.connectionManager = connectionManager;
    this.config = config;
    this.messageQueue = new Map();

    if (config.debug) {
      console.debug('[MessageRouter] Initialized');
    }
  }

  /**
   * Routes an incoming message to its destination
   * 
   * This is the main entry point for message routing. It determines
   * the message type and routes it accordingly.
   * 
   * @param message - The message to route
   * @param senderConnection - The connection that sent the message
   * @returns True if the message was routed successfully, false otherwise
   */
  public routeMessage(
    message: BaseMessage,
    senderConnection: ConnectionInfo
  ): boolean {
    // Update sender activity
    this.connectionManager.updateActivity(senderConnection.id);

    if (this.config.debug) {
      console.debug(
        `[MessageRouter] Routing message: ${message.type} from ${senderConnection.id}`
      );
    }

    try {
      switch (message.type) {
        case MessageType.COMMAND:
          return this.routeCommand(message as CommandMessage, senderConnection);

        case MessageType.RESULT:
          return this.routeResult(message as ResultMessage, senderConnection);

        case MessageType.STREAM_CHUNK:
          return this.routeStreamChunk(
            message as StreamChunkMessage,
            senderConnection
          );

        case MessageType.PING:
          return this.handlePing(senderConnection);

        case MessageType.PONG:
          // PONG is a response to our PING, just update activity
          this.connectionManager.updateActivity(senderConnection.id);
          return true;

        case MessageType.STREAM_END:
          return this.routeStreamEnd(message, senderConnection);

        default:
          console.warn(
            `[MessageRouter] Unknown message type: ${message.type}`
          );
          return false;
      }
    } catch (error) {
      console.error(
        `[MessageRouter] Error routing message:`,
        error
      );
      return false;
    }
  }

  /**
   * Routes a command message from mobile client to PC agent
   * 
   * Commands are sent from mobile clients to request actions
   * from the PC agent (e.g., execute a prompt).
   * 
   * @param message - The command message
   * @param senderConnection - The mobile client connection
   * @returns True if the command was sent to the agent, false otherwise
   */
  private routeCommand(
    message: CommandMessage,
    senderConnection: ConnectionInfo
  ): boolean {
    const { targetAgentId, sessionId } = message;

    // Find the target PC agent connection:
    // 1. Try targetAgentId as a direct connection ID first
    // 2. Try targetAgentId as a PC agent session ID
    // 3. Try the sender's sessionId (for paired mobile-agent sessions)
    // 4. Fall back to the first available PC agent
    let agentConnection =
      this.connectionManager.getConnection(targetAgentId) ||
      this.connectionManager.getAgentBySession(targetAgentId) ||
      this.connectionManager.getAgentBySession(sessionId);

    if (!agentConnection) {
      const activeAgents = this.connectionManager.getActiveAgents();
      if (activeAgents.length > 0) {
        agentConnection = activeAgents[0];
        if (this.config.debug) {
          console.debug(
            `[MessageRouter] Auto-pairing to agent: ${agentConnection.id}`
          );
        }
      }
    }

    if (!agentConnection) {
      console.warn(
        `[MessageRouter] No PC agent available (target: ${targetAgentId}, session: ${sessionId})`
      );

      // Send error back to mobile client
      this.sendError(senderConnection.ws, message.id, 'No PC agent connected');
      return false;
    }

    // Check if agent connection is active
    if (!this.connectionManager.isConnectionActive(agentConnection.id)) {
      console.warn(
        `[MessageRouter] Target agent is not active: ${agentConnection.id}`
      );

      this.sendError(
        senderConnection.ws,
        message.id,
        'Agent is not connected'
      );
      return false;
    }

    // Forward the command to the PC agent
    return this.sendMessage(agentConnection.ws, message);
  }

  /**
   * Routes a result message from PC agent to mobile client
   * 
   * Results are sent from PC agents in response to commands.
   * 
   * @param message - The result message
   * @param senderConnection - The PC agent connection
   * @returns True if the result was sent to the client, false otherwise
   */
  private routeResult(
    message: ResultMessage,
    senderConnection: ConnectionInfo
  ): boolean {
    const { sessionId } = message;

    // Find all mobile clients for this session
    const clientConnections = this.connectionManager
      .getConnectionsByType(ConnectionType.MOBILE_CLIENT)
      .filter((conn) => conn.sessionId === sessionId);

    if (clientConnections.length === 0) {
      console.warn(
        `[MessageRouter] No mobile clients found for session: ${sessionId}`
      );
      return false;
    }

    // Send result to all clients in the session
    let success = true;
    for (const client of clientConnections) {
      if (!this.sendMessage(client.ws, message)) {
        success = false;
      }
    }

    return success;
  }

  /**
   * Routes a stream chunk message from PC agent to mobile client
   * 
   * Stream chunks are partial results sent during long-running operations.
   * 
   * @param message - The stream chunk message
   * @param senderConnection - The PC agent connection
   * @returns True if the chunk was sent, false otherwise
   */
  private routeStreamChunk(
    message: StreamChunkMessage,
    senderConnection: ConnectionInfo
  ): boolean {
    const { sessionId } = message;

    // Find all mobile clients for this session
    const clientConnections = this.connectionManager
      .getConnectionsByType(ConnectionType.MOBILE_CLIENT)
      .filter((conn) => conn.sessionId === sessionId);

    if (clientConnections.length === 0) {
      if (this.config.debug) {
        console.debug(
          `[MessageRouter] No clients for stream chunk, session: ${sessionId}`
        );
      }
      return false;
    }

    // Send chunk to all clients
    let success = true;
    for (const client of clientConnections) {
      if (!this.sendMessage(client.ws, message)) {
        success = false;
      }
    }

    return success;
  }

  /**
   * Routes a stream end message
   * 
   * Signals the end of a streaming response.
   * 
   * @param message - The stream end message
   * @param senderConnection - The PC agent connection
   * @returns True if the message was sent, false otherwise
   */
  private routeStreamEnd(
    message: BaseMessage,
    senderConnection: ConnectionInfo
  ): boolean {
    // Extract session ID from the message (assuming it has one)
    const sessionId = (message as any).sessionId;

    if (!sessionId) {
      console.warn('[MessageRouter] Stream end message missing sessionId');
      return false;
    }

    // Find all mobile clients for this session
    const clientConnections = this.connectionManager
      .getConnectionsByType(ConnectionType.MOBILE_CLIENT)
      .filter((conn) => conn.sessionId === sessionId);

    // Send to all clients
    let success = true;
    for (const client of clientConnections) {
      if (!this.sendMessage(client.ws, message)) {
        success = false;
      }
    }

    return success;
  }

  /**
   * Handles a ping message from a client
   * 
   * Responds with a pong to keep the connection alive.
   * 
   * @param senderConnection - The connection that sent the ping
   * @returns True if pong was sent successfully
   */
  private handlePing(senderConnection: ConnectionInfo): boolean {
    const pongMessage = {
      id: `pong-${Date.now()}`,
      type: MessageType.PONG,
      timestamp: Date.now(),
    };

    return this.sendMessage(senderConnection.ws, pongMessage);
  }

  /**
   * Sends a message to a WebSocket connection
   * 
   * Handles serialization and error handling.
   * 
   * @param ws - The WebSocket to send to
   * @param message - The message to send
   * @returns True if the message was sent successfully
   */
  private sendMessage(ws: WebSocket, message: BaseMessage): boolean {
    try {
      // Check if WebSocket is open
      if (ws.readyState !== WebSocket.OPEN) {
        console.warn(
          `[MessageRouter] Cannot send message, WebSocket not open: ${ws.readyState}`
        );
        return false;
      }

      // Serialize and send
      const data = JSON.stringify(message);

      // Check message size
      if (data.length > this.config.maxMessageSize) {
        console.error(
          `[MessageRouter] Message too large: ${data.length} bytes (max: ${this.config.maxMessageSize})`
        );
        return false;
      }

      ws.send(data);

      if (this.config.debug) {
        console.debug(
          `[MessageRouter] Sent message: ${message.type} (${data.length} bytes)`
        );
      }

      return true;
    } catch (error) {
      console.error('[MessageRouter] Error sending message:', error);
      return false;
    }
  }

  /**
   * Sends an error message to a client
   * 
   * @param ws - The WebSocket to send to
   * @param requestId - The ID of the request that caused the error
   * @param errorMessage - The error message
   */
  private sendError(
    ws: WebSocket,
    requestId: string,
    errorMessage: string
  ): void {
    const errorMsg = {
      id: `error-${Date.now()}`,
      type: MessageType.ERROR,
      timestamp: Date.now(),
      requestId,
      error: errorMessage,
    };

    this.sendMessage(ws, errorMsg);
  }

  /**
   * Broadcasts a message to all connections of a specific type
   * 
   * @param message - The message to broadcast
   * @param targetType - The connection type to broadcast to
   * @returns Number of connections the message was sent to
   */
  public broadcast(
    message: BaseMessage,
    targetType: ConnectionType
  ): number {
    const connections = this.connectionManager.getConnectionsByType(targetType);
    let sentCount = 0;

    for (const connection of connections) {
      if (this.connectionManager.isConnectionActive(connection.id)) {
        if (this.sendMessage(connection.ws, message)) {
          sentCount++;
        }
      }
    }

    if (this.config.debug) {
      console.debug(
        `[MessageRouter] Broadcast ${message.type} to ${sentCount} ${targetType} connections`
      );
    }

    return sentCount;
  }

  /**
   * Queues a message for later delivery
   * 
   * Used when the target connection is not available.
   * Messages are stored by session ID.
   * 
   * @param sessionId - The session ID to queue for
   * @param message - The message to queue
   */
  public queueMessage(sessionId: string, message: BaseMessage): void {
    if (!this.messageQueue.has(sessionId)) {
      this.messageQueue.set(sessionId, []);
    }

    this.messageQueue.get(sessionId)!.push(message);

    if (this.config.debug) {
      console.debug(
        `[MessageRouter] Queued message for session: ${sessionId}`
      );
    }
  }

  /**
   * Delivers all queued messages for a session
   * 
   * Called when a connection becomes available.
   * 
   * @param sessionId - The session ID to deliver for
   * @param ws - The WebSocket to deliver to
   * @returns Number of messages delivered
   */
  public deliverQueuedMessages(sessionId: string, ws: WebSocket): number {
    const messages = this.messageQueue.get(sessionId);

    if (!messages || messages.length === 0) {
      return 0;
    }

    let deliveredCount = 0;

    for (const message of messages) {
      if (this.sendMessage(ws, message)) {
        deliveredCount++;
      }
    }

    // Clear the queue
    this.messageQueue.delete(sessionId);

    if (this.config.debug) {
      console.debug(
        `[MessageRouter] Delivered ${deliveredCount} queued messages for session: ${sessionId}`
      );
    }

    return deliveredCount;
  }

  /**
   * Gets the current queue size for a session
   * 
   * @param sessionId - The session ID to check
   * @returns Number of messages in the queue
   */
  public getQueueSize(sessionId: string): number {
    return this.messageQueue.get(sessionId)?.length || 0;
  }
}
