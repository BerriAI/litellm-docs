// Routes that have a Simplified Chinese translation under docs_zh/ (/zh/docs/...).
// Keep each entry normalized without a trailing slash (except '/docs' for the docs root).
const ZH_DOCS_EN_PATHS = new Set([
  '/docs',
  '/docs/compare/litellm-vs-new-api',
  '/docs/proxy/docker_quick_start',
  '/docs/simple_proxy',
  '/docs/providers',
  '/docs/proxy/ui',
  '/docs/proxy/lens',
  '/docs/enterprise',
  '/docs/proxy/deploy',
  '/docs/proxy/quick_start',
  '/docs/proxy/virtual_keys',
  '/docs/routing',
  '/docs/mcp',
]);

function normalizePath(pathname) {
  if (!pathname) return '';
  if (pathname === '/') return '/';
  return pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
}

/**
 * Returns { isZh, enPath, zhPath } if the given permalink has a paired
 * English <-> Simplified Chinese page, or null otherwise.
 */
export function getLanguagePair(permalink) {
  const normalized = normalizePath(permalink);
  if (normalized.startsWith('/zh/docs')) {
    const enNormalized = normalized.slice('/zh'.length) || '/docs';
    if (!ZH_DOCS_EN_PATHS.has(enNormalized)) return null;
    return {
      isZh: true,
      enPath: enNormalized === '/docs' ? '/docs/' : enNormalized,
      zhPath: normalized === '/zh/docs' ? '/zh/docs/' : normalized,
    };
  }
  if (ZH_DOCS_EN_PATHS.has(normalized)) {
    return {
      isZh: false,
      enPath: normalized === '/docs' ? '/docs/' : normalized,
      zhPath: normalized === '/docs' ? '/zh/docs/' : `/zh${normalized}`,
    };
  }
  return null;
}

export {ZH_DOCS_EN_PATHS};
