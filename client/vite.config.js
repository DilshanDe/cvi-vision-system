import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // /api requests Node backend ekata yawanawa
    proxy: { '/api': 'http://localhost:5000' },
  },
  optimizeDeps: { exclude: ['@mediapipe/tasks-vision'] },
});
