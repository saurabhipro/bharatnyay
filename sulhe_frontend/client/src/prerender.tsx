import { readFile, rm, writeFile } from 'node:fs/promises';
import { renderToString } from 'react-dom/server';
import { App } from './App';
import { words } from './copy';

/* Runs after the build: writes the finished page for each language, so text shows before any script runs. */
const page = await readFile('dist/index.html', 'utf8'), esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
for (const lang of ['en', 'ar'] as const) {
  const T = words(lang), body = renderToString(<App start={lang} />);
  await writeFile(`dist/${lang}.html`, page.replace('<html lang="en" dir="ltr">', () => `<html lang="${lang}" dir="${T.dir}">`).replace(/<title>.*?<\/title>/, () => `<title>${esc(T.meta.title)}</title>`).replace(/(name="description" content=")[^"]*/, (_, a: string) => a + esc(T.meta.about)).replace('<div id="root"></div>', () => `<div id="root">${body}</div>`));
}
await rm('dist-ssr', { recursive: true, force: true });
