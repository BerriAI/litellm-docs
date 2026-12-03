// Lists the pages a PR changed as links on its Vercel preview. Docusaurus
// resolves each source file to its URL, so custom slugs, ids, index files and
// dated blog paths match the live site. Used by .github/workflows/preview-links.yml.
//
//   node scripts/preview-links.cjs > routes.json
const path = require('path');

const MARKER = '<!-- preview-links -->';
const MAX_LINKS = 200;

// allContent has the shape Docusaurus passes to allContentLoaded:
// {pluginName: {pluginId: content}}.
function collectRoutes(allContent) {
  const routes = {};
  const add = (source, permalink) => {
    if (source && permalink) routes[source.replace(/^@site\//, '')] = permalink;
  };
  for (const instance of Object.values(allContent['docusaurus-plugin-content-docs'] || {})) {
    for (const version of instance.loadedVersions || []) {
      for (const doc of version.docs || []) add(doc.source, doc.permalink);
    }
  }
  for (const instance of Object.values(allContent['docusaurus-plugin-content-blog'] || {})) {
    for (const post of instance.blogPosts || []) add(post.metadata.source, post.metadata.permalink);
  }
  for (const instance of Object.values(allContent['docusaurus-plugin-content-pages'] || {})) {
    for (const page of instance || []) add(page.source, page.permalink);
  }
  return routes;
}

// files: [{filename, status}] from the GitHub "list pull request files" API.
function changedPages(files, routes) {
  const pages = [];
  for (const {filename, status} of files) {
    if (status === 'removed' || !routes[filename]) continue;
    pages.push({file: filename, permalink: routes[filename]});
  }
  return pages.sort((a, b) => a.permalink.localeCompare(b.permalink));
}

function commentBody({pages, previewUrl, sha}) {
  const base = previewUrl.replace(/\/$/, '');
  const head = `${MARKER}\n**Changed pages on the [preview](${base})** at ${sha.slice(0, 7)}\n\n`;
  if (!pages.length) return `${head}No rendered pages changed in this PR.\n`;
  const lines = pages.slice(0, MAX_LINKS).map((p) => `- [${p.permalink}](${base}${p.permalink}) from \`${p.file}\``);
  if (pages.length > MAX_LINKS) lines.push(`- and ${pages.length - MAX_LINKS} more`);
  return `${head}${lines.join('\n')}\n`;
}

async function loadRoutes(siteDir) {
  // Production mode leaves out draft pages, matching the Vercel build.
  process.env.NODE_ENV ??= 'production';
  const {loadSite} = require('@docusaurus/core/lib/server/site');
  const site = await loadSite({siteDir, config: path.join(__dirname, 'preview-links.config.cjs')});
  const allContent = {};
  for (const plugin of site.props.plugins) {
    (allContent[plugin.name] ??= {})[plugin.options.id] = plugin.content;
  }
  return collectRoutes(allContent);
}

module.exports = {MARKER, collectRoutes, changedPages, commentBody, loadRoutes};

if (require.main === module) {
  loadRoutes(path.join(__dirname, '..')).then(
    (routes) => process.stdout.write(JSON.stringify(routes)),
    (error) => {
      console.error(error);
      process.exit(1);
    },
  );
}
