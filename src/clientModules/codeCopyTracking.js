// Records copies from standard Markdown code blocks, which have no tracking of
// their own, as docs_code_copied. Components with their own copy buttons
// (Command, AgentPrompt, QuickStartBox) already fire events and are not
// matched here, because they don't render the theme's codeBlockContainer.
import {track} from '../components/Conversion/shared';

const INSTALL = /\b(pip3? install|uv (pip install|add|tool install)|docker (run|pull|compose)|brew install|helm install)\b|quickstart\.sh/;
const SDK_LANGS = new Set(['python', 'py', 'ts', 'tsx', 'typescript', 'js', 'jsx', 'javascript']);

function classify(language, code) {
  if (INSTALL.test(code)) return 'install';
  if (SDK_LANGS.has(language)) return 'sdk_sample';
  return 'other';
}

function onClick(event) {
  const button = event.target instanceof Element ? event.target.closest('button') : null;
  if (!button) return;
  const label = `${button.getAttribute('aria-label') || ''} ${button.title || ''}`;
  if (!/copy/i.test(label)) return;
  const block = button.closest('[class*="codeBlockContainer"]');
  if (!block) return;
  const language = [...block.classList].find((c) => c.startsWith('language-'))?.slice(9) || 'text';
  const el = block.querySelector('pre code');
  const code = el?.innerText || el?.textContent || '';
  const firstLine = code.trim().split('\n')[0] || '';
  track('docs_code_copied', {
    type: classify(language, code),
    language,
    first_line: firstLine,
  });
}

if (typeof window !== 'undefined') {
  document.addEventListener('click', onClick, {capture: true});
}
