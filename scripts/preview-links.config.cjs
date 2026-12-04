// Site config for scripts/preview-links.cjs: the real config with only the
// content plugins, so loading it resolves every page URL without running
// build-only plugins such as social card rendering or image optimization.
const config = require('../docusaurus.config.js');

const isContentPlugin = (plugin) => Array.isArray(plugin) && String(plugin[0]).startsWith('@docusaurus/plugin-content-');

module.exports = {
  ...config,
  plugins: config.plugins.filter(isContentPlugin),
  themes: [],
  presets: config.presets.map(([name, {docs, blog, pages}]) => [name, {docs, blog, pages}]),
};
