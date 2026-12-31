const test = require('node:test');
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const {classifyAgent, captureServerEvent} = require('./posthog');

const DUMMY_KEY = ['posthog', 'unit', 'test'].join('-');

test('classifyAgent maps known AI agents, CLIs, and browsers to low-cardinality families', () => {
  assert.equal(classifyAgent('ClaudeBot/1.0'), 'claude');
  assert.equal(classifyAgent('Claude-User/1.0'), 'claude');
  assert.equal(classifyAgent('GPTBot/1.2'), 'openai');
  assert.equal(classifyAgent('ChatGPT-User/1.0'), 'openai');
  assert.equal(classifyAgent('PerplexityBot/1.0'), 'perplexity');
  assert.equal(classifyAgent('Google-NotebookLM'), 'notebooklm');
  assert.equal(classifyAgent('Cursor/0.50'), 'cursor');
  assert.equal(classifyAgent('curl/8.7.1'), 'curl');
  assert.equal(classifyAgent('python-httpx/0.27.0'), 'python');
  assert.equal(classifyAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X)'), 'browser');
  assert.equal(classifyAgent(''), 'unknown');
  assert.equal(classifyAgent('CustomAgent/1.0'), 'other');
});

test('captureServerEvent is a no-op without apiKey and posts anonymous PostHog payload when configured', async () => {
  let called = 0;
  const noop = await captureServerEvent({
    event: 'docs_mcp_request',
    distinctId: 'mcp:claude',
    apiKey: '',
    fetchImpl: async () => {
      called += 1;
      return {ok: true};
    },
  });
  assert.equal(noop, false);
  assert.equal(called, 0);

  let sentUrl = '';
  let sentBody = null;
  const ok = await captureServerEvent({
    event: 'docs_mcp_request',
    distinctId: 'mcp:claude',
    properties: {method: 'tools/call', tool: 'search_litellm_docs', status: 'ok'},
    apiKey: DUMMY_KEY,
    host: 'https://us.i.posthog.com/',
    fetchImpl: async (url, init) => {
      sentUrl = url;
      sentBody = JSON.parse(init.body);
      return {ok: true};
    },
  });
  assert.equal(ok, true);
  assert.equal(sentUrl, 'https://us.i.posthog.com/capture/');
  assert.equal(sentBody.api_key, DUMMY_KEY);
  assert.equal(sentBody.event, 'docs_mcp_request');
  assert.equal(sentBody.distinct_id, 'mcp:claude');
  assert.equal(sentBody.properties.$process_person_profile, false);
  assert.equal(sentBody.properties.tool, 'search_litellm_docs');

  const failed = await captureServerEvent({
    event: 'docs_mcp_request',
    distinctId: 'mcp:claude',
    apiKey: DUMMY_KEY,
    fetchImpl: async () => {
      throw new Error('network down');
    },
  });
  assert.equal(failed, false);
});

test('Vercel middleware emits docs_agent_fetch via waitUntil and passes through with x-middleware-next', async () => {
  const mod = await import(pathToFileURL(path.resolve(__dirname, '../middleware.js')).href);
  assert.ok(mod.config.matcher.includes('/llms.txt'));
  assert.ok(mod.config.matcher.includes('/rust-migration.md'));
  assert.ok(mod.config.matcher.includes('/blog.md'));
  assert.ok(mod.config.matcher.includes('/docs/:path*'));

  const req = new Request('https://docs.litellm.ai/docs/proxy/docker_quick_start.md', {
    method: 'GET',
    headers: {
      'user-agent': 'Claude-Agent/1.0',
      accept: 'text/markdown',
      referer: 'https://chatgpt.com/c/123?secret=drop',
    },
  });

  const payload = mod.buildAgentFetchPayload(req);
  assert.equal(payload.event, 'docs_agent_fetch');
  assert.equal(payload.distinct_id, 'agent:claude');
  assert.equal(payload.properties.path, '/docs/proxy/docker_quick_start.md');
  assert.equal(payload.properties.resource_type, 'doc_md');
  assert.equal(payload.properties.agent_family, 'claude');
  assert.equal(payload.properties.referer_host, 'chatgpt.com');
  assert.equal(payload.properties.$process_person_profile, false);
  assert.equal(mod.classifyResourceType('/llms.txt'), 'llms_txt');
  assert.equal(mod.classifyResourceType('/rust-migration.md'), 'rust_migration_md');
  assert.equal(mod.classifyResourceType('/blog.md'), 'blog_index_md');
  assert.equal(mod.classifyResourceType('/release_notes/v1.111.0.md'), 'release_note_md');

  let sent = null;
  const ok = await mod.sendAgentFetch(req, {
    apiKey: DUMMY_KEY,
    fetchImpl: async (_url, init) => {
      sent = JSON.parse(init.body);
      return {ok: true};
    },
  });
  assert.equal(ok, true);
  assert.equal(sent.event, 'docs_agent_fetch');

  let waited = false;
  const res = await mod.default(req, {
    waitUntil(promise) {
      waited = promise instanceof Promise;
    },
  });
  assert.equal(waited, true);
  assert.equal(res.headers.get('x-middleware-next'), '1');
});

