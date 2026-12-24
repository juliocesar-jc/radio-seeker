import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { type Connect, defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import vercel from './vercel.json' with { type: 'json' };

const DAY = 24 * 60 * 60;

/** Previews and browser tests run under the same headers as production. */
function productionHeaders(): Plugin {
  const rules = vercel.headers.map(({ source, headers }) => ({
    pattern: new RegExp(`^${source}$`),
    headers,
  }));
  return {
    name: 'production-headers',
    configurePreviewServer: (server) =>
      void server.middlewares.use((request, response, next) => {
        const path = (request.url ?? '').replace(/\?.*/, '');
        for (const { pattern, headers } of rules) {
          if (pattern.test(path)) for (const h of headers) response.setHeader(h.key, h.value);
        }
        next();
      }),
  };
}

/** Titles are the first thing on screen: their font is asked for before the styles that name it. */
function preloadFont(): Plugin {
  return {
    name: 'preload-font',
    transformIndexHtml: {
      order: 'post',
      handler: (_html, { bundle }) => {
        const font = Object.keys(bundle ?? {}).find((f) =>
          /archivo-latin-wdth-normal-.*\.woff2$/.test(f),
        );
        if (!font) return [];
        const attrs = { rel: 'preload', as: 'font', type: 'font/woff2', href: `/${font}` };
        return [{ tag: 'link', attrs: { ...attrs, crossorigin: true }, injectTo: 'head' }];
      },
    },
  };
}

/** Serves the first version of the app at /old locally. In production, `vercel.json` does it. */
function legacyRoute(): Plugin {
  const rewrite: Connect.NextHandleFunction = (request, _response, next) => {
    if (/^\/old\/?(\?|$)/.test(request.url ?? '')) request.url = '/old/index.html';
    next();
  };
  return {
    name: 'legacy-route',
    configureServer: (server) => void server.middlewares.use(rewrite),
    configurePreviewServer: (server) => void server.middlewares.use(rewrite),
  };
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    productionHeaders(),
    legacyRoute(),
    preloadFont(),
    VitePWA({
      // A new version waits for the next visit: reloading would cut the music.
      registerType: 'prompt',
      manifest: {
        name: 'Radio Seeker',
        short_name: 'Radio Seeker',
        description: 'Live radio from every corner of the planet.',
        id: '/',
        lang: 'en',
        display: 'standalone',
        start_url: '/',
        // Shortcuts open inside the window that is already playing. See `watchLaunches`.
        launch_handler: { client_mode: 'focus-existing' },
        shortcuts: [
          { name: 'Library', url: '/library' },
          { name: 'Search', url: '/search' },
          { name: 'Car', url: '/car' },
        ].map((shortcut) => ({
          ...shortcut,
          icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }],
        })),
        share_target: { action: '/search', method: 'GET', params: { text: 'q' } },
        screenshots: [
          ['globe-wide', '1280x800', 'wide'],
          ['discover-wide', '1280x800', 'wide'],
          ['globe-phone', '1080x2160', 'narrow'],
          ['player-phone', '1080x2160', 'narrow'],
          ['passport-phone', '1080x2160', 'narrow'],
        ].map(([name = '', sizes = '', form_factor]) => ({
          src: `/screens/${name}.jpg`,
          sizes,
          type: 'image/jpeg',
          form_factor: form_factor as 'wide' | 'narrow',
        })),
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
        // Only matters on the first visit: later versions still wait for their turn.
        clientsClaim: true,
        importScripts: ['/sw-rescue.js'],
        globPatterns: ['**/*.{js,mjs,css,html}', 'icon.svg', 'assets/archivo-latin-*.woff2'],
        // Only a few stations need HLS, so it is cached when first used.
        globIgnores: ['**/hls-*.js', 'old/**', 'sw-rescue.js'],
        navigateFallbackDenylist: [/^\/(catalog|daily|\.well-known)\//, /^\/old(\/|$)/],
        runtimeCaching: [
          {
            urlPattern: ({ url, sameOrigin }) =>
              sameOrigin && /^\/(catalog|daily)\/manifest\.json$/.test(url.pathname),
            handler: 'NetworkFirst',
            options: { cacheName: 'catalog-manifest', networkTimeoutSeconds: 4 },
          },
          {
            // Versioned by content, so a cached file is never stale.
            urlPattern: ({ url, sameOrigin }) =>
              sameOrigin && /^\/(catalog|daily)\//.test(url.pathname),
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
  define: {
    __VERSION__: JSON.stringify(process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? 'local'),
  },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  worker: { format: 'es' },
  build: { target: 'es2023' },
});
