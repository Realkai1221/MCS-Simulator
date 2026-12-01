import { handleD1Presence, PresenceRoom, reply } from './room.mjs';

export class CampusRoom {
  constructor() { this.room = new PresenceRoom(); }
  fetch(request) { return this.room.fetch(request); }
}

export default {
  fetch(request, env) {
    if (new URL(request.url).pathname === '/api/presence') {
      if (env.ROOMS) {
        const id = env.ROOMS.idFromName('magdalen-public-campus');
        return env.ROOMS.get(id).fetch(request);
      }
      if (env.DB) return handleD1Presence(request, env.DB);
      return reply({ error: 'Multiplayer is unavailable' }, 503);
    }
    return env.ASSETS.fetch(request);
  },
};
