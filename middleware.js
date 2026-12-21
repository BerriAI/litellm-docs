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

const STATIC_AGENT_PATHS = new Set([
  '/llms.txt',
  '/llms-full.txt',
  '/agent.txt',
  '/sitemap.md',
  '/index.md',
  '/docs.md',
  '/release_notes.md',
  '/blog.md',
  '/rust-migration.md',
]);

export const config = {
  matcher: [
    '/',
    '/llms.txt',
    '/llms-full.txt',
    '/agent.txt',
    '/sitemap.md',
    '/index.md',
    '/docs.md',
    '/release_notes.md',
    '/blog.md',
    '/rust-migration.md',
    '/rust-migration',
    '/rust-migration/',
    '/docs',
    '/docs/',
    '/release_notes',
    '/release_notes/',
    '/blog',
    '/blog/',
    '/docs/:path*',
    '/release_notes/:path*',
    '/blog/:path*',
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

export function isAgentResourcePath(pathname) {
  if (STATIC_AGENT_PATHS.has(pathname)) return true;
  if (!pathname.endsWith('.md')) return false;
  return (
    pathname.startsWith('/docs/') ||
    pathname.startsWith('/release_notes/') ||
    pathname.startsWith('/blog/')
  );
}

function parseQuality(params) {
  for (const param of params) {
    const [k, v] = param.trim().split('=');
    if (k && k.trim().toLowerCase() === 'q' && v !== undefined) {
      const q = Number.parseFloat(v.trim());
      if (Number.isFinite(q)) return Math.max(0, Math.min(1, q));
    }
  }
  return 1;
}

export function wantsMarkdown(acceptHeader) {
  if (typeof acceptHeader !== 'string' || !acceptHeader.toLowerCase().includes('text/markdown')) {
    return false;
  }
  let mdQ = -1;
  let htmlQ = -1;
  for (const part of acceptHeader.split(',')) {
    const [rawType, ...params] = part.trim().split(';');
    const type = (rawType || '').trim().toLowerCase();
    if (type === 'text/markdown') {
      mdQ = Math.max(mdQ, parseQuality(params));
    } else if (type === 'text/html') {
      htmlQ = Math.max(htmlQ, parseQuality(params));
    }
  }
  if (mdQ <= 0) return false;
  if (htmlQ > mdQ) return false;
  return true;
}

const STATIC_ASSET_EXT_RE =
  /\.(?:md|txt|html|htm|js|mjs|cjs|css|map|json|xml|rss|atom|png|jpe?g|gif|webp|avif|svg|ico|woff2?|ttf|eot|otf|pdf|mp4|webm|zip|gz|yaml|yml)$/i;

export function markdownTargetPath(pathname) {
  if (pathname === '/') return '/index.md';
  const trimmed = pathname.replace(/\/+$/, '');
  if (trimmed === '/rust-migration') return '/rust-migration.md';
  if (trimmed === '/docs') return '/docs.md';
  if (trimmed === '/release_notes') return '/release_notes.md';
  if (trimmed === '/blog') return '/blog.md';
  if (
    !trimmed.startsWith('/docs/') &&
    !trimmed.startsWith('/release_notes/') &&
    !trimmed.startsWith('/blog/')
  ) {
    return null;
  }
  if (
    trimmed === '/blog/archive' ||
    trimmed.startsWith('/blog/tags') ||
    trimmed.startsWith('/blog/page/') ||
    trimmed.startsWith('/blog/authors')
  ) {
    return null;
  }
  const lastSegment = trimmed.slice(trimmed.lastIndexOf('/') + 1);
  if (!lastSegment || STATIC_ASSET_EXT_RE.test(lastSegment)) {
    return null;
  }
  return `${trimmed}.md`;
}

function parseRefererHost(rawReferer) {
  if (!rawReferer) return null;
  try {
    return new URL(rawReferer).hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function buildAgentFetchPayload(request, {targetPath = null, negotiated = false} = {}) {
  const url = new URL(request.url);
  const effectivePath = targetPath || url.pathname;
  const userAgent = (request.headers.get('user-agent') || '').slice(0, 160);
  const agentFamily = classifyAgent(userAgent);
  return {
    event: 'docs_agent_fetch',
    distinct_id: `agent:${agentFamily}`,
    properties: {
      $process_person_profile: false,
      $lib: 'litellm-docs-edge',
      path: effectivePath,
      resource_type: classifyResourceType(effectivePath),
      negotiated,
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
  targetPath = null,
  negotiated = false,
} = {}) {
  if (!apiKey || typeof fetchImpl !== 'function') return Promise.resolve(false);
  const payload = buildAgentFetchPayload(request, {targetPath, negotiated});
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

export async function markdownMirrorExists(targetUrl, fetchImpl = globalThis.fetch) {
  if (typeof fetchImpl !== 'function') return true;
  try {
    const res = await fetchImpl(targetUrl.toString(), {
      method: 'HEAD',
      redirect: 'manual',
      headers: {'x-litellm-md-probe': '1'},
      signal: typeof AbortSignal?.timeout === 'function' ? AbortSignal.timeout(CAPTURE_TIMEOUT_MS) : undefined,
    });
    return Boolean(res && (res.ok || (res.status >= 300 && res.status < 400)));
  } catch {
    return false;
  }
}

export default async function middleware(request, context, {fetchImpl = globalThis.fetch} = {}) {
  if (request.headers.get('x-litellm-md-probe') === '1') {
    return new Response(null, {headers: {'x-middleware-next': '1'}});
  }

  const url = new URL(request.url);
  if (isAgentResourcePath(url.pathname)) {
    const task = sendAgentFetch(request, {fetchImpl});
    if (typeof context?.waitUntil === 'function') {
      context.waitUntil(task);
    }
    return new Response(null, {headers: {'x-middleware-next': '1'}});
  }

  const method = (request.method || 'GET').toUpperCase();
  if ((method === 'GET' || method === 'HEAD') && wantsMarkdown(request.headers.get('accept'))) {
    const mdPath = markdownTargetPath(url.pathname);
    if (mdPath) {
      const targetUrl = new URL(url.toString());
      targetUrl.pathname = mdPath;
      if (await markdownMirrorExists(targetUrl, fetchImpl)) {
        const task = sendAgentFetch(request, {fetchImpl, targetPath: mdPath, negotiated: true});
        if (typeof context?.waitUntil === 'function') {
          context.waitUntil(task);
        }
        return new Response(null, {
          headers: {'x-middleware-rewrite': targetUrl.toString()},
        });
      }
    }
  }

  return new Response(null, {headers: {'x-middleware-next': '1'}});
}
