import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';

// `--mode preview` builds a self-contained copy: hash routing, relative assets and no API calls.
export default defineConfig(({ mode }) => ({
  base: mode === 'preview' ? './' : '/',
  plugins: [react(), tailwind(), { name: 'live-head', transformIndexHtml: h => (mode === 'preview' ? h : h.replace(/\s*<meta name="claude:search"[^>]*>/, '')) }],
  define: { __PREVIEW__: JSON.stringify(mode === 'preview') },
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 700, modulePreload: { polyfill: false } },
  server: { port: 5173, proxy: { '/api': 'http://localhost:4000' } },
}));
