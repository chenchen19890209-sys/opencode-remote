/**
 * @fileoverview Main App Component
 * @module App
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { WebSocketService } from './services/websocket';
import { ChatMessage, MobileMessageType, BaseMessage, ConnectionStatus } from './types';
import { v4 as uuidv4 } from 'uuid';
import './App.css';

/**
 * Main App component
 *
 * Provides the main chat interface for mobile users.
 * Handles connection management, message sending, and display.
 *
 * @component
 */
const App: React.FC = () => {
  // State
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('disconnected');
  const [isStreaming, setIsStreaming] = useState(false);
  const [currentStreamContent, setCurrentStreamContent] = useState('');
  const [wsService, setWsService] = useState<WebSocketService | null>(null);

  // Refs to avoid stale closure in useEffect callbacks
  const streamContentRef = useRef('');
  const isStreamingRef = useRef(false);

  /**
   * Initialize WebSocket service on mount
   */
  useEffect(() => {
    const config = {
      relayUrl: import.meta.env.VITE_RELAY_URL || 'ws://localhost:8080',
      authToken: import.meta.env.VITE_AUTH_TOKEN || 'your-token',
      sessionId: import.meta.env.VITE_SESSION_ID || 'mobile-' + Date.now(),
      targetAgentId: import.meta.env.VITE_TARGET_AGENT_ID || '',
      debug: import.meta.env.VITE_DEBUG === 'true',
    };

    const service = new WebSocketService(config);
    setWsService(service);

    // Set up event handlers
    service.onConnect(() => {
      setConnectionStatus('connected');
      addSystemMessage('Connected to relay server');
    });

    service.onDisconnect(() => {
      setConnectionStatus('disconnected');
      addSystemMessage('Disconnected from relay server');
    });

    service.onStatusChange((status) => {
      setConnectionStatus(status);
    });

    service.onError((error) => {
      console.error('WebSocket error:', error);
      addSystemMessage('Connection error: ' + (error.message || 'Unknown'));
    });

    // Handle stream chunks
    service.onMessage(MobileMessageType.STREAM_CHUNK, (msg: BaseMessage) => {
      const chunkMsg = msg as any;
      streamContentRef.current += chunkMsg.chunk;
      setCurrentStreamContent(streamContentRef.current);
    });

    // Handle stream end
    service.onMessage(MobileMessageType.STREAM_END, () => {
      const content = streamContentRef.current;
      if (content) {
        setMessages((prev) => [
          ...prev,
          {
            id: uuidv4(),
            role: 'assistant',
            content,
            timestamp: Date.now(),
          },
        ]);
        streamContentRef.current = '';
        setCurrentStreamContent('');
      }
      setIsStreaming(false);
      isStreamingRef.current = false;
    });

    // Handle errors
    service.onMessage(MobileMessageType.ERROR, (msg: BaseMessage) => {
      const errorMsg = msg as any;
      addSystemMessage('Error: ' + (errorMsg.error || 'Unknown error'));
      streamContentRef.current = '';
      setCurrentStreamContent('');
      setIsStreaming(false);
      isStreamingRef.current = false;
    });

    // Connect
    service.connect().catch((error) => {
      console.error('Failed to connect:', error);
      addSystemMessage('Failed to connect: ' + error.message);
    });

    // Cleanup
    return () => {
      service.disconnect();
    };
  }, []);

  /**
   * Adds a system message
   *
   * @param content - The message content
   */
  const addSystemMessage = useCallback((content: string) => {
    setMessages((prev) => [
      ...prev,
      {
        id: uuidv4(),
        role: 'system',
        content,
        timestamp: Date.now(),
      },
    ]);
  }, []);

  /**
   * Handles sending a message
   */
  const handleSend = useCallback(() => {
    if (!inputValue.trim() || !wsService || isStreamingRef.current) {
      return;
    }

    const userMessage: ChatMessage = {
      id: uuidv4(),
      role: 'user',
      content: inputValue.trim(),
      timestamp: Date.now(),
    };

    setMessages((prev) => [...prev, userMessage]);
    wsService.sendCommand(inputValue.trim());
    setInputValue('');
    streamContentRef.current = '';
    setCurrentStreamContent('');
    setIsStreaming(true);
    isStreamingRef.current = true;
  }, [inputValue, wsService]);

  /**
   * Handles key press in input
   * 
   * @param e - The keyboard event
   */
  const handleKeyPress = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    },
    [handleSend]
  );

  /**
   * Gets status indicator color
   * 
   * @returns CSS color string
   */
  const getStatusColor = (): string => {
    switch (connectionStatus) {
      case 'connected':
        return '#4caf50';
      case 'connecting':
        return '#ff9800';
      case 'error':
        return '#f44336';
      default:
        return '#9e9e9e';
    }
  };

  /**
   * Gets status text
   * 
   * @returns Status text
   */
  const getStatusText = (): string => {
    switch (connectionStatus) {
      case 'connected':
        return 'Connected';
      case 'connecting':
        return 'Connecting...';
      case 'error':
        return 'Error';
      default:
        return 'Disconnected';
    }
  };

  return (
    <div className="app">
      {/* Header */}
      <header className="header">
        <h1>OpenCode Remote</h1>
        <div className="status-indicator">
          <span
            className="status-dot"
            style={{ backgroundColor: getStatusColor() }}
          />
          <span>{getStatusText()}</span>
        </div>
      </header>

      {/* Messages */}
      <div className="messages-container">
        {messages.map((msg) => (
          <div key={msg.id} className={`message ${msg.role}`}>
            <div className="message-content">{msg.content}</div>
            <div className="message-time">
              {new Date(msg.timestamp).toLocaleTimeString()}
            </div>
          </div>
        ))}

        {/* Streaming content */}
        {isStreaming && currentStreamContent && (
          <div className="message assistant streaming">
            <div className="message-content">{currentStreamContent}</div>
            <div className="streaming-indicator">
              <span className="dot" />
              <span className="dot" />
              <span className="dot" />
            </div>
          </div>
        )}
      </div>

      {/* Input */}
      <div className="input-container">
        <textarea
          className="input-field"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyPress={handleKeyPress}
          placeholder="Type your message..."
          disabled={!wsService?.isConnected() || isStreaming}
          rows={1}
        />
        <button
          className="send-button"
          onClick={handleSend}
          disabled={!wsService?.isConnected() || isStreaming || !inputValue.trim()}
        >
          Send
        </button>
      </div>
    </div>
  );
};

export default App;
