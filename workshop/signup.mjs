const HANDOFF_ORIGINS = new Set(['https://handoff.litellm.ai', 'https://litellm-handoff.onrender.com', 'https://litellm-workshop-directions.ishaan196385.chatgpt.site']);
const loopback = host => ['localhost', '127.0.0.1', '::1', '[::1]', '::ffff:127.0.0.1'].includes(host);

function send(res, status, body, headers = {}) {
  res.writeHead(status, {'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers});
  res.end(JSON.stringify(body));
}

function allowedOrigin(req, env) {
  const raw = req.headers.origin;
  if (typeof raw !== 'string') return null;
  try {
    const url = new URL(raw);
    if (url.origin !== raw) return null;
    const origins = new Set(['https://docs.litellm.ai']);
    if (env.DOCS_ORIGIN) origins.add(new URL(env.DOCS_ORIGIN).origin);
    for (const value of [env.VERCEL_URL, env.VERCEL_BRANCH_URL, env.VERCEL_PROJECT_PRODUCTION_URL]) {
      if (value) origins.add(new URL(`https://${value}`).origin);
    }
    // HANDOFF submits to this docs endpoint; only these exact sites may use CORS.
    const allowedHost = [...origins].some(value => new URL(value).host === req.headers.host);
    if (HANDOFF_ORIGINS.has(raw) && allowedHost) return raw;
    if (url.host !== req.headers.host || req.headers['sec-fetch-site'] === 'cross-site') return null;
    if (url.protocol === 'https:' && origins.has(raw)) return raw;
    if (env.VERCEL !== '1' && url.protocol === 'http:' && loopback(url.hostname) && loopback(req.socket?.remoteAddress)) return raw;
  } catch { /* Invalid origins are rejected. */ }
  return null;
}

export function createWorkshopSignupHandler({env = process.env} = {}) {
  return async (req, res) => {
    if (!['POST', 'OPTIONS'].includes(req.method)) return send(res, 405, {error: 'Use POST.'}, {Allow: 'POST, OPTIONS'});
    const origin = allowedOrigin(req, env);
    const cors = HANDOFF_ORIGINS.has(origin) ? {'Access-Control-Allow-Origin': origin, Vary: 'Origin'} : {};
    const reply = (status, body, headers = {}) => send(res, status, body, {...cors, ...headers});
    if (req.method === 'OPTIONS') {
      if (!origin) return send(res, 403, {error: 'Origin not allowed.'});
      const requestedHeaders = String(req.headers['access-control-request-headers'] || '').split(',').map(value => value.trim().toLowerCase()).filter(Boolean);
      if (req.headers['access-control-request-method'] !== 'POST' || requestedHeaders.some(value => value !== 'content-type')) {
        return reply(403, {error: 'Preflight not allowed.'});
      }
      return reply(204, undefined, {'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '600'});
    }
    return reply(410, {error: 'Workshop signups are closed.'});
  };
}
