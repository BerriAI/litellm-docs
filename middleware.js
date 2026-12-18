const DEFAULT_POSTHOG_HOST = 'https://us.i.posthog.com';
const CAPTURE_TIMEOUT_MS = 1500;

const AGENT_PATTERNS = [
  [/claude|anthropic/i, 'claude'],
  [/gptbot|chatgpt|oai-searchbot|openai/i, 'openai'],
  [/perplexity/i, 'perplexity'],
  [/notebooklm/i, 'notebooklm'],
  [/cursor/i, 'cursor'],
  [/codex/i, 'codex'],
  [/windsurf|codeium/i, 'windsurf'],
  [/copilot/i, 'copilot'],
  [/^curl\//i, 'curl'],
  [/python|httpx|aiohttp|urllib/i, 'python'],
  [/node|undici|axios/i, 'node'],
  [/go-http-client/i, 'go'],
  [/mozilla\/5\.0/i, 'browser'],
];

export const config = {
  matcher: [
    '/llms.txt',
    '/llms-full.txt',
    '/agent.txt',
    '/sitemap.md',
    '/index.md',
    '/blog.md',
    '/rust-migration.md',
    '/docs/:path*.md',
    '/release_notes/:path*.md',
    '/blog/:path*.md',
  ],
};

export function classifyAgent(userAgent) {
  const ua = typeof userAgent === 'string' ? userAgent.trim() : '';
  if (!ua) return 'unknown';
  for (const [pattern, family] of AGENT_PATTERNS) {
    if (pattern.test(ua)) return family;
  }
  return 'other';
}

export function classifyResourceType(pathname) {
  if (pathname === '/llms.txt') return 'llms_txt';
  if (pathname === '/llms-full.txt') return 'llms_full_txt';
  if (pathname === '/agent.txt') return 'agent_txt';
  if (pathname === '/sitemap.md') return 'sitemap_md';
  if (pathname === '/index.md') return 'index_md';
  if (pathname === '/blog.md') return 'blog_index_md';
  if (pathname === '/rust-migration.md') return 'rust_migration_md';
  if (pathname.startsWith('/docs/')) return 'doc_md';
  if (pathname.startsWith('/release_notes/')) return 'release_note_md';
  if (pathname.startsWith('/blog/')) return 'blog_md';
  return 'other_md';
}

function parseRefererHost(rawReferer) {
  if (!rawReferer) return null;
  try {
    return new URL(rawReferer).hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function buildAgentFetchPayload(request) {
  const url = new URL(request.url);
  const userAgent = (request.headers.get('user-agent') || '').slice(0, 160);
  const agentFamily = classifyAgent(userAgent);
  return {
    event: 'docs_agent_fetch',
    distinct_id: `agent:${agentFamily}`,
    properties: {
      $process_person_profile: false,
      $lib: 'litellm-docs-edge',
      path: url.pathname,
      resource_type: classifyResourceType(url.pathname),
      method: request.method || 'GET',
      agent_family: agentFamily,
      user_agent: userAgent,
      accept: (request.headers.get('accept') || '').slice(0, 100),
      referer_host: parseRefererHost(request.headers.get('referer')),
    },
  };
}

export function sendAgentFetch(request, {
  apiKey = process.env.POSTHOG_API_KEY,
  host = process.env.POSTHOG_HOST || DEFAULT_POSTHOG_HOST,
  fetchImpl = globalThis.fetch,
} = {}) {
  if (!apiKey || typeof fetchImpl !== 'function') return Promise.resolve(false);
  const payload = buildAgentFetchPayload(request);
  const endpoint = `${String(host).replace(/\/+$/, '')}/capture/`;
  return Promise.resolve()
    .then(() =>
      fetchImpl(endpoint, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({api_key: apiKey, ...payload}),
        signal: typeof AbortSignal?.timeout === 'function' ? AbortSignal.timeout(CAPTURE_TIMEOUT_MS) : undefined,
      }),
    )
    .then((res) => Boolean(res && res.ok))
    .catch(() => false);
}

export default function middleware(request, context) {
  const task = sendAgentFetch(request);
  if (typeof context?.waitUntil === 'function') {
    context.waitUntil(task);
  }
  return new Response(null, {headers: {'x-middleware-next': '1'}});
}
