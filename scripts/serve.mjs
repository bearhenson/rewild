// Local preview: npm start, then open http://localhost:4173. PORT=0 picks any free port.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';

// Review aid, never shipped: http://127.0.0.1:<port>/unlock-all opens every puzzle there; saves at localhost stay separate.
const unlock = `<script>localStorage['rewild.quiet-creek.v1'] ??= JSON.stringify({ game: null, prefs: { motion: 'system', contrast: false }, completed: 95, runs: {}, legacyGame: null }); location.replace('/');</script>`;
const root = path.resolve(import.meta.dirname, '../public');
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.jpg': 'image/jpeg', '.wav': 'audio/wav', '.woff2': 'font/woff2' };
http.createServer(async (request, response) => {
  if (request.url === '/unlock-all' && request.headers.host?.startsWith('127.0.0.1')) return response.writeHead(200, { 'Content-Type': 'text/html' }).end(unlock);
  try {
    const file = path.join(root, decodeURIComponent(new URL(request.url, 'http://localhost').pathname).replace(/\/$/, '/index.html'));
    if (!file.startsWith(root + path.sep)) throw new Error('outside public');
    const body = await fs.readFile(file);
    response.writeHead(200, { 'Content-Type': types[path.extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' }).end(body);
  } catch { response.writeHead(404).end('Not found'); }
}).listen(process.env.PORT ?? 4173, '127.0.0.1', function () { console.log(`Rewild is at http://localhost:${this.address().port}`); });
