import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const manifest = JSON.parse(await readFile(new URL('dist/.openai/hosting.json', root), 'utf8'));
assert.equal(manifest.d1, 'DB');
assert.ok(manifest.project_id);
const source = await readFile(new URL('dist/server/index.js', root));
const worker = (await import(`data:text/javascript;base64,${source.toString('base64')}`)).default;
const request = (path, options) => new Request(`https://campus.example${path}`, options);
for (const [path, filename] of [['/', 'index.html'], ['/src/network.js', 'src/network.js'], ['/assets/dm-sans.ttf', 'assets/dm-sans.ttf']]) {
  const result = await worker.fetch(request(path), {});
  assert.equal(result.status, 200, path);
  assert.deepEqual(Buffer.from(await result.arrayBuffer()), await readFile(new URL('web/' + filename, root)), path);
  const cached = await worker.fetch(request(path, { headers: { 'if-none-match': result.headers.get('etag') } }), {});
  assert.equal(cached.status, 304, path);
}
const invalidPacket = await worker.fetch(request('/api/presence', { method: 'POST' }), { DB: {} });
assert.equal(invalidPacket.status, 415);
assert.equal((await worker.fetch(request('/missing.asset'), {})).status, 404);
console.log('Sites Worker verified. HTML, JavaScript, fonts, cache and presence routes passed.');
