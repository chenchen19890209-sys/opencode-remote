/**
 * @fileoverview Relay Server Entry Point
 * @module index
 * 
 * This is the main entry point for the relay server.
 * It loads configuration from environment variables and starts the server.
 */

import 'dotenv/config';
import { RelayServer } from './server';
import { ServerConfig } from './types';

/**
 * Loads server configuration from environment variables
 * 
 * Environment variables:
 * - RELAY_HOST: Server host address (default: 0.0.0.0)
 * - RELAY_PORT: Server port (default: 8080)
 * - RELAY_AUTH_TOKEN: Authentication token for clients (required)
 * - RELAY_HEARTBEAT_INTERVAL: Heartbeat interval in ms (default: 30000)
 * - RELAY_CONNECTION_TIMEOUT: Connection timeout in ms (default: 300000)
 * - RELAY_MAX_MESSAGE_SIZE: Max message size in bytes (default: 1048576)
 * - RELAY_DEBUG: Enable debug logging (default: false)
 * 
 * @returns ServerConfig object
 * @throws Error if required environment variables are missing
 */
function loadConfig(): ServerConfig {
  // Auth token is required
  const authToken = process.env.RELAY_AUTH_TOKEN;

  if (!authToken) {
    throw new Error(
      'RELAY_AUTH_TOKEN environment variable is required. Please set it in your .env file.'
    );
  }

  const config: ServerConfig = {
    host: process.env.RELAY_HOST || '0.0.0.0',
    port: parseInt(process.env.RELAY_PORT || '8080', 10),
    authToken,
    heartbeatInterval: parseInt(
      process.env.RELAY_HEARTBEAT_INTERVAL || '30000',
      10
    ),
    connectionTimeout: parseInt(
      process.env.RELAY_CONNECTION_TIMEOUT || '300000',
      10
    ),
    maxMessageSize: parseInt(
      process.env.RELAY_MAX_MESSAGE_SIZE || '1048576',
      10
    ),
    debug: process.env.RELAY_DEBUG === 'true',
  };

  return config;
}

/**
 * Main function to start the relay server
 * 
 * Handles graceful shutdown on SIGTERM and SIGINT signals.
 */
async function main(): Promise<void> {
  console.log('='.repeat(50));
  console.log('OpenCode Remote - Relay Server');
  console.log('='.repeat(50));

  try {
    // Load configuration
    const config = loadConfig();

    console.log('\nConfiguration:');
    console.log(`  Host: ${config.host}`);
    console.log(`  Port: ${config.port}`);
    console.log(`  Debug: ${config.debug}`);
    console.log(`  Auth Token: ${config.authToken ? '***' + config.authToken.slice(-4) : 'not set'}`);
    console.log('');

    // Create and start server
    const server = new RelayServer(config);

    // Set up graceful shutdown
    const shutdown = async (signal: string) => {
      console.log(`\nReceived ${signal}. Shutting down gracefully...`);
      await server.stop();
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

    // Start the server
    await server.start();

    console.log('\nRelay server is ready!');
    console.log(`  WebSocket URL: ws://${config.host}:${config.port}`);
    console.log(`  PC Agent URL: ws://${config.host}:${config.port}/pc`);
    console.log(`  Mobile URL: ws://${config.host}:${config.port}/mobile`);
    console.log('');
    console.log('Press Ctrl+C to stop the server.');
    console.log('='.repeat(50));
  } catch (error) {
    console.error('\nFailed to start relay server:', error);
    process.exit(1);
  }
}

// Run the main function
main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
