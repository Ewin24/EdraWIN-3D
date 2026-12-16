/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const icon = (src: string, sizes: string, purpose?: string) => ({ src, sizes, type: 'image/png', purpose });

// ponytail: plain Vite build; @cloudflare/vite-plugin v2 no longer reads wrangler.jsonc.
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      devOptions: { enabled: false },
      manifest: {
        name: 'Sketch Playground 3D',
        short_name: 'Sketch 3D',
        lang: 'es',
        theme_color: '#2b2b2b',
        background_color: '#2b2b2b',
        display: 'standalone',
        start_url: '/',
        icons: [
          icon('/icons/icon-192.png', '192x192'),
          icon('/icons/icon-512.png', '512x512'),
          icon('/icons/icon-512-maskable.png', '512x512', 'maskable'),
          { src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,json}'],
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            urlPattern: ({ url, request }) => url.pathname === '/api/daily' && request.method === 'GET',
            handler: 'NetworkFirst',
            options: { cacheName: 'api-daily', networkTimeoutSeconds: 3 },
          },
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/hdri/') && url.pathname.endsWith('.hdr'),
            handler: 'CacheFirst',
            options: { cacheName: 'hdri', expiration: { maxEntries: 20 } },
          },
        ],
      },
    }),
  ],
  build: { outDir: 'dist/client' },
  // Playwright specs in tests/e2e run with `npm run e2e`, not Vitest.
  test: { environment: 'node', exclude: ['**/node_modules/**', 'tests/e2e/**'] },
});
