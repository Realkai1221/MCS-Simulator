import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { CAPACITY, IDLE_MS, PresenceRoom, handleD1Presence } from '../server/room.mjs';
import { createNetwork } from '../web/src/network.js';

const pose = { x: 11, y: 0, z: 32, yaw: 1, moving: true, bike: false, avatar: 3 };
const token = n => n.toString(16).padStart(32, '0');
const origin = 'http://localhost:8765';

// Exercise the same SQL against SQLite as the D1 binding runs in production.
function sqliteBinding() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../drizzle/0000_presence.sql', import.meta.url), 'utf8'));
  return {
    prepare(sql) {
      const statement = db.prepare(sql);
      return { bind(...args) { return {
        run: () => ({ meta: { changes: statement.run(...args).changes } }),
        all: () => ({ results: statement.all(...args) }),
        reads: sql.startsWith('SELECT'),
      }; } };
    },
    batch(statements) {
      db.exec('BEGIN');
      try {
        const result = statements.map(statement => statement.reads ? statement.all() : statement.run());
        db.exec('COMMIT');
        return result;
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    },
    close() { db.close(); },
  };
}

for (const backend of ['memory', 'D1']) {
  test(`${backend} shares movement, expires sessions, and enforces room capacity`, async t => {
    let now = 10_000;
    const memory = new PresenceRoom(() => now);
    const db = backend === 'D1' && sqliteBinding();
    if (db) t.after(() => db.close());
    const send = async (op, n, state = pose, extra = {}) => {
      const req = new Request(origin + '/api/presence', {
        method: 'POST', headers: { 'content-type': 'application/json', origin, ...extra },
        body: JSON.stringify({ op, token: token(n), pose: state }),
      });
      return db ? handleD1Presence(req, db, now) : memory.fetch(req);
    };

    const [a, b] = await Promise.all([send('join', 1), send('join', 2)]);
    assert.equal(a.status, 200);
    assert.equal(b.status, 200);
    const alice = await a.json();
    const bob = await b.json();
    assert.notEqual(alice.id, bob.id);
    now += 200;
    const moved = { ...pose, x: 18, bike: true, avatar: 5, message: 'ignored' };
    await send('sync', 2, moved);
    const seen = await (await send('sync', 1, { ...pose, y: 1 })).json();
    assert.equal(seen.count, 2);
    assert.equal(seen.players.length, 1);
    const other = seen.players[0];
    assert.deepEqual(other, { id: bob.id, name: other.name, ...pose, x: 18, bike: true, avatar: 5 });
    assert.equal((await send('sync', 1)).status, 429);
    now += 200;
    assert.equal((await (await send('join', 1)).json()).id, alice.id);
    await send('leave', 2);
    now += 200;
    assert.equal((await (await send('sync', 1)).json()).count, 1);
    assert.equal((await send('sync', 2)).status, 410);
    assert.equal((await send('post', 1)).status, 400);
    assert.equal((await send('join', 2, pose, { origin: 'https://elsewhere.test' })).status, 403);
    assert.equal((await send('join', 2, { ...pose, x: 'x'.repeat(1800) })).status, 400);
    for (let n = 2; n <= CAPACITY; n++) assert.equal((await send('join', n)).status, 200);
    assert.equal((await send('join', CAPACITY + 1)).status, 409);
    now += IDLE_MS + 1;
    assert.equal((await send('sync', 1)).status, 410);
    const cleanRoom = await (await send('join', CAPACITY + 1)).json();
    assert.equal(cleanRoom.count, 1);
  });
}

test('two client instances see each other move and leave', async t => {
  const room = new PresenceRoom();
  t.mock.method(globalThis, 'fetch', (url, options) => room.fetch(new Request(new URL(url, origin), options)));
  let seen = [];
  let status;
  const observer = createNetwork({ onPlayers: players => { seen = players; }, onStatus: value => { status = value; } });
  const walker = createNetwork();
  t.after(() => { walker.disconnect(); observer.disconnect(); });
  async function until(predicate) {
    const deadline = Date.now() + 2500;
    while (!predicate() && Date.now() < deadline) await new Promise(r => setTimeout(r, 20));
    assert.ok(predicate(), 'expected presence update');
  }
  observer.connect();
  walker.update(pose);
  walker.connect();
  await until(() => status?.state === 'online' && status.count === 2 && seen[0]?.x === 11);
  walker.update({ ...pose, x: 25, avatar: 4, bike: true });
  await until(() => seen[0]?.x === 25 && seen[0]?.avatar === 4 && seen[0]?.bike);
  walker.disconnect();
  await until(() => status.count === 1 && seen.length === 0);
});
