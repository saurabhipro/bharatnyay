import '@fontsource-variable/reem-kufi/index.css';
import '@fontsource/aref-ruqaa/arabic-700.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-400.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-500.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-600.css';
import '@fontsource/ibm-plex-sans-arabic/latin-400.css';
import '@fontsource/ibm-plex-sans-arabic/latin-500.css';
import '@fontsource/ibm-plex-sans-arabic/latin-600.css';
import './site.css';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { App } from './App';
import type { Lang } from './copy';
import { BASE } from './env';
import { Reset } from './Reset';

const root = document.getElementById('root')!, path = location.pathname.slice(BASE.length), token = path.match(/^\/login\/reset\/([\w-]+)\/?$/)?.[1], lang: Lang = token ? (/(?:^|;\s*)sulhe-lang=ar/.test(document.cookie) ? 'ar' : 'en') : /^\/ar\/?$/.test(path) ? 'ar' : 'en';
if (token) createRoot(root).render(<Reset start={lang} token={token} />);
else if (root.firstChild) hydrateRoot(root, <App start={lang} />);
else createRoot(root).render(<App start={lang} />);
