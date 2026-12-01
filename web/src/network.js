// Each browser tab gets its own session, even when two visitors share a device.
const ENDPOINT = '/api/presence';
const TICK_MS = 200;

function sessionToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('');
}

function send(op, token, pose, options = {}) {
  return fetch(ENDPOINT, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin',
    body: JSON.stringify({ op, token, pose }), ...options,
  });
}

export function createNetwork({ onPlayers = () => {}, onStatus = () => {} } = {}) {
  let current = null;
  let pose = { x: 0, y: 0, z: 0, yaw: 0, moving: false, bike: false, avatar: 0 };
  let lastState = 'offline';
  let lastCount = 0;

  function report(state, count = 0) {
    if (state === lastState && count === lastCount) return;
    lastState = state;
    lastCount = count;
    onStatus({ state, count });
  }

  function leave(token) {
    send('leave', token, undefined, { keepalive: true }).catch(() => {});
  }

  function stop(state, notifyServer = true) {
    const session = current;
    current = null;
    if (session) {
      clearTimeout(session.timer);
      globalThis.removeEventListener?.('pagehide', disconnect);
      if (notifyServer) leave(session.token);
    }
    onPlayers([]);
    report(state);
  }

  function disconnect() { stop('offline'); }

  async function poll(session) {
    const op = session.joined ? 'sync' : 'join';
    let delay = TICK_MS;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await send(op, session.token, pose, { signal: controller.signal });
      if (current !== session) {
        if (op === 'join' && response.ok) leave(session.token);
        return;
      }
      if (response.status === 409) return stop('full', false);
      if ([403, 404, 405, 415, 501, 503].includes(response.status)) return stop('unavailable', false);
      if (response.status === 410) {
        session.joined = false;
        onPlayers([]);
        report('reconnecting');
      } else if (response.status !== 429) {
        if (!response.ok) throw new Error('Connection interrupted');
        if (!response.headers.get('content-type')?.includes('application/json')) return stop('unavailable', false);
        const snapshot = await response.json();
        if (current !== session) {
          if (op === 'join') leave(session.token);
          return;
        }
        if (!Array.isArray(snapshot.players) || !Number.isInteger(snapshot.count)) return stop('unavailable');
        session.joined = true;
        session.failures = 0;
        if (snapshot.count === 1 && !pose.moving) delay = 650;
        onPlayers(snapshot.players);
        report('online', snapshot.count);
      }
    } catch {
      if (current !== session) return;
      session.failures += 1;
      if (!session.joined && session.failures >= 4) return stop('unavailable');
      delay = Math.min(8000, 400 * 2 ** Math.min(5, session.failures));
      onPlayers([]);
      report('reconnecting');
    } finally {
      clearTimeout(timeout);
      if (current === session) session.timer = setTimeout(() => poll(session), delay);
    }
  }

  function connect() {
    if (current) return;
    current = { token: sessionToken(), joined: false, timer: null, failures: 0 };
    globalThis.addEventListener?.('pagehide', disconnect);
    report('connecting');
    void poll(current);
  }

  return { connect, disconnect, update(nextPose) { pose = nextPose; } };
}
