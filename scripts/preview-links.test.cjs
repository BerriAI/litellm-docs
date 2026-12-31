const test = require('node:test');
const assert = require('node:assert/strict');
const {MARKER, collectRoutes, changedPages, commentBody} = require('./preview-links.cjs');

const allContent = {
  'docusaurus-plugin-content-docs': {
    default: {loadedVersions: [{docs: [
      {source: '@site/docs/proxy/keys.md', permalink: '/docs/proxy/virtual_keys'},
      {source: '@site/docs/index.md', permalink: '/docs/'},
    ]}]},
    'release-notes': {loadedVersions: [{docs: [{source: '@site/release_notes/v1.1.0/index.md', permalink: '/release_notes/v1.1.0/v1-1-0'}]}]},
  },
  'docusaurus-plugin-content-blog': {
    blog: {blogPosts: [{metadata: {source: '@site/blog/launch_post/index.md', permalink: '/blog/launch-post'}}]},
  },
  'docusaurus-plugin-content-pages': {default: [{source: '@site/src/pages/enterprise.tsx', permalink: '/enterprise'}]},
};

test('routes come from Docusaurus source and permalink, so custom slugs resolve', () => {
  assert.deepEqual(collectRoutes(allContent), {
    'docs/proxy/keys.md': '/docs/proxy/virtual_keys',
    'docs/index.md': '/docs/',
    'release_notes/v1.1.0/index.md': '/release_notes/v1.1.0/v1-1-0',
    'blog/launch_post/index.md': '/blog/launch-post',
    'src/pages/enterprise.tsx': '/enterprise',
  });
});

test('only changed files that render a page are linked, and removed files are skipped', () => {
  const files = [
    {filename: 'docs/proxy/keys.md', status: 'modified'},
    {filename: 'blog/launch_post/index.md', status: 'added'},
    {filename: 'docs/index.md', status: 'removed'},
    {filename: 'docs/_partial.md', status: 'modified'},
    {filename: 'sidebars.js', status: 'modified'},
  ];
  assert.deepEqual(changedPages(files, collectRoutes(allContent)), [
    {file: 'blog/launch_post/index.md', permalink: '/blog/launch-post'},
    {file: 'docs/proxy/keys.md', permalink: '/docs/proxy/virtual_keys'},
  ]);
});

test('comment links each page on the preview and starts with the marker', () => {
  const body = commentBody({
    pages: [{file: 'docs/proxy/keys.md', permalink: '/docs/proxy/virtual_keys'}],
    previewUrl: 'https://litellm-abc-berriai.vercel.app/',
    sha: '0123456789abcdef',
  });
  assert.ok(body.startsWith(MARKER));
  assert.match(body, /at 0123456/);
  assert.ok(body.includes('- [/docs/proxy/virtual_keys](https://litellm-abc-berriai.vercel.app/docs/proxy/virtual_keys) from `docs/proxy/keys.md`'));
});

test('comment says so when no rendered page changed', () => {
  assert.match(commentBody({pages: [], previewUrl: 'https://x.vercel.app', sha: 'abcdef1234'}), /No rendered pages changed/);
});
