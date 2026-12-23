import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const DAY = 24 * 60 * 60;

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // A new version waits for the next visit: reloading would cut the music.
      registerType: 'prompt',
      injectRegister: 'script-defer',
      manifest: {
        name: 'Radio Seeker',
        short_name: 'Radio Seeker',
        description: 'Live radio from every corner of the planet.',
        display: 'standalone',
        start_url: '/',
        background_color: '#080c14',
        theme_color: '#080c14',
        categories: ['music', 'entertainment'],
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,mjs,css,html}', 'icon.svg', 'assets/archivo-latin-*.woff2'],
        // Only a few stations need HLS, so it is cached when first used.
        globIgnores: ['**/hls-*.js'],
        navigateFallbackDenylist: [/^\/catalog\//],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname === '/catalog/manifest.json',
            handler: 'NetworkFirst',
            options: { cacheName: 'catalog-manifest', networkTimeoutSeconds: 4 },
          },
          {
            // Versioned by content, so a cached file is never stale.
            urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/catalog/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'catalog',
              expiration: { maxEntries: 400, maxAgeSeconds: 30 * DAY },
            },
          },
          {
            urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/assets/'),
            handler: 'CacheFirst',
            options: { cacheName: 'assets', expiration: { maxEntries: 300 } },
          },
        ],
      },
    }),
  ],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  worker: { format: 'es' },
  build: { target: 'es2023' },
});
