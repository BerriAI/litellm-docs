---
title: "LiteLLM v1.115.1 restores the Admin UI in the pip package"
description: "The pip package serves the Admin UI again, Entra SCIM can use the LiteLLM user ID, and more Fireworks routes return the FireRouter response headers."
slug: "v1-115-1"
date: 2026-12-23T12:14:12
authors:
  - name: Krrish Dholakia
    title: CEO, LiteLLM
    url: https://www.linkedin.com/in/krish-d/
    image_url: https://pbs.twimg.com/profile_images/1298587542745358340/DZv3Oj-h_400x400.jpg
  - name: Ishaan Jaff
    title: CTO, LiteLLM
    url: https://www.linkedin.com/in/reffajnaahsi/
    image_url: https://pbs.twimg.com/profile_images/1613813310264340481/lz54oEiB_400x400.jpg
  - name: Yuneng Jiang
    title: Senior Full Stack Engineer, LiteLLM
    url: https://www.linkedin.com/in/yuneng-david-jiang-455676139/
    image_url: https://avatars.githubusercontent.com/u/171294688?v=4
hide_table_of_contents: false
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

## Deploy this version

<Tabs>
<TabItem value="docker" label="Docker">

```bash
docker run \
-e LITELLM_MASTER_KEY="sk-<paste-a-long-random-key>" \
-e DATABASE_URL="postgresql://<user>:<password>@<host>:5432/<dbname>" \
-e STORE_MODEL_IN_DB=True \
-p 4000:4000 \
docker.litellm.ai/berriai/litellm:1.115.1
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install 'litellm[proxy]==1.115.1'
```

</TabItem>
</Tabs>

This release is published as [`ghcr.io/berriai/litellm:v1.115.1`](https://github.com/BerriAI/litellm/pkgs/container/litellm). See the [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.115.1) and the full [releases page](https://github.com/BerriAI/litellm/releases).

`v1.115.1` is a patch release on top of [`v1.115.0`](/release_notes/v1.115.0/v1-115-0). It adds the `scim_settings.attribute_mapping.userName` setting and no database migrations.

Before you upgrade, put a non-empty password in `DATABASE_URL` if you run both the bundled PgBouncer pooler and the collector sidecar with an empty one. PgBouncer 1.26.2 refuses empty-password logins, so the collector would exit at startup. Both features are off by default.

### What's Changed

- **Packaging:** Fixed `/ui` returning 404 after `pip install 'litellm[proxy]'` by putting the Admin UI back in the published wheel, broken since v1.114.0 - [PR #60755](https://github.com/BerriAI/litellm/pull/60755)
- **Keys, teams and auth:** Added `scim_settings.attribute_mapping.userName: user_id` so Entra SCIM updates stop hitting `DuplicateTargetEntries` - [PR #59721](https://github.com/BerriAI/litellm/pull/59721), [PR #59819](https://github.com/BerriAI/litellm/pull/59819)
- **Fireworks AI:** Fixed `/v1/messages`, `generateContent`, and Interactions dropping the FireRouter served model and trace ID response headers - [PR #59339](https://github.com/BerriAI/litellm/pull/59339)
- **Deployment:** Changed the bundled PgBouncer to 1.26.2, which refuses logins with an empty password - [PR #61154](https://github.com/BerriAI/litellm/pull/61154), [PR #51470](https://github.com/BerriAI/litellm/pull/51470)
- **Deployment:** Improved Docker images by updating the Wolfi base image to glibc 2.44-r39 - [PR #60782](https://github.com/BerriAI/litellm/pull/60782)
- **Dependencies:** Updated `papaparse`, `es-toolkit`, and `semver` in the Admin UI, and `sqlparse`, `sphinx`, and `docutils` in optional extras - [PR #59884](https://github.com/BerriAI/litellm/pull/59884)

Each change is a backport to the 1.115 stable line, linked above. {/* keep-version-note */}

## Full Changelog

https://github.com/BerriAI/litellm/compare/v1.115.0...v1.115.1
