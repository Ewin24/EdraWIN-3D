/// <reference types="vitest/config" />
import { readFileSync } from 'node:fs';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const icon = (src: string, sizes: string, purpose?: string) => ({ src, sizes, type: 'image/png', purpose });

// Cookie-free Cloudflare Web Analytics, only when VITE_CF_BEACON_TOKEN is set at build time.
// The beacon drops the query and hash from reported URLs; spa: false because the app has no routes
// (it only rewrites its share URL, which must not count as page views).
const analytics = (): Plugin => {
  let token: string | undefined;
  return {
    name: 'cf-web-analytics',
    configResolved: (c) => {
      token = loadEnv(c.mode, c.envDir || c.root, 'VITE_').VITE_CF_BEACON_TOKEN;
    },
    transformIndexHtml: () =>
      token
        ? [
            {
              tag: 'script',
              attrs: {
                defer: true,
                src: 'https://static.cloudflareinsights.com/beacon.min.js',
                'data-cf-beacon': JSON.stringify({ token, spa: false }),
              },
              injectTo: 'body',
            },
          ]
        : [],
  };
};

// The landing page is static HTML in two languages: / and /en/ are filled in from one template at build time.
const landing = (): Plugin => ({
  name: 'landing',
  transformIndexHtml: {
    order: 'pre',
    handler: (html, { path }) => {
      const lang = { '/index.html': 'es', '/en/index.html': 'en' }[path];
      if (!lang) return html;
      const text = JSON.parse(readFileSync(`src/landing/${lang}.json`, 'utf8')) as Record<string, string>;
      return readFileSync('src/landing/page.html', 'utf8').replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
        if (text[key] === undefined) throw new Error(`src/landing/${lang}.json: missing "${key}"`);
        return text[key];
      });
    },
  },
});

// ponytail: plain Vite build; @cloudflare/vite-plugin v2 no longer reads wrangler.jsonc.
export default defineConfig({
  plugins: [
    react(),
    landing(),
    analytics(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: null, // src/main.tsx registers it: the landing page must not download the whole app
      devOptions: { enabled: false },
      manifest: {
        name: 'Sketch Playground 3D',
        short_name: 'Sketch 3D',
        lang: 'es',
        theme_color: '#8fcdea',
        background_color: '#8fcdea',
        display: 'standalone',
        id: '/',
        start_url: '/app/',
        icons: [
          icon('/icons/icon-192.png', '192x192'),
          icon('/icons/icon-512.png', '512x512'),
          icon('/icons/icon-512-maskable.png', '512x512', 'maskable'),
          { src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,jpg,woff2,json}'],
        globIgnores: ['**/*cyrillic*', '**/*vietnamese*'],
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
  build: { outDir: 'dist/client', rolldownOptions: { input: ['index.html', 'en/index.html', 'app/index.html'] } },
  // Playwright specs in tests/e2e run with `npm run e2e`, not Vitest.
  test: { environment: 'node', exclude: ['**/node_modules/**', 'tests/e2e/**'] },
});
