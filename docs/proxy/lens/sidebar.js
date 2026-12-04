const imported = require('./imported/sidebar.json');

module.exports = {
  type: 'category',
  label: 'LiteLLM Lens (Beta)',
  link: {type: 'doc', id: 'proxy/lens/index'},
  items: [
    {type: 'html', value: 'Use Lens', className: 'sidebar-group-label', defaultStyle: true},
    'proxy/lens/company-usage',
    'proxy/lens/traces',
    'proxy/lens/signal-to-guardrail',
    {
      type: 'category',
      label: 'Agent development',
      link: {type: 'doc', id: 'proxy/lens/agent-development'},
      items: [
        {type: 'doc', id: 'proxy/lens/reports', label: 'Generate Reports'},
        {
          type: 'category',
          label: 'Monitor agents',
          items: [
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
          ],
        },
        {
          type: 'category',
          label: 'Evaluate & optimize',
          items: [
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
      ],
    },
    {type: 'html', value: 'Connect your data', className: 'sidebar-group-label', defaultStyle: true},
    {
      type: 'category',
      label: 'Set up Lens',
      link: {type: 'doc', id: 'proxy/lens/deployment'},
      items: [
        {type: 'doc', id: 'proxy/lens/deployment/litellm', label: 'Connect your gateway'},
        'proxy/lens/deployment/local',
        'proxy/lens/deployment/kubernetes',
        'proxy/lens/deployment/server',
        'proxy/lens/deployment/storage',
        'proxy/lens/deployment/managed-clickhouse',
        'proxy/lens/deployment/configuration',
        'proxy/lens/deployment/releases',
        'proxy/lens/deployment/upgrades',
        'proxy/lens/deployment/development',
      ],
    },
    {type: 'doc', id: 'proxy/lens/first-trace', label: 'Send your first trace'},
    {
      type: 'category',
      label: 'Connect agents',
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
    {type: 'html', value: 'Reference', className: 'sidebar-group-label', defaultStyle: true},
    {
      type: 'category',
      label: 'Admin & API',
      items: [
        {type: 'doc', id: 'proxy/lens/rbac', label: 'Access control and workspace filters'},
        'proxy/lens/api',
        {type: 'doc', id: 'proxy/lens/mcp', label: 'MCP server'},
        {type: 'doc', id: 'proxy/lens/scalability', label: 'Historical scalability measurements'},
      ],
    },
  ],
};
