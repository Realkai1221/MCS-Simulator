// Visitors share a public snapshot. Their private session tokens stay on the server.
export const CAPACITY = 32;
export const IDLE_MS = 20_000;
const BODY_LIMIT = 1024;
const TOKEN = /^[a-f0-9]{32}$/;
const BIRDS = ['Heron', 'Swift', 'Wren', 'Finch', 'Robin', 'Kestrel', 'Swan', 'Lark'];
const COLOURS = ['Amber', 'Silver', 'Copper', 'Indigo'];

export function reply(body, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

async function readPacket(request) {
  if (Number(request.headers.get('content-length')) > BODY_LIMIT) return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  const bytes = new Uint8Array(BODY_LIMIT);
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (size + value.length > BODY_LIMIT) {
        await reader.cancel();
        return null;
      }
      bytes.set(value, size);
      size += value.length;
    }
    return JSON.parse(new TextDecoder().decode(bytes.subarray(0, size)));
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

function cleanPose(pose) {
  if (!pose || ![pose.x, pose.y, pose.z, pose.yaw].every(Number.isFinite)) return null;
  const coordinate = (value, limit) => Math.round(100 * Math.min(limit, Math.max(-limit, value))) / 100;
  return {
    x: coordinate(pose.x, 2048), y: coordinate(pose.y, 256), z: coordinate(pose.z, 2048),
    yaw: coordinate(pose.yaw % (2 * Math.PI), 7),
    moving: pose.moving === true, bike: pose.bike === true,
    avatar: Number.isInteger(pose.avatar) && pose.avatar >= 0 && pose.avatar <= 5 ? pose.avatar : 0,
  };
}

export function visitorName(slot) {
  return `${COLOURS[Math.floor(slot / BIRDS.length)]} ${BIRDS[slot % BIRDS.length]}`;
}

export async function readAction(request) {
  if (request.method !== 'POST') return reply({ error: 'Use POST' }, 405);
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return reply({ error: 'Cross-origin request' }, 403);
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') {
    return reply({ error: 'Expected JSON' }, 415);
  }
  const packet = await readPacket(request);
  if (typeof packet?.token !== 'string' || !TOKEN.test(packet.token)) return reply({ error: 'Invalid session' }, 400);
  if (packet.op === 'leave') return { op: 'leave', token: packet.token };
  if (packet.op !== 'join' && packet.op !== 'sync') return reply({ error: 'Unknown action' }, 400);
  const pose = cleanPose(packet.pose);
  if (!pose) return reply({ error: 'Invalid position' }, 400);
  return { op: packet.op, token: packet.token, pose };
}

export class PresenceRoom {
  constructor(now = Date.now) {
    this.now = now;
    this.visitors = new Map();
    this.nextId = 1;
  }

  async fetch(request) {
    const packet = await readAction(request);
    if (packet instanceof Response) return packet;
    const now = this.now();
    for (const [token, visitor] of this.visitors) {
      if (now - visitor.lastSeen > IDLE_MS) this.visitors.delete(token);
    }
    if (packet.op === 'leave') {
      this.visitors.delete(packet.token);
      return reply({ left: true });
    }
    let visitor = this.visitors.get(packet.token);
    if (!visitor) {
      if (packet.op !== 'join') return reply({ error: 'Session expired' }, 410);
      if (this.visitors.size >= CAPACITY) return reply({ error: 'Room full' }, 409);
      const occupied = new Set(Array.from(this.visitors.values(), player => player.slot));
      let slot = Math.floor(Math.random() * CAPACITY);
      while (occupied.has(slot)) slot = (slot + 1) % CAPACITY;
      const name = visitorName(slot);
      visitor = { id: this.nextId++, name, slot };
      this.visitors.set(packet.token, visitor);
    } else if (now - visitor.lastSeen < 60) {
      return reply({ error: 'Slow down' }, 429);
    }
    visitor.pose = packet.pose;
    visitor.lastSeen = now;
    const players = [];
    for (const other of this.visitors.values()) {
      if (other !== visitor) players.push({ id: other.id, name: other.name, ...other.pose });
    }
    return reply({ id: visitor.id, count: this.visitors.size, players });
  }
}

// Each batch is one transaction. Joining visitors take different slots even when
// their requests reach separate Worker instances at exactly the same time.
export async function handleD1Presence(request, db, now = Date.now()) {
  const packet = await readAction(request);
  if (packet instanceof Response) return packet;
  if (packet.op === 'leave') {
    await db.prepare('DELETE FROM campus_visitors WHERE token = ? OR last_seen < ?')
      .bind(packet.token, now - IDLE_MS).run();
    return reply({ left: true });
  }
  const encoded = JSON.stringify(packet.pose);
  const update = db.prepare(`
    UPDATE campus_visitors SET last_seen = ?, pose = ?
    WHERE token = ? AND last_seen BETWEEN ? AND ? AND (pose <> ? OR last_seen <= ?)
  `).bind(now, encoded, packet.token, now - IDLE_MS, now - 60, encoded, now - 5000);
  const statements = [];
  if (packet.op === 'join') {
    statements.push(db.prepare('DELETE FROM campus_visitors WHERE last_seen < ?').bind(now - IDLE_MS));
    statements.push(update);
    statements.push(db.prepare(`
      WITH RECURSIVE slots(slot) AS (
        SELECT 0 UNION ALL SELECT slot + 1 FROM slots WHERE slot + 1 < ?
      )
      INSERT INTO campus_visitors (token, slot, last_seen, pose)
      SELECT ?, slot, ?, ? FROM slots
      WHERE slot NOT IN (SELECT slot FROM campus_visitors)
        AND NOT EXISTS (SELECT 1 FROM campus_visitors WHERE token = ?)
      ORDER BY RANDOM() LIMIT 1
    `).bind(CAPACITY, packet.token, now, encoded, packet.token));
  } else {
    statements.push(update);
  }
  statements.push(db.prepare('SELECT id, slot, pose, last_seen, token = ? AS self FROM campus_visitors WHERE last_seen >= ?')
    .bind(packet.token, now - IDLE_MS));
  const result = await db.batch(statements);
  const rows = result.at(-1).results;
  const self = rows.find(row => row.self);
  if (!self) {
    return packet.op === 'join' ? reply({ error: 'Room full' }, 409) : reply({ error: 'Session expired' }, 410);
  }
  // A stationary visitor still receives peers' positions but only renews their row every five seconds.
  const written = result.slice(packet.op === 'join' ? 1 : 0, -1).some(statement => statement.meta.changes > 0);
  if (!written && now - self.last_seen < 60) return reply({ error: 'Slow down' }, 429);
  const players = rows.filter(row => !row.self).map(row => ({ id: row.id, name: visitorName(row.slot), ...JSON.parse(row.pose) }));
  return reply({ id: self.id, count: rows.length, players });
}
