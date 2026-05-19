/**
 * @fileoverview Connection Manager - Manages all WebSocket connections
 * @module ConnectionManager
 */

import { WebSocket } from 'ws';
import { v4 as uuidv4 } from 'uuid';
import {
  ConnectionType,
  ConnectionStatus,
  ConnectionInfo,
  ServerConfig,
} from './types';

/**
 * Connection Manager class
 * 
 * Responsible for:
 * - Tracking all active WebSocket connections
 * - Managing connection lifecycle (connect, disconnect, cleanup)
 * - Providing connection lookup by ID or type
 * - Handling connection metadata
 * 
 * @class ConnectionManager
 */
export class ConnectionManager {
  /** Map of all active connections keyed by connection ID */
  private connections: Map<string, ConnectionInfo>;

  /** Map of PC agent connections keyed by session ID for quick lookup */
  private agentSessions: Map<string, ConnectionInfo>;

  /** Server configuration */
  private config: ServerConfig;

  /**
   * Creates a new ConnectionManager instance
   * 
   * @param config - Server configuration options
   */
  constructor(config: ServerConfig) {
    this.connections = new Map();
    this.agentSessions = new Map();
    this.config = config;

    if (config.debug) {
      console.debug('[ConnectionManager] Initialized with config:', {
        host: config.host,
        port: config.port,
        heartbeatInterval: config.heartbeatInterval,
      });
    }
  }

  /**
   * Registers a new WebSocket connection
   * 
   * Creates a new ConnectionInfo object, stores it in the connections map,
   * and sets up automatic cleanup on close.
   * 
   * @param ws - The WebSocket instance to register
   * @param type - The type of connection (PC_AGENT or MOBILE_CLIENT)
   * @param sessionId - Optional session ID for mobile clients
   * @returns The generated connection ID
   */
  public registerConnection(
    ws: WebSocket,
    type: ConnectionType,
    sessionId?: string
  ): string {
    // Generate unique connection ID
    const connectionId = uuidv4();
    const now = Date.now();

    // Create connection info object
    const connectionInfo: ConnectionInfo = {
      id: connectionId,
      type,
      status: ConnectionStatus.CONNECTED,
      ws,
      sessionId,
      connectedAt: now,
      lastActivity: now,
    };

    // Store in connections map
    this.connections.set(connectionId, connectionInfo);

    // If PC agent, also store in agent sessions map
    if (type === ConnectionType.PC_AGENT && sessionId) {
      this.agentSessions.set(sessionId, connectionInfo);
    }

    // Set up automatic cleanup on close
    ws.on('close', () => {
      this.removeConnection(connectionId);
    });

    ws.on('error', () => {
      this.removeConnection(connectionId);
    });

    if (this.config.debug) {
      console.debug(
        `[ConnectionManager] Registered connection: ${connectionId} (type: ${type}, session: ${sessionId})`
      );
    }

    return connectionId;
  }

  /**
   * Removes a connection from the manager
   * 
   * Cleans up all references to the connection and updates status.
   * This is called automatically when a WebSocket closes.
   * 
   * @param connectionId - The ID of the connection to remove
   * @returns True if the connection was found and removed, false otherwise
   */
  public removeConnection(connectionId: string): boolean {
    const connection = this.connections.get(connectionId);

    if (!connection) {
      if (this.config.debug) {
        console.debug(
          `[ConnectionManager] Attempted to remove non-existent connection: ${connectionId}`
        );
      }
      return false;
    }

    // Update status
    connection.status = ConnectionStatus.CLOSED;

    // Remove from agent sessions if applicable
    if (connection.type === ConnectionType.PC_AGENT && connection.sessionId) {
      this.agentSessions.delete(connection.sessionId);
    }

    // Remove from connections map
    this.connections.delete(connectionId);

    if (this.config.debug) {
      console.debug(
        `[ConnectionManager] Removed connection: ${connectionId}`
      );
    }

    return true;
  }

  /**
   * Gets a connection by its ID
   * 
   * @param connectionId - The connection ID to look up
   * @returns The ConnectionInfo object or undefined if not found
   */
  public getConnection(connectionId: string): ConnectionInfo | undefined {
    return this.connections.get(connectionId);
  }

