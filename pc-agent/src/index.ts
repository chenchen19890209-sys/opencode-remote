/**
 * @fileoverview PC Agent Entry Point
 * @module index
 * 
 * Main entry point for the PC agent.
 * Loads configuration and starts the OpenCode plugin.
 */

import 'dotenv/config';
import { OpenCodePlugin } from './opencode-plugin';
import { PCAgentConfig } from './types';

/**
 * Loads PC agent configuration from environment variables
 * 
 * Environment variables:
 * - RELAY_URL: Relay server WebSocket URL (required)
 * - AUTH_TOKEN: Authentication token (required)
 * - SESSION_ID: Unique session ID for this agent (required)
 * - AGENT_NAME: Display name for this agent (default: "My OpenCode Agent")
 * - RECONNECT_INTERVAL: Reconnect interval in ms (default: 5000)
 * - MAX_RECONNECT_ATTEMPTS: Max reconnect attempts, 0 = infinite (default: 0)
 * - WORK_DIR: OpenCode working directory (default: current directory)
 * - DEBUG: Enable debug logging (default: false)
 * 
 * @returns PCAgentConfig object
 * @throws Error if required environment variables are missing
 */
function loadConfig(): PCAgentConfig {
  const relayUrl = process.env.RELAY_URL;
  const authToken = process.env.AUTH_TOKEN;
  const sessionId = process.env.SESSION_ID;

  if (!relayUrl) {
    throw new Error(
      'RELAY_URL environment variable is required. Please set it in your .env file.'
    );
  }

  if (!authToken) {
    throw new Error(
      'AUTH_TOKEN environment variable is required. Please set it in your .env file.'
    );
  }

  if (!sessionId) {
    throw new Error(
      'SESSION_ID environment variable is required. Please set it in your .env file.'
    );
  }

  const config: PCAgentConfig = {
    relayUrl,
    authToken,
    sessionId,
    agentName: process.env.AGENT_NAME || 'My OpenCode Agent',
    reconnectInterval: parseInt(
      process.env.RECONNECT_INTERVAL || '5000',
      10
    ),
    maxReconnectAttempts: parseInt(
      process.env.MAX_RECONNECT_ATTEMPTS || '0',
      10
    ),
    workDir: process.env.WORK_DIR || process.cwd(),
    debug: process.env.DEBUG === 'true',
  };

  return config;
}

/**
 * Main function to start the PC agent
 */
async function main(): Promise<void> {
  console.log('='.repeat(50));
  console.log('OpenCode Remote - PC Agent');
  console.log('='.repeat(50));

  try {
    // Load configuration
    const config = loadConfig();

    console.log('\nConfiguration:');
    console.log(`  Relay URL: ${config.relayUrl}`);
    console.log(`  Session ID: ${config.sessionId}`);
    console.log(`  Agent Name: ${config.agentName}`);
    console.log(`  Work Dir: ${config.workDir}`);
    console.log(`  Debug: ${config.debug}`);
    console.log('');

    // Create and start plugin
    const plugin = new OpenCodePlugin(config);

    // Set up graceful shutdown
    const shutdown = async (signal: string) => {
      console.log(`\nReceived ${signal}. Shutting down gracefully...`);
      await plugin.stop();
      process.exit(0);
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

    // Handle uncaught errors
    process.on('uncaughtException', (error) => {
      console.error('Uncaught exception:', error);
      shutdown('uncaughtException');
    });

    process.on('unhandledRejection', (reason) => {
      console.error('Unhandled rejection:', reason);
      shutdown('unhandledRejection');
    });

    // Start the plugin
    await plugin.start();

    console.log('\nPC Agent is ready!');
    console.log('Waiting for commands from mobile clients...');
    console.log('');
    console.log('Press Ctrl+C to stop the agent.');
    console.log('='.repeat(50));
  } catch (error) {
    console.error('\nFailed to start PC agent:', error);
    process.exit(1);
  }
}

// Run the main function
main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
