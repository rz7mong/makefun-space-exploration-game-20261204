// Lumen Drift — server statis lokal untuk tes play.
// Node 22 stdlib saja. Jalankan: node serve.ts
// lalu buka http://localhost:8080 di browser desktop.

import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname, normalize, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const PORT = 8080;
const GAME_DIR = resolve(dirname(fileURLToPath(import.meta.url)), 'game');

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

const server = createServer((request, response) => {
  const urlPath = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
  const relativePath = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const filePath = resolve(join(GAME_DIR, normalize(relativePath)));
  // Tolak path yang keluar dari game/.
  if (!filePath.startsWith(GAME_DIR + '/') && filePath !== GAME_DIR) {
    response.writeHead(403, { 'content-type': 'text/plain' });
    response.end('Forbidden');
    return;
  }
  if (!existsSync(filePath) || !statSync(filePath).isFile()) {
    response.writeHead(404, { 'content-type': 'text/plain' });
    response.end('Not found');
    return;
  }
  const contentType = CONTENT_TYPES[extname(filePath).toLowerCase()] ?? 'application/octet-stream';
  response.writeHead(200, { 'content-type': contentType });
  response.end(readFileSync(filePath));
});

server.listen(PORT, () => {
  console.log(`Lumen Drift: http://localhost:${PORT}`);
});
