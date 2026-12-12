import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In dev, the React app runs on http://localhost:5173 and API calls to
// /api are forwarded to the backend on port 4747.
// In production the backend serves the built files itself, so no proxy
// is needed there.
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:4747' } },
});
