const assert = require('node:assert/strict');
const fs = require('node:fs');
const listings = require('../src/data/providerPlugins.json');

const prefixes = new Set();
assert.ok(Array.isArray(listings), 'Expected a provider plugin array');
for (const plugin of listings) {
  const {prefix, distribution, version, logo} = plugin;
  for (const field of ['name', 'maintainer', 'setup', 'litellm']) {
    assert.ok(typeof plugin[field] === 'string' && plugin[field].trim(), `Missing ${field} for ${prefix}`);
  }
  for (const field of ['models', 'features']) {
    const values = plugin[field];
    assert.ok(Array.isArray(values) && values.length && values.every(value => typeof value === 'string' && value.trim()),
      `Expected a nonempty ${field} list for ${prefix}`);
  }
  assert.match(prefix, /^[a-z][a-z0-9_-]*$/);
  assert.ok(!prefixes.has(prefix), `Duplicate provider prefix: ${prefix}`);
  prefixes.add(prefix);
  assert.match(distribution, /^[A-Za-z0-9](?:[A-Za-z0-9._-]*[A-Za-z0-9])?$/);
  assert.match(version, /^[0-9]+(?:\.[0-9]+)*(?:(?:a|b|rc|\.post|\.dev)[0-9]+)?$/);
  assert.equal(new URL(plugin.source).protocol, 'https:');
  assert.equal(logo, `/img/provider-plugins/${prefix}.png`);
  assert.ok(fs.existsSync(`${__dirname}/../static${logo}`), `Missing logo for ${prefix}`);
}
