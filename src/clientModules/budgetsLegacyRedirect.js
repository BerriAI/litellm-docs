import legacy from '@site/docs/proxy/budgets-legacy-links.json';

const own = (map, key) => (key && Object.prototype.hasOwnProperty.call(map, key) ? map[key] : undefined);

// users.md and the old identity pages redirect here with their section hash intact. Send each section to its new page.
export function onRouteDidUpdate({location}) {
  const anchors = own(legacy, location.pathname.replace(/\/$/, ''));
  const target = anchors && own(anchors, location.hash.slice(1));
  if (target) window.location.replace(target);
}
