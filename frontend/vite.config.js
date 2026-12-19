import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // Send API calls to the backend, so the app can use short paths such as /api/reports.
    proxy: {
      '/api': 'http://localhost:5000',
    },
  },
});
