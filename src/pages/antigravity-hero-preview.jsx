import React from 'react';
import Layout from '@theme/Layout';
import {useLocation} from '@docusaurus/router';
import {FollowTheRequest, SpendRevealed, TwoSignIns} from '../../blog/antigravity-subscription/AntigravityHeroes';

const options = [
  {id: 'spend', label: 'Spend revealed', Hero: SpendRevealed},
  {id: 'sign-ins', label: 'Two sign-ins', Hero: TwoSignIns},
  {id: 'request', label: 'Follow the request', Hero: FollowTheRequest},
];

export default function AntigravityHeroPreview() {
  const {search} = useLocation();
  const selected = new URLSearchParams(search).get('hero');
  const {Hero} = options.find(({id}) => id === selected) ?? options[0];

  return (
    <Layout title="Antigravity hero preview" noIndex>
      <Hero />
      <nav className="container padding-vert--md" aria-label="Hero options">
        {options.map(({id, label}, index) => (
          <React.Fragment key={id}>
            {index > 0 && ' · '}
            <a href={`?hero=${id}`}>{label}</a>
          </React.Fragment>
        ))}
      </nav>
    </Layout>
  );
}
