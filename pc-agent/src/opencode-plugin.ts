/**
 * @fileoverview OpenCode Plugin - Integrates with OpenCode for remote access
 * @module OpenCodePlugin
 */

import { EventEmitter } from 'events';
import { v4 as uuidv4 } from 'uuid';
import {
  PCAgentConfig,
  PCMessageType,
  PCBaseMessage,
  PCCommandMessage,
} from './types';
import { RelayClient } from './relay-client';

/**
 * OpenCode Plugin class
 * 
 * Integrates with OpenCode to provide remote access capabilities.
 * Handles command execution and result streaming.
 * 
 * @class OpenCodePlugin
 * @extends EventEmitter
 */
export class OpenCodePlugin extends EventEmitter {
  /** Plugin configuration */
  private config: PCAgentConfig;

  /** Relay client instance */
  private relayClient: RelayClient;

  /** Map of active sessions */
  private activeSessions: Map<string, SessionInfo>;

  /**
   * Creates a new OpenCodePlugin instance
   * 
   * @param config - PC Agent configuration
   */
  constructor(config: PCAgentConfig) {
    super();

    this.config = config;
    this.relayClient = new RelayClient(config);
    this.activeSessions = new Map();

    // Set up relay client event handlers
    this.setupRelayClientHandlers();

    if (config.debug) {
      console.debug('[OpenCodePlugin] Initialized');
    }
  }

  /**
   * Sets up event handlers for the relay client
   */
  private setupRelayClientHandlers(): void {
    // Handle commands from relay
    this.relayClient.on('command', (command: PCCommandMessage) => {
      this.handleCommand(command);
    });

    // Handle connection events
    this.relayClient.on('connected', () => {
      console.log('[OpenCodePlugin] Connected to relay server');
    });

    this.relayClient.on('disconnected', () => {
      console.log('[OpenCodePlugin] Disconnected from relay server');
    });

    this.relayClient.on('error', (error: Error) => {
      console.error('[OpenCodePlugin] Relay client error:', error);
    });
  }

  /**
   * Starts the plugin
   * 
   * Connects to the relay server and begins listening for commands.
   * 
   * @returns Promise that resolves when connected
   */
  public async start(): Promise<void> {
    console.log('[OpenCodePlugin] Starting plugin...');
    console.log(`  Session ID: ${this.config.sessionId}`);
    console.log(`  Agent Name: ${this.config.agentName}`);
    console.log(`  Relay URL: ${this.config.relayUrl}`);

    await this.relayClient.connect();

    console.log('[OpenCodePlugin] Plugin started successfully');
  }

  /**
   * Stops the plugin
   * 
   * Disconnects from the relay server and cleans up sessions.
   */
  public async stop(): Promise<void> {
    console.log('[OpenCodePlugin] Stopping plugin...');

    // Clean up active sessions
    for (const [sessionId, session] of this.activeSessions.entries()) {
      console.log(`[OpenCodePlugin] Cleaning up session: ${sessionId}`);
      // Cancel any running operations
      session.status = 'cancelled';
    }

    this.activeSessions.clear();

    // Disconnect from relay
    this.relayClient.disconnect();

    console.log('[OpenCodePlugin] Plugin stopped');
  }

  /**
   * Handles a command from the relay server
   * 
   * @param command - The command message
   */
  private async handleCommand(command: PCCommandMessage): Promise<void> {
    const { sessionId, payload } = command;

    console.log(
      `[OpenCodePlugin] Received command: ${payload.action} (session: ${sessionId})`
    );

    switch (payload.action) {
      case 'execute':
        await this.handleExecute(command, sessionId, payload.prompt);
        break;

      case 'cancel':
        this.handleCancel(sessionId);
        break;

      case 'status':
        this.handleStatus(sessionId);
        break;

      default:
        console.warn(
          `[OpenCodePlugin] Unknown command action: ${payload.action}`
        );
    }
  }

  /**
   * Handles an execute command
   * 
   * Executes the prompt and streams results back to the mobile client.
   * 
   * @param command - The command message
   * @param sessionId - The session ID
   * @param prompt - The user prompt to execute
   */
  private async handleExecute(
    command: PCCommandMessage,
    sessionId: string,
    prompt?: string
  ): Promise<void> {
    // Create session info
    const sessionInfo: SessionInfo = {
      id: sessionId,
      status: 'running',
      startTime: Date.now(),
      chunksSent: 0,
    };

    this.activeSessions.set(sessionId, sessionInfo);

    try {
      if (!prompt) {
        throw new Error('No prompt provided');
      }

      console.log(`[OpenCodePlugin] Executing prompt for session ${sessionId}`);

      // In a real implementation, this would call OpenCode's API
      // For now, we simulate the execution
      await this.simulateExecution(sessionId, prompt, sessionInfo);

      // Send stream end
      this.sendStreamEnd(sessionId);

      // Update session status
      sessionInfo.status = 'completed';
    } catch (error) {
      console.error(
        `[OpenCodePlugin] Error executing prompt:`,
        error
      );

      // Send error
      this.sendError(
        sessionId,
        command.id,
        error instanceof Error ? error.message : 'Unknown error'
      );

      // Update session status
      sessionInfo.status = 'error';
    }
  }

