import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Vite configuration for mobile web app
 * 
 * Configures:
 * - React plugin for JSX/TSX support
 * - Development server settings
 * - Build optimization
 */
export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    host: true,
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
  },
});
