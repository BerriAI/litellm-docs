import React, {useState} from 'react';
import CodeBlock from '@theme/CodeBlock';
import {Search} from 'lucide-react';
import listings from '@site/src/data/providerPlugins.json';
import styles from './styles.module.css';

function Listing({plugin}) {
  const {name, prefix, distribution, version, maintainer, source, features, models, setup, litellm, logo} = plugin;
  return (
    <article className={styles.listing}>
      <h3><img src={logo} width="32" height="32" alt="" />{name}</h3>
      <p>By {maintainer} · <a href={source}>Source</a> · <a href={`https://pypi.org/project/${distribution}/${version}/`}>{distribution} {version}</a></p>
      <p>Tested with LiteLLM {litellm} · {features.join(', ')}</p>
      <p>Models: {models.map(model => `${prefix}/${model}`).join(', ')}</p>
      <p>{setup}</p>
      <details>
        <summary>Install and enable {name}</summary>
        <p>Install the pinned release in the environment that runs LiteLLM.</p>
        <CodeBlock language="bash">{`python -m pip install ${distribution}==${version}`}</CodeBlock>
        <p>For the gateway, add this entry to your config and restart each instance. In Add Model, select {name}.</p>
        <CodeBlock language="yaml">{`litellm_settings:
  custom_provider_map:
    - provider: ${prefix}
      custom_handler: plugin:${distribution}`}</CodeBlock>
        <p>For the Python SDK, register the package before your first request.</p>
        <CodeBlock language="python">{`from litellm.provider_plugins import register_provider_plugin

register_provider_plugin("${prefix}", "${distribution}")`}</CodeBlock>
      </details>
    </article>
  );
}

export default function ProviderDirectory() {
  const [query, setQuery] = useState('');
  const terms = query.toLowerCase().trim().split(/\s+/);
  const matches = listings.filter(plugin => {
    const {name, maintainer, distribution, prefix, models, features} = plugin;
    const text = [name, maintainer, distribution, prefix, ...models.map(model => `${prefix}/${model}`), ...features].join(' ').toLowerCase();
    return terms.every(term => text.includes(term));
  });
  return (
    <section aria-label="Community plugins">
      <div className={styles.search}>
        <Search size={18} aria-hidden="true" />
        <input type="search" aria-label="Search provider plugins" placeholder="Search by provider, model or feature"
          value={query} onChange={event => setQuery(event.target.value)} />
      </div>
      <div role="status">
        {!listings.length ? (
          <p>No community plugins listed yet. <a href="#local-example">Try the local Wordcount example</a> or <a href="#submit">submit a plugin</a>.</p>
        ) : matches.length === 0 ? (
          <p>No matching plugins. <button type="button" className="button button--outline button--primary button--sm" onClick={() => setQuery('')}>Clear search</button></p>
        ) : <p>{matches.length} {matches.length === 1 ? 'plugin' : 'plugins'}</p>}
      </div>
      {matches.map(plugin => <Listing key={plugin.prefix} plugin={plugin} />)}
    </section>
  );
}
