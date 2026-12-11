import { defineConfig } from 'vitest/config';

export default defineConfig({
  server: { host: '127.0.0.1', port: 5173, strictPort: true }, // the Spotify redirect URI depends on this exact origin
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