test('Vercel middleware negotiates Accept: text/markdown to .md mirrors and leaves browsers untouched', async () => {
  const mod = await import(pathToFileURL(path.resolve(__dirname, '../middleware.js')).href);

  assert.equal(mod.wantsMarkdown('text/markdown'), true);
  assert.equal(mod.wantsMarkdown('text/markdown, text/html;q=0.9'), true);
  assert.equal(mod.wantsMarkdown('text/html, text/markdown;q=0.5'), false);
  assert.equal(mod.wantsMarkdown('text/markdown;q=0'), false);
  assert.equal(mod.wantsMarkdown('text/html,application/xhtml+xml,*/*;q=0.8'), false);

  assert.equal(mod.markdownTargetPath('/'), '/index.md');
  assert.equal(mod.markdownTargetPath('/rust-migration'), '/rust-migration.md');
  assert.equal(mod.markdownTargetPath('/rust-migration/'), '/rust-migration.md');
  assert.equal(mod.markdownTargetPath('/docs'), '/docs.md');
  assert.equal(mod.markdownTargetPath('/docs/proxy/docker_quick_start'), '/docs/proxy/docker_quick_start.md');
  assert.equal(mod.markdownTargetPath('/docs/proxy/docker_quick_start/'), '/docs/proxy/docker_quick_start.md');
  assert.equal(mod.markdownTargetPath('/docs/tutorials/Docq.AI'), '/docs/tutorials/Docq.AI.md');
  assert.equal(mod.markdownTargetPath('/release_notes/v1.65.0'), '/release_notes/v1.65.0.md');
  assert.equal(mod.markdownTargetPath('/release_notes/v1.111.0/v1-111-0'), '/release_notes/v1.111.0/v1-111-0.md');
  assert.equal(mod.markdownTargetPath('/blog'), '/blog.md');
  assert.equal(mod.markdownTargetPath('/blog/better-benchmarks'), '/blog/better-benchmarks.md');
  assert.equal(mod.markdownTargetPath('/blog/tags/release'), null);
  assert.equal(mod.markdownTargetPath('/docs/img/diagram.png'), null);

  let mdWaited = false;
  const mdReq = new Request('https://docs.litellm.ai/rust-migration', {
    method: 'GET',
    headers: {'user-agent': 'Claude-Agent/1.0', accept: 'text/markdown'},
  });
  const mdRes = await mod.default(
    mdReq,
    {
      waitUntil(promise) {
        mdWaited = promise instanceof Promise;
      },
    },
    {fetchImpl: async () => ({ok: true, status: 200})},
  );
  assert.equal(mdWaited, true);
  assert.equal(mdRes.headers.get('x-middleware-rewrite'), 'https://docs.litellm.ai/rust-migration.md');
  assert.equal(mdRes.headers.get('x-middleware-next'), null);

  let redirectWaited = false;
  const redirectReq = new Request('https://docs.litellm.ai/docs/proxy/users', {
    method: 'GET',
    headers: {'user-agent': 'Claude-Agent/1.0', accept: 'text/markdown'},
  });
  const redirectRes = await mod.default(
    redirectReq,
    {
      waitUntil() {
        redirectWaited = true;
      },
    },
    {fetchImpl: async () => ({ok: false, status: 404})},
  );
  assert.equal(redirectWaited, false);
  assert.equal(redirectRes.headers.get('x-middleware-next'), '1');
  assert.equal(redirectRes.headers.get('x-middleware-rewrite'), null);

  let browserWaited = false;
  const browserReq = new Request('https://docs.litellm.ai/docs/proxy/docker_quick_start', {
    method: 'GET',
    headers: {'user-agent': 'Mozilla/5.0', accept: 'text/html,application/xhtml+xml,*/*;q=0.8'},
  });
  const browserRes = await mod.default(browserReq, {
    waitUntil() {
      browserWaited = true;
    },
  });
  assert.equal(browserWaited, false);
  assert.equal(browserRes.headers.get('x-middleware-next'), '1');
  assert.equal(browserRes.headers.get('x-middleware-rewrite'), null);
});

test('githubClickTracking parses BerriAI/litellm links and classifies placement', async () => {
  const mod = await import(pathToFileURL(path.resolve(__dirname, '../src/clientModules/githubClickTracking.js')).href);

  assert.deepEqual(mod.parseGithubLink('https://github.com/BerriAI/litellm'), {
    href: 'https://github.com/BerriAI/litellm',
    repo_section: 'repo',
  });
  assert.deepEqual(mod.parseGithubLink('https://github.com/berriai/litellm/releases/tag/v1.114.1?ref=docs'), {
    href: 'https://github.com/berriai/litellm/releases/tag/v1.114.1',
    repo_section: 'releases',
  });
  assert.deepEqual(mod.parseGithubLink('https://github.com/BerriAI/litellm/issues/123'), {
    href: 'https://github.com/BerriAI/litellm/issues/123',
    repo_section: 'issues',
  });
  assert.equal(mod.parseGithubLink('https://github.com/BerriAI/litellm-docs'), null);
  assert.equal(mod.parseGithubLink('https://example.com/BerriAI/litellm'), null);
  assert.equal(mod.parseGithubLink('/docs/proxy/configs'), null);

  const makeAnchor = (matchedSelector, explicit = null) => ({
    getAttribute: (k) => (k === 'data-github-placement' ? explicit : null),
    closest: (sel) => (matchedSelector && sel.includes(matchedSelector) ? {} : null),
  });
  assert.equal(mod.classifyPlacement(makeAnchor('.navbar')), 'navbar');
  assert.equal(mod.classifyPlacement(makeAnchor('.footer')), 'footer');
  assert.equal(mod.classifyPlacement(makeAnchor('.button')), 'cta');
  assert.equal(mod.classifyPlacement(makeAnchor(null)), 'inline');
  assert.equal(mod.classifyPlacement(makeAnchor('.navbar', 'hero')), 'hero');
});
