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

function classifyAgent(userAgent) {
  const ua = typeof userAgent === 'string' ? userAgent.trim() : '';
  if (!ua) return 'unknown';
  for (const [pattern, family] of AGENT_PATTERNS) {
    if (pattern.test(ua)) return family;
  }
  return 'other';
}

function captureServerEvent({
  event,
  distinctId,
  properties = {},
  apiKey = process.env.POSTHOG_API_KEY,
  host = process.env.POSTHOG_HOST || DEFAULT_POSTHOG_HOST,
  fetchImpl = globalThis.fetch,
}) {
  if (!apiKey || typeof fetchImpl !== 'function') return Promise.resolve(false);
  const url = `${String(host).replace(/\/+$/, '')}/capture/`;
  const payload = {
    api_key: apiKey,
    event,
    distinct_id: distinctId || 'anonymous-agent',
    properties: {
      $process_person_profile: false,
      $lib: 'litellm-docs-server',
      ...properties,
    },
  };
  return Promise.resolve()
    .then(() =>
      fetchImpl(url, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(payload),
        signal: typeof AbortSignal?.timeout === 'function' ? AbortSignal.timeout(CAPTURE_TIMEOUT_MS) : undefined,
      }),
    )
    .then((res) => Boolean(res && res.ok))
    .catch(() => false);
}

function scheduleWaitUntil(promise) {
  if (!promise) return;
  const ctx = globalThis[Symbol.for('@vercel/request-context')]?.get?.();
  if (typeof ctx?.waitUntil === 'function') {
    ctx.waitUntil(promise);
  }
}

module.exports = {
  DEFAULT_POSTHOG_HOST,
  classifyAgent,
  captureServerEvent,
  scheduleWaitUntil,
};
