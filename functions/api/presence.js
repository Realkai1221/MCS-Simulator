export function onRequest({ request, env }) {
  return env.CAMPUS.fetch(request);
}
