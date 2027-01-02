/** @type {import('@docusaurus/plugin-content-docs').SidebarsConfig} */
const sidebars = {
  zhSidebar: [
    {
      type: 'category',
      label: '快速开始',
      collapsed: false,
      items: [
        'index',
        'proxy/docker_quick_start',
        'gateway_overview',
        'proxy/quick_start',
      ],
    },
    {
      type: 'category',
      label: '核心功能',
      collapsed: false,
      items: [
        'providers/index',
        'proxy/ui',
        'proxy/virtual_keys',
        'routing',
        'mcp',
        'proxy/lens/index',
      ],
    },
    {
      type: 'category',
      label: '生产部署与企业版',
      collapsed: false,
      items: [
        'proxy/deploy',
        'enterprise',
      ],
    },
    {
      type: 'category',
      label: '架构对比',
      collapsed: false,
      items: [
        'compare/litellm-vs-new-api',
      ],
    },
    {
      type: 'category',
      label: '更多英文文档',
      collapsed: true,
      items: [
        {type: 'link', label: 'Rust 高性能核心 (/rust-migration)', href: '/rust-migration'},
        {type: 'link', label: 'DeepSeek 接入指南', href: '/docs/providers/deepseek'},
        {type: 'link', label: '通义千问 DashScope 指南', href: '/docs/providers/dashscope'},
        {type: 'link', label: '月之暗面 Moonshot (Kimi) 指南', href: '/docs/providers/moonshot'},
        {type: 'link', label: '智谱 Z.AI (GLM) 指南', href: '/docs/providers/zai'},
        {type: 'link', label: '完整英文文档首页', href: '/docs/'},
      ],
    },
  ],
};

module.exports = sidebars;
