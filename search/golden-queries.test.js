const test = require('node:test');
const assert = require('node:assert/strict');
const {createIndex} = require('./engine');
const {auditQueries} = require('./golden-queries');

test('golden queries report one-based page ranks for section hits and null for misses', () => {
  const index = createIndex([
    {id: 'api-key-ttl', title: 'API Key TTL', url: '/docs/key-ttl', text: 'Configure key expiry.'},
    {id: 'keys', title: 'Virtual Keys', url: '/docs/keys#ttl', heading: 'API key TTL', text: 'Set API key TTL.'},
  ]);
  const query = '  API key   TTL  ';
  const topResults = ['/docs/key-ttl', '/docs/keys#ttl'];
  assert.deepEqual(auditQueries(index, [
    {query, expected_path: '/docs/keys/'},
    {query, expected_path: '/docs/unknown', max_rank: 5},
  ]), [
    {query, expected_path: '/docs/keys/', rank: 2, max_rank: 3, top_results: topResults},
    {query, expected_path: '/docs/unknown', rank: null, max_rank: 5, top_results: topResults},
  ]);
  assert.throws(() => auditQueries(index, [{query, expected_path: 'https://docs.litellm.ai/docs/keys'}]), /Entry 1/);
});
