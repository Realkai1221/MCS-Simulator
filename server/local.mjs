import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pipeline } from 'node:stream/promises';
import { PresenceRoom } from './room.mjs';
import { contentType } from './assets.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = await realpath(resolve(here, '../web'));
const room = new PresenceRoom();
const server = createServer(async (req, res) => {
  try {
    const address = new URL(req.url, `http://${req.headers.host}`);
    if (address.pathname === '/api/presence') {
      const options = { method: req.method, headers: req.headers };
      if (req.method === 'POST') Object.assign(options, { body: req, duplex: 'half' });
      const response = await room.fetch(new Request(address, options));
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(await response.text());
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    const path = decodeURIComponent(address.pathname);
    const filename = await realpath(resolve(root, '.' + (path.endsWith('/') ? path + 'index.html' : path)));
    if (!filename.startsWith(root + sep) || !(await stat(filename)).isFile()) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { 'Content-Type': contentType(filename), 'Cache-Control': 'no-cache' });
    if (req.method === 'HEAD') res.end();
    else await pipeline(createReadStream(filename), res);
  } catch {
    if (!res.headersSent) res.writeHead(404);
    res.end();
  }
});

const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 8784);
server.on('error', error => {
  console.error(`Could not listen on ${host}:${port} (${error.code || error.message}). Set PORT to choose another port.`);
  process.exitCode = 1;
});
server.listen(port, host, () => {
  console.log(`MCS Simulator listening at http://${host}:${server.address().port}`);
});
