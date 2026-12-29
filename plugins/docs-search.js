const fs = require('node:fs/promises');
const path = require('node:path');
const cheerio = require('cheerio');
const {createIndex, loadIndex} = require('../search/engine');
const {serializeRuntimeIndex} = require('../search/runtime-index');
const {contentType, contentPage, categoryFor, versionsIn, isContentUrl} = require('../search/content');
const {extractStructure} = require('../search/page-structure');
const {extractOpenAPI} = require('../search/openapi');

function extractSections(html, url, metadata = {}) {
  url = new URL(url, 'https://docs.litellm.ai').pathname;
  const $ = cheerio.load(html);
  if (($('meta[name="robots"]').attr('content') || '').includes('noindex') || $('meta[http-equiv="refresh"]').length) return [];
  const type = metadata.type || contentType(url);
  const article = type === 'blog' ? $('article .markdown').first()
    : metadata.generatedIndex ? $('[class*="generatedIndexPage"] > header').first() : $('.theme-doc-markdown').first();
  if (!article.length) return [];
  article.find('script, style, button, .hash-link, [aria-hidden="true"]').remove();
  // Prism renders code lines with <br>, which text() otherwise joins together.
  article.find('br').replaceWith('\n');
  const title = metadata.title || article.find('h1').first().text().trim() || $('title').text().replace(/\s*\|.*$/, '').trim();
  const description = metadata.description || $('meta[name="description"]').attr('content') || '';
  const keywords = [...new Set([metadata.keywords, $('meta[name="keywords"]').attr('content')]
    .flatMap(value => (value || '').split(',').map(keyword => keyword.trim())).filter(Boolean))].join(', ');
  const breadcrumbs = $('.breadcrumbs__item').map((_, item) => $(item).text().trim()).get().filter(Boolean);
  const breadcrumb = breadcrumbs.join(' / ');
  const category = metadata.category || (type === 'docs' ? categoryFor(url, breadcrumbs) : undefined);
  const sections = [];
  let heading = '', anchor = '', parts = [], links = new Map();
  function flush() {
    const text = parts.join('\n\n').trim();
    if (text) {
      // Bound retrieval passages without losing the rest of a long section.
      for (let offset = 0; offset < text.length; offset += 2600) {
        const chunk = text.slice(offset, offset + 3000);
        sections.push({id: `${url}#${anchor}:${sections.length}`, title, heading, description, keywords, breadcrumb,
          type, date: metadata.date || '', version: metadata.version || '', category,
          ...(metadata.sdk ? {sdk: true} : {}),
          url: anchor ? `${url}#${encodeURIComponent(anchor)}` : url,
          text: chunk, snippet: chunk.replace(/\s+/g, ' ').slice(0, 240),
          ...(links.size ? {links: [...links.values()]} : {})});
        if (offset + 3000 >= text.length) break;
      }
    }
    parts = []; links = new Map();
  }
  article.find('h1,h2,h3,h4,h5,h6,p,pre,table,li,[data-since-version]').each((_, element) => {
    const node = $(element);
    const badge = node.is('[data-since-version]');
    if (node.parents(badge ? 'p,pre,table,li,h1,h2,h3,h4,h5,h6' : 'pre,table,li').length) return;
    if (/^h[1-6]$/.test(element.tagName)) {
      flush();
      heading = element.tagName === 'h1' ? '' : node.text().trim();
      anchor = element.tagName === 'h1' ? '' : node.attr('id') || '';
    } else if (badge) {
      parts.push(node.attr('title'));
    } else {
      const text = element.tagName === 'table'
        ? node.find('tr').map((_, row) => $(row).find('th,td').map((_, cell) => $(cell).text().trim()).get().join(' | ')).get().join('\n')
        : node.text().trim();
      if (text) parts.push(text);
    }
    // Navigation questions need the destination, not just the anchor's visible text.
    node.find('a[href]').each((_, element) => {
      try {
        const target = new URL($(element).attr('href'), `https://docs.litellm.ai${url}`);
        const destination = target.pathname + target.hash, title = $(element).text().trim();
        if (target.origin === 'https://docs.litellm.ai' && !target.username && !target.password && isContentUrl(destination) && title) {
          links.set(destination, {url: destination, title});
        }
      } catch { /* Ignore malformed links rather than exposing unvalidated destinations. */ }
    });
  });
  if (metadata.generatedIndex && !parts.length) parts.push(title);
  flush();
  return sections;
}

function sdkDocIds(sidebars) {
  const ids = new Set();
  function visit(item) {
    if (item.type === 'doc') ids.add(item.id);
    if (item.type === 'category') {
      if (item.link?.type === 'doc') ids.add(item.link.id);
      item.items.forEach(visit);
    }
  }
  for (const item of sidebars?.tutorialSidebar || []) {
    if (item.type !== 'category') continue;
    const {link} = item;
    if ((link?.type === 'doc' && link.id === 'python_sdk') ||
        (link?.type === 'generated-index' && link.slug === '/guides/core_request_response_patterns')) visit(item);
  }
  return ids;
}

