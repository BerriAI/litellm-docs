import legacy from '@site/docs/proxy/deploy/legacy-links.json';

const moyai = '/docs/self_hosted_coding_agents/moyai';
const movedHelmSections = new Set([
  'deploy-moyai-on-eks',
  'eks-with-lambda-workspaces',
  'prepare-the-lambda-workspace',
  'install-with-lambda-values',
  'verify-lambda-workspace-recovery',
  'eks-with-kubernetes-computers',
  'eks-prerequisites',
  'install-the-signed-chart',
  'execution-and-recovery-evidence',
]);
const movedArchitectureSections = new Set(['eks-architecture', 'choose-the-supporting-services']);

// Keep bookmarked sections working after deployment guides move to separate pages.
export function onRouteDidUpdate({location}) {
  const path = location.pathname.replace(/\/$/, '');
  const section = location.hash.slice(1);
  if ((path === `${moyai}/aws` || path === `${moyai}/helm`) && movedArchitectureSections.has(section)) {
    window.location.replace(`${moyai}/architecture${location.search}${location.hash}`);
  } else if (path === `${moyai}/aws` && movedHelmSections.has(section)) {
    window.location.replace(`${moyai}/helm${location.search}${location.hash}`);
  } else if (path === '/docs/proxy/deploy' && Object.prototype.hasOwnProperty.call(legacy, section)) {
    window.location.replace(legacy[section]);
  }
}
