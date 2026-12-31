/**
 * Blog post JSON-LD: the stock BlogPosting data plus a publisher, and a
 * dateModified that falls back to the publish date when the post has no
 * last-update time, so search engines always get both fields.
 */
import React from 'react';
import Head from '@docusaurus/Head';
import useBaseUrl from '@docusaurus/useBaseUrl';
import {useBlogPostStructuredData} from '@docusaurus/plugin-content-blog/client';

export default function BlogPostStructuredData() {
  const data = useBlogPostStructuredData();
  const logo = useBaseUrl('/img/brand/litellm-logo-blue.png', {absolute: true});
  const structuredData = {
    ...data,
    dateModified: data.dateModified ?? data.datePublished,
    publisher: {
      '@type': 'Organization',
      name: 'LiteLLM',
      url: 'https://www.litellm.ai',
      logo: {'@type': 'ImageObject', url: logo},
    },
  };
  return (
    <Head>
      <script type="application/ld+json">{JSON.stringify(structuredData)}</script>
    </Head>
  );
}
