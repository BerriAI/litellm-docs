// Click-to-zoom for screenshots in docs pages and blog posts. PostHog shows
// readers clicking quickstart and Admin UI screenshots (dead clicks),
// expecting them to open larger. Only large images that are not already
// links are zoomable.
//
// On phones and touch screens the zoom view fills the viewport and shows the
// whole image at the screen width; a tap enlarges it for panning, and
// readers can also pinch it.
// It closes on the close button, the backdrop or Escape; a tap on the image
// itself does not close it, so panning does not dismiss it by accident.

import ExecutionEnvironment from '@docusaurus/ExecutionEnvironment';
import './imageZoom.css';

const MIN_WIDTH = 240;
const SCOPE = '.theme-doc-markdown, #__blog-post-container';

function zoomable(img) {
  return (
    img instanceof HTMLImageElement &&
    img.closest(SCOPE) &&
    !img.closest('a, button, [role="button"], dialog') &&
    img.getBoundingClientRect().width >= MIN_WIDTH
  );
}

function isTouchLayout() {
  return window.matchMedia('(pointer: coarse), (max-width: 600px)').matches;
}

function open(img) {
  const touch = isTouchLayout();
  const dialog = document.createElement('dialog');
  dialog.className = touch ? 'lz-zoom lz-zoom--touch' : 'lz-zoom';
  dialog.setAttribute('aria-label', img.alt || 'Enlarged image');

  const closeButton = document.createElement('button');
  closeButton.type = 'button';
  closeButton.className = 'lz-zoom__close';
  closeButton.setAttribute('aria-label', 'Close enlarged image');
  closeButton.textContent = '×';

  const big = document.createElement('img');
  big.src = img.currentSrc || img.src;
  big.alt = img.alt || '';
  if (touch) {
    // Opens fitted to the screen width so the whole image is visible. A tap
    // on the image toggles a larger view (up to 2x the screen width) that
    // can be panned, centred on the tapped point; pinch-zoom also works.
    big.addEventListener('click', (e) => {
      const natural = big.naturalWidth || img.naturalWidth;
      if (dialog.classList.contains('lz-zoom--enlarged')) {
        dialog.classList.remove('lz-zoom--enlarged');
        big.style.width = '';
        return;
      }
      if (!natural || natural <= big.clientWidth) return;
      const rect = big.getBoundingClientRect();
      const fx = (e.clientX - rect.left) / rect.width;
      const fy = (e.clientY - rect.top) / rect.height;
      dialog.classList.add('lz-zoom--enlarged');
      big.style.width = `min(${natural}px, 200vw)`;
      const next = big.getBoundingClientRect();
      dialog.scrollLeft = next.width * fx - dialog.clientWidth / 2;
      dialog.scrollTop += next.top + next.height * fy - e.clientY;
    });
  }

  dialog.append(closeButton, big);
  closeButton.addEventListener('click', () => dialog.close());
  // A click whose target is the dialog itself lands on the backdrop or the
  // empty area around the image; clicks on the image are ignored.
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => dialog.remove());
  document.body.appendChild(dialog);
  dialog.showModal();
  closeButton.focus({preventScroll: true});

  try {
    window.posthog?.capture?.('docs_image_zoomed', {
      path: window.location.pathname,
      alt: img.alt || '',
      section: img.closest('#__blog-post-container') ? 'blog' : 'docs',
    });
  } catch {
    // analytics must never break the page
  }
}

if (ExecutionEnvironment.canUseDOM) {
  document.addEventListener('mouseover', (e) => {
    const t = e.target;
    if (t instanceof HTMLImageElement && !t.classList.contains('lz-zoomable') && zoomable(t)) {
      t.classList.add('lz-zoomable');
    }
  });
  document.addEventListener('click', (e) => {
    const t = e.target;
    if (zoomable(t)) {
      e.preventDefault();
      open(t);
    }
  });
}
