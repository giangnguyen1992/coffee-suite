// Wegwerf-Server für den Waagentest: liefert die Seite aus, schreibt Protokoll und Aufnahmen.
import { createServer } from 'node:http';
import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';

const PORT = Number(process.env.PORT ?? 4747);
const ORDNER = process.env.AUFNAHMEN ? new URL(`file://${process.env.AUFNAHMEN}/`) : new URL('./aufnahmen/', import.meta.url);
const DATEIEN = {
  '/': ['index.html', 'text/html'],
  '/seite.js': ['seite.js', 'text/javascript'],
  '/protokoll.js': ['protokoll.js', 'text/javascript'],
};
await mkdir(ORDNER, { recursive: true });

createServer(async (req, res) => {
  const ende = (status, text = '') => res.writeHead(status).end(text);
  try {
    if (req.method === 'GET') {
      const datei = DATEIEN[new URL(req.url, 'http://x').pathname];
      if (!datei) return ende(404);
      res.writeHead(200, { 'content-type': `${datei[1]}; charset=utf-8`, 'cache-control': 'no-store' });
      return res.end(await readFile(new URL(datei[0], import.meta.url)));
    }
    // Nur die eigene Seite darf schreiben.
    if (req.method !== 'POST' || req.headers.origin !== `http://localhost:${PORT}`) return ende(403);
    let text = '';
    for await (const stueck of req) text += stueck;
    const inhalt = JSON.parse(text);
    if (req.url === '/protokoll') {
      await appendFile(new URL('protokoll.jsonl', ORDNER), JSON.stringify(inhalt) + '\n');
      return ende(204);
    }
    if (req.url === '/aufnahme') {
      if (!/^shot-[\dT-]+$/.test(inhalt.id)) return ende(400);
      await writeFile(new URL(`${inhalt.id}.json`, ORDNER), JSON.stringify(inhalt) + '\n');
      return ende(204);
    }
    ende(404);
  } catch (fehler) {
    console.error(fehler);
    ende(500);
  }
}).listen(PORT, '127.0.0.1', () => console.log(`Waagentest: http://localhost:${PORT}`));
