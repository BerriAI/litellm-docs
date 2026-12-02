import React from 'react';

export const models = [
  {provider:'Google Gemini', model:'document-agent', hitRate:3, earlier:null, recent:3, logo:'/img/integrations/gemini.svg', invert:true, status:'Low cache'},
  {provider:'OpenAI', model:'repo-assistant', hitRate:14.6, earlier:14.1, recent:15.1, logo:'/img/providers/openai_small.svg', status:'Low cache'},
  {provider:'Anthropic', model:'support-agent', hitRate:48.1, earlier:81, recent:15.3, logo:'/img/integrations/anthropic.svg', invert:true, status:'Drop'},
  {provider:'Amazon Bedrock', model:'knowledge-search', hitRate:65.4, earlier:64.4, recent:66.3, logo:'/img/providers/bedrock.svg', invert:true, status:null},
];
export const colors = {
  white:'var(--hero-ink, #f4f5f7)', muted:'var(--hero-muted, #aeb7c6)',
  dim:'var(--hero-dim, #61738e)', line:'var(--hero-rule, #21314b)',
  red:'var(--hero-alert, #ff91a5)', bar:'var(--hero-bar, #174bff)',
  track:'var(--hero-track, #0d1730)', background:'var(--hero-background, #020304)',
};
export function ProviderMark({model,x,y,size=30}) {
  return <image href={model.logo} x={x} y={y} width={size} height={size} style={model.invert?{filter:'brightness(0) invert(1)'}:undefined} />;
}
export function HeroFooter() {
  return <g fontFamily="Geist Mono, monospace" fontSize="14" fill={colors.muted}>
    <path d="M154,690 H1246" stroke={colors.line} />
    <text x="154" y="723">USAGE / PROMPT CACHING</text>
    <text x="1246" y="723" textAnchor="end">ILLUSTRATIVE MODEL USAGE</text>
  </g>;
}
