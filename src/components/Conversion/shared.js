import {useCallback, useEffect, useRef, useState} from 'react';

// Events that can serve as Google Ads conversions. These also go to GA4,
// which Google Ads imports key events from; every other event stays in
// PostHog only, so search queries and UI clicks never reach Google.
const GA4_EVENTS = new Set([
  'docs_agent_prompt_copied',
  'docs_install_copied',
  'docs_code_copied',
  'docs_one_click_deploy',
  'docs_sales_cta_clicked',
  'enterprise_request_accepted',
]);

const GA4_DESTINATIONS = ['G-K7K215ZVNC', 'G-G3LG9H6J6B'];

// Direct Google Ads conversion labels (AW-18664912132).
const GOOGLE_ADS_CONVERSIONS = {
  docs_install_copied: 'AW-18664912132/F5xpCOGfgdgdEITqj8RF',
  docs_github_clicked: 'AW-18664912132/DWsRCMaZgdgdEITqj8RF',
};

// GA4 drops parameter values over 100 characters.
function ga4Params(props) {
  const out = {};
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null) continue;
    out[key] = typeof value === 'string' ? value.slice(0, 100) : value;
  }
  return out;
}

// PostHog and gtag are loaded in production only (posthog-docusaurus and the
// classic preset's gtag); this is a no-op in dev and when a blocker removes
// them. GA4 events are scoped to GA4_DESTINATIONS so they do not route to AW-.
export function track(event, props = {}) {
  if (typeof window === 'undefined') return;
  const payload = {path: window.location.pathname, ...props};
  try {
    window.posthog?.capture?.(event, payload);
  } catch {
    // analytics must never break the page
  }
  const adsSendTo = GOOGLE_ADS_CONVERSIONS[event];
  if (adsSendTo) {
    try {
      window.gtag?.('event', 'conversion', {send_to: adsSendTo});
    } catch {
      // analytics must never break the page
    }
  }
  if (!GA4_EVENTS.has(event)) return;
  try {
    window.gtag?.('event', event, {
      ...ga4Params(payload),
      send_to: GA4_DESTINATIONS,
    });
  } catch {
    // analytics must never break the page
  }
}

export function useCopy(timeout = 1800) {
  const [copied, setCopied] = useState(false);
  const timer = useRef();
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = useCallback(
    async (text) => {
      let ok = false;
      try {
        await navigator.clipboard.writeText(text);
        ok = true;
      } catch {
        const el = document.createElement('textarea');
        el.value = text;
        el.setAttribute('readonly', '');
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.select();
        try {
          ok = Boolean(document.execCommand('copy'));
        } catch {
          ok = false;
        }
        el.remove();
      }
      if (!ok) return false;
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), timeout);
      return true;
    },
    [timeout],
  );
  return [copied, copy];
}

export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const on = (e) => setReduced(e.matches);
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);
  return reduced;
}