function* generatedIndexes(items, sidebar) {
  for (const item of items) {
    if (item.type !== 'category') continue;
    if (item.link?.type === 'generated-index') {
      yield {...item.link, title: item.link.title ?? item.label, sidebar};
    }
    yield* generatedIndexes(item.items, sidebar);
  }
}

function collectPages(allContent) {
  const pages = new Map();
  const add = (metadata, sdk = false, generatedIndex = false) => {
    const route = metadata.permalink;
    if (!isContentUrl(route) || metadata.draft || metadata.unlisted || metadata.frontMatter?.draft || metadata.frontMatter?.unlisted) return;
    const type = contentType(route);
    const version = type === 'release' ? versionsIn(metadata.title || '')[0] : '';
    // Only article metadata enters this list; collection routes never do.
    if (type === 'release' && (!version || generatedIndex)) return;
    const published = metadata.date || metadata.frontMatter?.date;
    pages.set(route, {type, title: metadata.title, description: metadata.description,
      ...(type === 'docs' && sdk ? {sdk: true} : {}),
      ...(generatedIndex ? {generatedIndex: true} : {}),
      date: published && Number.isFinite(Date.parse(published)) ? new Date(published).toISOString().slice(0, 10) : '',
      version: version || '', category: metadata.sidebar === 'integrationsSidebar' ? 'Integrations' : undefined,
      keywords: [metadata.frontMatter?.keywords, metadata.keywords, metadata.tags?.map(tag => tag.label)].flat(2).filter(Boolean).join(', ')});
  };
  for (const instance of Object.values(allContent['docusaurus-plugin-content-docs'] || {})) {
    for (const version of instance.loadedVersions || []) {
      const sdkIds = sdkDocIds(version.sidebars);
      for (const doc of version.docs || []) add(doc, sdkIds.has(doc.id) || doc.id?.startsWith('completion/'));
      for (const [sidebar, items] of Object.entries(version.sidebars || {})) {
        for (const category of generatedIndexes(items, sidebar)) add(category, false, true);
      }
    }
  }
  for (const instance of Object.values(allContent['docusaurus-plugin-content-blog'] || {})) {
    for (const post of instance.blogPosts || []) add(post.metadata);
  }
  return pages;
}

async function buildSearchIndex({outDir, outputDir = outDir, pages, routesBuildMetadata = {}, baseUrl = '/'}) {
  const documents = [];
  const structure = {};
  for (const [route, metadata] of [...pages].sort(([a], [b]) => a.localeCompare(b))) {
    if (routesBuildMetadata[route]?.noIndex) continue;
    const relative = decodeURIComponent(route.slice(baseUrl.length)).replace(/\/$/, '');
    const candidates = [path.join(outDir, relative, 'index.html'), path.join(outDir, `${relative}.html`)];
    let html;
    for (const file of candidates) {
      try { html = await fs.readFile(file, 'utf8'); break; }
      catch (error) { if (error.code !== 'ENOENT') throw error; }
    }
    if (!html) throw new Error(`Search could not read built route: ${route}`);
    const sections = extractSections(html, route, metadata);
    documents.push(...sections);
    if (sections.length) structure[contentPage(sections[0].url)] = extractStructure(html, route);
  }
  const api = extractOpenAPI(JSON.parse(await fs.readFile(path.join(outDir, 'openapi.json'), 'utf8')));
  documents.push(...api.documents);
  Object.assign(structure, api.structure);
  if (!documents.length) throw new Error('Docs search index is empty');
  const json = JSON.stringify(createIndex(documents));
  await fs.writeFile(path.join(outputDir, 'search-index.json'), json);
  // Preserve the portable loader's term iteration order, including score ties.
  await fs.writeFile(path.join(outputDir, 'search-runtime.bin'), serializeRuntimeIndex(loadIndex(json)));
  await fs.writeFile(path.join(outputDir, 'search-documents.json'), JSON.stringify(documents));
  await fs.writeFile(path.join(outputDir, 'search-structure.json'), JSON.stringify({pages: structure}));
  console.log(`[docs-search] Indexed ${documents.length} passages from ${new Set(documents.map(d => contentPage(d.url))).size} public pages.`);
  return documents;
}

module.exports = function docsSearch() {
  let pages = new Map();
  return {
    name: 'litellm-docs-search',
    allContentLoaded({allContent}) { pages = collectPages(allContent); },
    async postBuild(options) {
      await buildSearchIndex({...options, pages});
    },
  };
};
module.exports.extractSections = extractSections;
module.exports.collectPages = collectPages;
module.exports.buildSearchIndex = buildSearchIndex;
