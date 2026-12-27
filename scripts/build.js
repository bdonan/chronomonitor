// Puts everything into one file, dist/index.html, that works anywhere: styles, script,
// data and the pixel font are all inside it. dist/share.png is only the preview for links.
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const path = (file) => fileURLToPath(new URL(`../${file}`, import.meta.url));

const bundle = async (entry, options = {}) => {
  const result = await build({
    entryPoints: [path(entry)],
    bundle: true,
    write: false,
    target: ['chrome109', 'safari16', 'firefox115'],
    loader: { '.woff2': 'dataurl' },
    charset: 'utf8',
    ...options,
  });
  return result.outputFiles[0].text.trim();
};

export async function buildPage({ minify = true, extra = '' } = {}) {
  const [html, css, js] = await Promise.all([
    readFile(path('src/index.html'), 'utf8'),
    bundle('src/styles/index.css', { minify }),
    bundle('src/js/main.js', { minify, format: 'iife' }),
  ]);
  const page = html
    .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${css}</style>`)
    .replace(
      /<script type="module"[^>]*><\/script>/,
      // "</script" inside the code would end the script too early
      () => `<script>${js.replaceAll('</script', '<\\/script')}</script>${extra}`,
    );
  await mkdir(path('dist'), { recursive: true });
  await writeFile(path('dist/index.html'), page);
  await copyFile(path('src/share.png'), path('dist/share.png'));
  return page.length;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const size = await buildPage();
  console.log(`dist/index.html, ${Math.round(size / 1024)} KB`);
}
