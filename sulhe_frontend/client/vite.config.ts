import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/* SITE_BASE is where the site lives: "/sulh" on bharatnyay.com for now, empty on a domain of its own (sulh.com). */
const base = `${(process.env.SITE_BASE ?? '').replace(/\/+$/, '')}/`;
export default defineConfig({
  base,
  plugins: [react()],
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 800, modulePreload: { polyfill: false } },
  ssr: { noExternal: true },
  server: { port: 5174, proxy: { [`${base}api`]: 'http://localhost:4200', [`^${base}(en|ar)/(signin|workspace)`]: 'http://localhost:4200', [`${base}_next`]: 'http://localhost:4200' } },
});
