import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorkshopSignupHandler} from './signup.mjs';

const env = {VERCEL: '1'};
const handoffOrigins = [
  'https://handoff.litellm.ai',
  'https://litellm-handoff.onrender.com',
  'https://litellm-workshop-directions.ishaan196385.chatgpt.site',
];

async function invoke(handler, options = {}) {
  const req = {
    method: options.method || 'POST',
    headers: {host: 'docs.litellm.ai', origin: 'https://docs.litellm.ai', 'content-type': 'application/json', ...options.headers},
    socket: {remoteAddress: options.remoteAddress || '203.0.113.1'},
    get body() { assert.fail('The retired endpoint read the request body'); },
  };
  const result = {};
  const res = {
    writeHead(status, headers) { Object.assign(result, {status, headers}); },
    end(value) { result.body = value === undefined ? undefined : JSON.parse(value); },
  };
  await handler(req, res);
  return result;
}

test('POST returns a closure error without reading a submission or calling Zapier', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', () => assert.fail('The retired endpoint attempted to forward a submission'));
  const handler = createWorkshopSignupHandler({env: {...env, WORKSHOP_ZAPIER_WEBHOOK_URL: 'https://hooks.zapier.com/hooks/catch/test-owner/test-hook/'}});
  for (const origin of ['https://docs.litellm.ai', undefined, ...handoffOrigins]) {
    const result = await invoke(handler, {headers: {origin}});
    assert.equal(result.status, 410);
    assert.deepEqual(result.body, {error: 'Workshop signups are closed.'});
    assert.equal(result.headers['Content-Type'], 'application/json');
    assert.equal(result.headers['Cache-Control'], 'no-store');
    assert.equal(result.headers['Access-Control-Allow-Origin'], handoffOrigins.includes(origin) ? origin : undefined);
    assert.equal(result.headers.Vary, handoffOrigins.includes(origin) ? 'Origin' : undefined);
  }
  assert.equal(fetch.mock.callCount(), 0);
});

test('methods other than POST and OPTIONS are rejected', async () => {
  const result = await invoke(createWorkshopSignupHandler({env}), {method: 'GET'});
  assert.equal(result.status, 405);
  assert.equal(result.headers.Allow, 'POST, OPTIONS');
});

test('HANDOFF preflight allows only POST and Content-Type without calling Zapier', async () => {
  const handler = createWorkshopSignupHandler({env});
  for (const origin of handoffOrigins) {
    const result = await invoke(handler, {method: 'OPTIONS', headers: {
      origin, 'sec-fetch-site': 'cross-site', 'access-control-request-method': 'POST',
      'access-control-request-headers': 'content-type',
    }});
    assert.equal(result.status, 204);
    assert.equal(result.body, undefined);
    assert.equal(result.headers['Access-Control-Allow-Origin'], origin);
    assert.equal(result.headers['Access-Control-Allow-Methods'], 'POST');
    assert.equal(result.headers['Access-Control-Allow-Headers'], 'Content-Type');
    assert.equal(result.headers['Access-Control-Allow-Credentials'], undefined);
    assert.equal(result.headers.Vary, 'Origin');
  }
  for (const headers of [
    {'access-control-request-method': 'DELETE'},
    {'access-control-request-method': 'POST', 'access-control-request-headers': 'Content-Type, Authorization'},
    {'access-control-request-method': 'POST', 'access-control-request-headers': 'X-Custom'},
    {'access-control-request-method': undefined},
  ]) {
    const result = await invoke(handler, {method: 'OPTIONS', headers: {origin: handoffOrigins[0], ...headers}});
    assert.equal(result.status, 403);
  }
});

test('origin must match both the allowed deployment and request host', async () => {
  const handler = createWorkshopSignupHandler({env});
  for (const headers of [
    {origin: undefined}, {origin: 'https://evil.example'}, {origin: 'null'},
    {host: 'evil.example'}, {'sec-fetch-site': 'cross-site'},
    {origin: 'http://localhost:3333', host: 'localhost:3333'},
  ]) assert.equal((await invoke(handler, {method: 'OPTIONS', headers: {'access-control-request-method': 'POST', ...headers}})).status, 403);
});

test('configured preview origins and actual loopback development are accepted', async () => {
  for (const config of [
    {env: {...env, VERCEL_URL: 'preview.vercel.app'}, origin: 'https://preview.vercel.app', remoteAddress: '203.0.113.1'},
    {env: {...env, VERCEL_BRANCH_URL: 'branch.vercel.app'}, origin: 'https://branch.vercel.app', remoteAddress: '203.0.113.1'},
    {env: {...env, VERCEL: undefined}, origin: 'http://127.0.0.1:3333', remoteAddress: '127.0.0.1'},
  ]) {
    const handler = createWorkshopSignupHandler({env: config.env});
    const result = await invoke(handler, {
      method: 'OPTIONS',
      headers: {host: new URL(config.origin).host, origin: config.origin, 'access-control-request-method': 'POST'},
      remoteAddress: config.remoteAddress,
    });
    assert.equal(result.status, 204);
  }
});

test('HANDOFF CORS does not accept lookalike origins, non-HTTPS origins, or arbitrary hosts', async () => {
  const handler = createWorkshopSignupHandler({env});
  const badOrigins = [
    'https://handoff.litellm.ai.evil.example', 'https://evil.handoff.litellm.ai',
    'https://litellm-handoff.onrender.com.evil.example', 'https://another.onrender.com',
    'http://handoff.litellm.ai', 'https://handoff.litellm.ai:444',
    'https://handoff.litellm.ai/', 'https://user@handoff.litellm.ai',
  ];
  for (const headers of [...badOrigins.map(origin => ({origin})), {origin: handoffOrigins[0], host: 'evil.example'}]) {
    for (const method of ['POST', 'OPTIONS']) {
      const result = await invoke(handler, {method, headers: {'access-control-request-method': 'POST', ...headers}});
      assert.equal(result.status, method === 'POST' ? 410 : 403);
      assert.equal(result.headers['Access-Control-Allow-Origin'], undefined);
    }
  }
});
