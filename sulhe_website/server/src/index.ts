import { createApp } from './app.ts';
const { SULHE_URL: sulhe = 'http://127.0.0.1:3000', PORTAL_URL: portal = 'http://127.0.0.1:3200', SULHE_PLATFORM: platform = 'sulh', SULHE_KEY: key, SITE_BASE: base = '', CLIENT_DIST: dist, TRUST_PROXY, SEARCH_ENGINES, DEMO, PORT = '4200', HOST = '127.0.0.1' } = process.env;
if (!key) { console.error('Set SULHE_KEY. Make one in Sulhe with: npm run sulhe:platform'); process.exit(1); }
createApp({ sulhe, portal, platform, key, base, dist, trust: Number(TRUST_PROXY) || 0, index: SEARCH_ENGINES === '1', demo: DEMO === '1' }).listen(Number(PORT), HOST, () => console.log(`Sulhe on http://${HOST}:${PORT}${base}, data from ${sulhe}, workspace from ${portal}`));
