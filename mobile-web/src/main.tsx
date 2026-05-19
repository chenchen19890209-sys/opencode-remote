/**
 * @fileoverview Main Entry Point
 * @module main
 */

import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

/**
 * Renders the React application
 */
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
