import { createApp } from './app.ts';
const { SULHE_URL: sulhe = 'http://localhost:3000', SULHE_PLATFORM: platform = 'bharatnyay', SULHE_KEY: key, CLIENT_DIST: dist, TRUST_PROXY, PORT = '4000', HOST = '0.0.0.0' } = process.env;
if (!key) { console.error('Set SULHE_KEY. Make one in Sulhe with: npm run sulhe:platform'); process.exit(1); }
createApp({ sulhe, platform, key, dist, trust: Number(TRUST_PROXY) || 0 }).listen(Number(PORT), HOST, () => console.log(`BharatNyay on http://localhost:${PORT}, data from ${sulhe}`));