  /**
   * Gets a PC agent connection by session ID
   * 
   * Used to route messages from mobile clients to the correct PC agent.
   * 
   * @param sessionId - The session ID to look up
   * @returns The ConnectionInfo object or undefined if not found
   */
  public getAgentBySession(sessionId: string): ConnectionInfo | undefined {
    return this.agentSessions.get(sessionId);
  }

  /**
   * Gets all connections of a specific type
   * 
   * @param type - The connection type to filter by
   * @returns Array of ConnectionInfo objects matching the type
   */
  public getConnectionsByType(type: ConnectionType): ConnectionInfo[] {
    return Array.from(this.connections.values()).filter(
      (conn) => conn.type === type
    );
  }

  /**
   * Gets all active PC agent connections
   * 
   * @returns Array of active PC agent ConnectionInfo objects
   */
  public getActiveAgents(): ConnectionInfo[] {
    return this.getConnectionsByType(ConnectionType.PC_AGENT).filter(
      (conn) => conn.status === ConnectionStatus.CONNECTED
    );
  }

  /**
   * Updates the last activity timestamp for a connection
   * 
   * Called whenever a message is received or sent to keep track of
   * connection health and detect stale connections.
   * 
   * @param connectionId - The connection ID to update
   */
  public updateActivity(connectionId: string): void {
    const connection = this.connections.get(connectionId);
    if (connection) {
      connection.lastActivity = Date.now();
    }
  }

  /**
   * Checks if a connection is still active
   * 
   * A connection is considered active if:
   * - It exists in the connections map
   * - Its status is CONNECTED
   * - Its WebSocket readyState is OPEN
   * 
   * @param connectionId - The connection ID to check
   * @returns True if the connection is active, false otherwise
   */
  public isConnectionActive(connectionId: string): boolean {
    const connection = this.connections.get(connectionId);

    if (!connection) {
      return false;
    }

    return (
      connection.status === ConnectionStatus.CONNECTED &&
      connection.ws.readyState === WebSocket.OPEN
    );
  }

  /**
   * Gets the total number of active connections
   * 
   * @returns Number of active connections
   */
  public getConnectionCount(): number {
    return this.connections.size;
  }

  /**
   * Gets connection statistics
   * 
   * Returns a summary of current connection state including
   * counts by type and status.
   * 
   * @returns Object containing connection statistics
   */
  public getStats(): {
    total: number;
    pcAgents: number;
    mobileClients: number;
    active: number;
    inactive: number;
  } {
    const allConnections = Array.from(this.connections.values());

    return {
      total: allConnections.length,
      pcAgents: allConnections.filter(
        (c) => c.type === ConnectionType.PC_AGENT
      ).length,
      mobileClients: allConnections.filter(
        (c) => c.type === ConnectionType.MOBILE_CLIENT
      ).length,
      active: allConnections.filter(
        (c) => c.status === ConnectionStatus.CONNECTED
      ).length,
      inactive: allConnections.filter(
        (c) => c.status !== ConnectionStatus.CONNECTED
      ).length,
    };
  }

  /**
   * Cleans up stale connections
   * 
   * Removes connections that have been inactive for longer than
   * the configured timeout period.
   * 
   * @returns Number of connections cleaned up
   */
  public cleanupStaleConnections(): number {
    const now = Date.now();
    const timeout = this.config.connectionTimeout;
    let cleanedCount = 0;

    for (const [id, connection] of this.connections.entries()) {
      if (now - connection.lastActivity > timeout) {
        if (this.config.debug) {
          console.debug(
            `[ConnectionManager] Cleaning up stale connection: ${id}`
          );
        }

        // Close the WebSocket if still open
        if (connection.ws.readyState === WebSocket.OPEN) {
          connection.ws.close(1000, 'Connection timeout');
        }

        this.removeConnection(id);
        cleanedCount++;
      }
    }

    return cleanedCount;
  }

  /**
   * Gracefully closes all connections
   * 
   * Called when the server is shutting down to ensure all clients
   * are properly notified.
   */
  public closeAll(): void {
    if (this.config.debug) {
      console.debug(
        `[ConnectionManager] Closing all ${this.connections.size} connections`
      );
    }

    for (const [id, connection] of this.connections.entries()) {
      try {
        if (connection.ws.readyState === WebSocket.OPEN) {
          connection.ws.close(1001, 'Server shutting down');
        }
      } catch (error) {
        console.error(
          `[ConnectionManager] Error closing connection ${id}:`,
          error
        );
      }
    }

    this.connections.clear();
    this.agentSessions.clear();
  }
}
