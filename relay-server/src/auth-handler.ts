/**
 * @fileoverview Authentication Handler - Manages client authentication
 * @module AuthHandler
 */

import { WebSocket } from 'ws';
import {
  MessageType,
  AuthRequestMessage,
  AuthResponseMessage,
  ConnectionType,
  ServerConfig,
} from './types';
import { v4 as uuidv4 } from 'uuid';

/**
 * Authentication Handler class
 * 
 * Responsible for:
 * - Validating client authentication tokens
 * - Managing authentication state
 * - Sending auth responses
 * - Handling auth failures
 * 
 * @class AuthHandler
 */
export class AuthHandler {
  /** Server configuration containing auth token */
  private config: ServerConfig;

  /** Set of authenticated connection IDs */
  private authenticatedConnections: Set<string>;

  /**
   * Creates a new AuthHandler instance
   * 
   * @param config - Server configuration options
   */
  constructor(config: ServerConfig) {
    this.config = config;
    this.authenticatedConnections = new Set();

    if (config.debug) {
      console.debug('[AuthHandler] Initialized');
    }
  }

  /**
   * Processes an authentication request from a client
   * 
   * Validates the provided token and returns an auth response.
   * If authentication succeeds, the connection ID is added to
   * the authenticated set.
   * 
   * @param message - The authentication request message
   * @param connectionId - The ID of the requesting connection
   * @param ws - The WebSocket of the requesting connection
   * @returns The authentication response message
   */
  public processAuthRequest(
    message: AuthRequestMessage,
    connectionId: string,
    ws: WebSocket
  ): AuthResponseMessage {
    const { token, connectionType } = message;

    if (this.config.debug) {
      console.debug(
        `[AuthHandler] Processing auth request from ${connectionId} (type: ${connectionType})`
      );
    }

    // Validate token
    const isValid = this.validateToken(token);

    if (!isValid) {
      if (this.config.debug) {
        console.debug(
          `[AuthHandler] Authentication failed for ${connectionId}: invalid token`
        );
      }

      // Send failure response
      const response: AuthResponseMessage = {
        id: uuidv4(),
        type: MessageType.AUTH_RESPONSE,
        timestamp: Date.now(),
        success: false,
        error: 'Invalid authentication token',
      };

      this.sendAuthResponse(ws, response);

      // Close the connection after failed auth
      setTimeout(() => {
        ws.close(1008, 'Authentication failed');
      }, 100);

      return response;
    }

    // Authentication successful
    this.authenticatedConnections.add(connectionId);

    const response: AuthResponseMessage = {
      id: uuidv4(),
      type: MessageType.AUTH_RESPONSE,
      timestamp: Date.now(),
      success: true,
      connectionId,
    };

    this.sendAuthResponse(ws, response);

    if (this.config.debug) {
      console.debug(
        `[AuthHandler] Authentication successful for ${connectionId}`
      );
    }

    return response;
  }

  /**
   * Validates an authentication token
   * 
   * Compares the provided token against the configured auth token.
   * 
   * @param token - The token to validate
   * @returns True if the token is valid, false otherwise
   */
  private validateToken(token: string): boolean {
    // Token must not be empty
    if (!token || token.trim() === '') {
      return false;
    }

    // Compare with configured token
    return token === this.config.authToken;
  }

  /**
   * Sends an authentication response to a client
   * 
   * @param ws - The WebSocket to send to
   * @param response - The auth response message
   */
  private sendAuthResponse(
    ws: WebSocket,
    response: AuthResponseMessage
  ): void {
    try {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(response));
      }
    } catch (error) {
      console.error('[AuthHandler] Error sending auth response:', error);
    }
  }

  /**
   * Checks if a connection is authenticated
   * 
   * @param connectionId - The connection ID to check
   * @returns True if the connection is authenticated
   */
  public isAuthenticated(connectionId: string): boolean {
    return this.authenticatedConnections.has(connectionId);
  }

  /**
   * Removes a connection from the authenticated set
   * 
   * Called when a connection is closed.
   * 
   * @param connectionId - The connection ID to remove
   */
  public removeAuthenticated(connectionId: string): void {
    this.authenticatedConnections.delete(connectionId);

    if (this.config.debug) {
      console.debug(
        `[AuthHandler] Removed authenticated connection: ${connectionId}`
      );
    }
  }

  /**
   * Gets the number of authenticated connections
   * 
   * @returns Number of authenticated connections
   */
  public getAuthenticatedCount(): number {
    return this.authenticatedConnections.size;
  }

  /**
   * Clears all authenticated connections
   * 
   * Called when the server is shutting down.
   */
  public clearAll(): void {
    this.authenticatedConnections.clear();
  }
}