  /**
   * Simulates execution of a prompt
   * 
   * In a real implementation, this would integrate with OpenCode's API.
   * 
   * @param sessionId - The session ID
   * @param prompt - The prompt to execute
   * @param sessionInfo - The session info
   */
  private async simulateExecution(
    sessionId: string,
    prompt: string,
    sessionInfo: SessionInfo
  ): Promise<void> {
    console.log(`[OpenCodePlugin] Simulating execution: "${prompt}"`);

    // Simulate streaming response
    const chunks = [
      `Thinking about: ${prompt}...`,
      'Analyzing the request...',
      'Generating response...',
      'Here is my response to your query.',
      'Let me know if you need anything else!',
    ];

    for (let i = 0; i < chunks.length; i++) {
      // Check if session was cancelled
      if (sessionInfo.status === 'cancelled') {
        console.log(`[OpenCodePlugin] Session ${sessionId} was cancelled`);
        return;
      }

      // Send chunk
      this.sendStreamChunk(sessionId, chunks[i], i);
      sessionInfo.chunksSent++;

      // Simulate delay
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }

  /**
   * Handles a cancel command
   * 
   * @param sessionId - The session ID to cancel
   */
  private handleCancel(sessionId: string): void {
    const session = this.activeSessions.get(sessionId);

    if (session) {
      session.status = 'cancelled';
      console.log(`[OpenCodePlugin] Cancelled session: ${sessionId}`);
    } else {
      console.warn(
        `[OpenCodePlugin] Cannot cancel, session not found: ${sessionId}`
      );
    }
  }

  /**
   * Handles a status command
   * 
   * @param sessionId - The session ID to check
   */
  private handleStatus(sessionId: string): void {
    const session = this.activeSessions.get(sessionId);

    const status = session
      ? {
          sessionId,
          status: session.status,
          chunksSent: session.chunksSent,
          duration: Date.now() - session.startTime,
        }
      : {
          sessionId,
          status: 'not_found',
        };

    // Send status response
    const statusMessage: PCBaseMessage = {
      id: uuidv4(),
      type: PCMessageType.RESULT,
      timestamp: Date.now(),
    };

    const fullMessage = {
      ...statusMessage,
      sessionId,
      payload: {
        status: 'success',
        data: status,
      },
    };

    this.relayClient.sendMessage(fullMessage);
  }

  /**
   * Sends a stream chunk to the mobile client
   * 
   * @param sessionId - The session ID
   * @param chunk - The chunk data
   * @param chunkIndex - The chunk index
   */
  private sendStreamChunk(
    sessionId: string,
    chunk: string,
    chunkIndex: number
  ): void {
    const message: PCBaseMessage = {
      id: uuidv4(),
      type: PCMessageType.STREAM_CHUNK,
      timestamp: Date.now(),
    };

    const fullMessage = {
      ...message,
      sessionId,
      chunk,
      chunkIndex,
    };

    this.relayClient.sendMessage(fullMessage);
  }

  /**
   * Sends stream end message
   * 
   * @param sessionId - The session ID
   */
  private sendStreamEnd(sessionId: string): void {
    const message: PCBaseMessage = {
      id: uuidv4(),
      type: PCMessageType.STREAM_END,
      timestamp: Date.now(),
    };

    const fullMessage = {
      ...message,
      sessionId,
    };

    this.relayClient.sendMessage(fullMessage);

    console.log(`[OpenCodePlugin] Stream ended for session: ${sessionId}`);
  }

  /**
   * Sends an error message
   * 
   * @param sessionId - The session ID
   * @param requestId - The original request ID
   * @param errorMessage - The error message
   */
  private sendError(
    sessionId: string,
    requestId: string,
    errorMessage: string
  ): void {
    const message: PCBaseMessage = {
      id: uuidv4(),
      type: PCMessageType.ERROR,
      timestamp: Date.now(),
    };

    const fullMessage = {
      ...message,
      sessionId,
      requestId,
      error: errorMessage,
    };

    this.relayClient.sendMessage(fullMessage);
  }

  /**
   * Gets the relay client instance
   * 
   * @returns The RelayClient instance
   */
  public getRelayClient(): RelayClient {
    return this.relayClient;
  }

  /**
   * Gets active session info
   * 
   * @returns Map of active sessions
   */
  public getActiveSessions(): Map<string, SessionInfo> {
    return this.activeSessions;
  }
}

/**
 * Session info interface
 */
interface SessionInfo {
  /** Session ID */
  id: string;
  /** Session status */
  status: 'running' | 'completed' | 'error' | 'cancelled';
  /** Start time */
  startTime: number;
  /** Number of chunks sent */
  chunksSent: number;
}
