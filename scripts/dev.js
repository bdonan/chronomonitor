// "npm start": builds the page, serves it, and reloads it whenever you save a file
import { watch } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { buildPage } from './build.js';

const PORT = Number(process.env.PORT) || 8080;
const path = (file) => fileURLToPath(new URL(`../${file}`, import.meta.url));
const RELOAD =
  "<script>new EventSource('/reload').onmessage = () => location.reload();</script>";

const browsers = new Set();

async function rebuild() {
  try {
    await buildPage({ minify: false, extra: RELOAD });
    console.log('Built');
    for (const browser of browsers) browser.write('data: reload\n\n');
  } catch (error) {
    // esbuild has already printed what's wrong. Fix it and save again
    if (!error.errors) console.error(error);
  }
}

let timer;
for (const folder of ['src', 'data'])
  watch(path(folder), { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(rebuild, 60);
  });

createServer(async (request, response) => {
  if (request.url === '/reload') {
    response.writeHead(200, { 'Content-Type': 'text/event-stream' });
    browsers.add(response);
    request.on('close', () => browsers.delete(response));
    return;
  }
  if (request.url !== '/' && request.url !== '/index.html') {
    response.writeHead(404);
    response.end();
    return;
  }
  response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  response.end(await readFile(path('dist/index.html')));
}).listen(PORT, async () => {
  await rebuild();
  console.log(`Open http://localhost:${PORT}`);
});
