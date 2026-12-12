import { defineConfig } from 'vitest/config';

// Only on built pages: the dev server needs inline styles and a websocket.
const CSP = [
  "default-src 'self'", "script-src 'self' https://sdk.scdn.co", "style-src 'self' 'sha256-9m6yRVlCP/ww/VKEQNInEaQTNfL2Qc/1FfeJfPYH7v4='", // the hash is the tour ripple's own <style>; tests/e2e/csp.spec.ts fails if it changes
  "img-src 'self' data: https://i.scdn.co",
  "connect-src 'self' https://api.spotify.com https://accounts.spotify.com", 'frame-src https://sdk.scdn.co',
  "object-src 'none'", "base-uri 'self'", "form-action 'self'",
].join('; ');

export default defineConfig({
  plugins: [{ name: 'csp', apply: 'build', transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' }] }],
  server: { host: '127.0.0.1', port: 5173, strictPort: true }, // the Spotify redirect URI depends on this exact origin
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
