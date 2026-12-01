const types = {
  html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', mjs: 'text/javascript',
  json: 'application/json', webmanifest: 'application/manifest+json', svg: 'image/svg+xml',
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', avif: 'image/avif',
  woff2: 'font/woff2', ttf: 'font/ttf', ico: 'image/x-icon', txt: 'text/plain; charset=utf-8',
};

export function contentType(path) {
  return types[path.split('.').at(-1)] || 'application/octet-stream';
}

// Sites serves the web tree and the D1 presence API from the same Worker URL.
export function createSitesWorker(files, handlePresence) {
  return { fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path === '/api/presence') {
      return env.DB ? handlePresence(request, env.DB) : Response.json({ error: 'Multiplayer unavailable' }, { status: 503 });
    }
    if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, { status: 405 });
    const file = files[path.endsWith('/') ? path + 'index.html' : path];
    if (!file) return new Response('Not found', { status: 404 });
    const headers = { 'Content-Type': contentType(path.endsWith('/') ? path + 'index.html' : path), 'Cache-Control': 'no-cache', ETag: file.etag };
    if (request.headers.get('if-none-match') === file.etag) return new Response(null, { status: 304, headers });
    if (request.method === 'HEAD') return new Response(null, { headers });
    file.bytes ||= Uint8Array.from(atob(file.data), char => char.charCodeAt(0));
    return new Response(file.bytes, { headers });
  } };
}
