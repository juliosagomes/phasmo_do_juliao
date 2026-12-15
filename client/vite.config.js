import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  server: {
    port: 5173,
    // permite importar ../shared (definições usadas também pelo Worker)
    fs: { allow: [fileURLToPath(new URL('..', import.meta.url))] },
  },
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
});
