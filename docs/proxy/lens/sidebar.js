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
        'proxy/lens/deployment/local',
        'proxy/lens/deployment/litellm',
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
    {type: 'doc', id: 'proxy/lens/cli', label: 'Evaluate with the CLI'},
    {type: 'doc', id: 'proxy/lens/rbac', label: 'Access control and workspace filters'},
    {
      type: 'category',
      label: 'Integrations',
      items: ['proxy/lens/framework-examples', 'proxy/lens/integrations/litellm-python-sdk', ...imported.integrations, 'proxy/lens/integrations/openclaw', 'proxy/lens/integrations/hermes'],
    },
    {
      type: 'category',
      label: 'Coding agent sessions',
      link: {type: 'doc', id: 'proxy/lens/coding-agents'},
      items: imported['coding-agents'],
    },
    'proxy/lens/traces',
    {type: 'doc', id: 'proxy/lens/reports', label: 'Reports'},
    {
      type: 'category',
      label: 'Monitor agents',
      items: ['proxy/lens/findings', 'proxy/lens/investigations', 'proxy/lens/alerts', 'proxy/lens/profiles'],
    },
    'proxy/lens/datasets',
    'proxy/lens/evals',
    'proxy/lens/slack',
    {
      type: 'category',
      label: 'Model optimizations',
      link: {type: 'doc', id: 'proxy/lens/model-optimizations'},
      items: ['proxy/lens/model-optimizations-demo'],
    },
    'proxy/lens/api',
    {type: 'doc', id: 'proxy/lens/mcp', label: 'MCP server'},
    {type: 'doc', id: 'proxy/lens/scalability', label: 'Scalability design'},
  ],
};
