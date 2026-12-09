const imported = require('./imported/sidebar.json');

module.exports = {
  type: 'category',
  label: 'LiteLLM Lens (Beta)',
  link: {type: 'doc', id: 'proxy/lens/index'},
  items: [
    {
      type: 'category',
      label: 'Set up Lens',
      link: {type: 'doc', id: 'proxy/lens/deployment'},
      items: [
        {type: 'doc', id: 'proxy/lens/deployment/litellm', label: 'Connect your gateway'},
        {type: 'doc', id: 'proxy/lens/deployment/local', label: 'Try locally with Docker'},
        'proxy/lens/deployment/server',
        'proxy/lens/deployment/kubernetes',
        {
          type: 'category',
          label: 'Storage and secrets',
          link: {type: 'doc', id: 'proxy/lens/deployment/storage'},
          items: ['proxy/lens/deployment/managed-clickhouse'],
        },
      ],
    },
    {
      type: 'category',
      label: 'Send your first trace',
      link: {type: 'doc', id: 'proxy/lens/first-trace'},
      items: [
        {
          type: 'category',
          label: 'Coding agents',
          link: {type: 'doc', id: 'proxy/lens/coding-agents'},
          items: imported['coding-agents'],
        },
        {
          type: 'category',
          label: 'Frameworks & SDKs',
          items: [
            'proxy/lens/framework-examples',
            'proxy/lens/integrations/litellm-python-sdk',
            ...imported.integrations,
            'proxy/lens/integrations/openclaw',
            'proxy/lens/integrations/hermes',
          ],
        },
      ],
    },
    {
      type: 'category',
      label: 'AI usage & efficiency',
      collapsed: false,
      items: [
        {type: 'doc', id: 'proxy/lens/company-usage', label: 'Overview'},
        'proxy/lens/work',
        'proxy/lens/insights',
        'proxy/lens/potential-skills',
        'proxy/lens/traces',
        {
          type: 'category',
          label: 'Signals',
          link: {type: 'doc', id: 'proxy/lens/signals'},
          items: ['proxy/lens/signal-to-guardrail'],
        },
      ],
    },
    {
      type: 'category',
      label: 'Agent development',
      link: {type: 'doc', id: 'proxy/lens/agent-development'},
      items: [
        {type: 'doc', id: 'proxy/lens/reports', label: 'Generate Reports'},
        {type: 'ref', id: 'proxy/lens/traces', label: 'Traces'},
        'proxy/lens/prompt-management',
        {type: 'html', value: 'Monitor agents', className: 'sidebar-group-label', defaultStyle: true},
        'proxy/lens/findings',
        'proxy/lens/investigations',
        'proxy/lens/alerts',
        {
          type: 'category',
          label: 'Profiles',
          link: {type: 'doc', id: 'proxy/lens/profiles'},
          items: ['proxy/lens/token-flow'],
        },
        'proxy/lens/slack',
        {type: 'html', value: 'Evaluate &amp; optimize', className: 'sidebar-group-label', defaultStyle: true},
        'proxy/lens/datasets',
        'proxy/lens/evals',
        {type: 'doc', id: 'proxy/lens/cli', label: 'Evaluate with the CLI'},
        {
          type: 'category',
          label: 'Model optimizations',
          link: {type: 'doc', id: 'proxy/lens/model-optimizations'},
          items: ['proxy/lens/model-optimizations-demo'],
        },
      ],
    },
    {
      type: 'category',
      label: 'Administration',
      items: [
        {type: 'link', label: 'Workspace settings', href: '/docs/proxy/lens#change-workspaces'},
        'proxy/lens/rbac',
        'proxy/lens/deployment/configuration',
        'proxy/lens/deployment/upgrades',
        'proxy/lens/deployment/releases',
      ],
    },
    {
      type: 'category',
      label: 'Reference',
      items: [
        'proxy/lens/api',
        {type: 'doc', id: 'proxy/lens/mcp', label: 'MCP server'},
        'proxy/lens/scalability',
        'proxy/lens/deployment/development',
      ],
    },
  ],
};
