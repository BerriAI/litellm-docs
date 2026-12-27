import {track} from '../components/Conversion/shared.js';

const REPO_SECTIONS = new Set(['releases', 'issues', 'pulls', 'discussions']);

export function parseGithubLink(rawHref, baseOrigin = 'https://docs.litellm.ai') {
  if (!rawHref || typeof rawHref !== 'string') return null;
  let url;
  try {
    url = new URL(rawHref, baseOrigin);
  } catch {
    return null;
  }
  if (url.hostname.toLowerCase() !== 'github.com') return null;
  const parts = url.pathname.replace(/\/+$/, '').split('/').filter(Boolean);
  if (parts.length < 2) return null;
  if (parts[0].toLowerCase() !== 'berriai' || parts[1].toLowerCase() !== 'litellm') {
    return null;
  }
  const section = parts[2]?.toLowerCase();
  const repoSection = !section ? 'repo' : REPO_SECTIONS.has(section) ? section : 'other';
  const cleanHref = `${url.origin}/${parts.join('/')}`.slice(0, 200);
  return {href: cleanHref, repo_section: repoSection};
}

export function classifyPlacement(anchor) {
  if (!anchor || typeof anchor.closest !== 'function') return 'inline';
  const explicit = anchor.getAttribute?.('data-github-placement');
  if (explicit) return explicit;
  if (anchor.closest('nav, .navbar, [class*="navbar"]')) return 'navbar';
  if (anchor.closest('footer, .footer, [class*="footer"]')) return 'footer';
  if (anchor.closest('.button, [class*="cta"], [class*="Conversion"], [class*="hero"]')) {
    return 'cta';
  }
  return 'inline';
}

function onClick(event) {
  const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null;
  if (!anchor) return;
  const parsed = parseGithubLink(anchor.getAttribute('href'), window.location.origin);
  if (!parsed) return;
  track('docs_github_clicked', {
    href: parsed.href,
    repo_section: parsed.repo_section,
    placement: classifyPlacement(anchor),
  });
}

if (typeof window !== 'undefined') {
  document.addEventListener('click', onClick, {capture: true});
}
