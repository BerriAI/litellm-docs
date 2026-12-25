---
title: "LiteLLM v1.114.3 fixes Claude tool calls and the pip Admin UI"
description: "Multi-step Claude tool calls stop returning 400, the pip package serves the Admin UI again, and the bundled PgBouncer moves to 1.26.2."
slug: "v1-114-3"
date: 2026-12-25T01:53:52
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
docker.litellm.ai/berriai/litellm:1.114.3
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install 'litellm[proxy]==1.114.3'
```

</TabItem>
</Tabs>

This release is published as [`ghcr.io/berriai/litellm:v1.114.3`](https://github.com/BerriAI/litellm/pkgs/container/litellm). See the [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.114.3) and the full [releases page](https://github.com/BerriAI/litellm/releases).

:::danger Breaking Changes

Changes from [`v1.114.2`](/release_notes/v1.114.2/v1-114-2) that need action when upgrading.

**Deployments with the spend-log collector sidecar and built-in PgBouncer:** Default deployments without this feature turned on are not affected. Make sure the database `DATABASE_URL` points to has a password and the URL includes it. This is an upstream change, since [PgBouncer 1.26.2](https://github.com/pgbouncer/pgbouncer/releases/tag/pgbouncer_1_26_2) now refuses empty passwords. See [PR #51470](https://github.com/BerriAI/litellm/pull/51470), [PR #61154](https://github.com/BerriAI/litellm/pull/61154).

:::

`v1.114.3` is a patch release on top of [`v1.114.2`](/release_notes/v1.114.2/v1-114-2). It adds the `AZURE_STORAGE_USE_TEAM_PREFIX` and `AZURE_STORAGE_USE_KEY_PREFIX` environment variables and no database migrations. The `v1.114.3` tag points at [`53b8577`](https://github.com/BerriAI/litellm/commit/53b857700ec03b32d3b55af6942aaa08189a76d2).

### What's Changed

- **Anthropic:** Fixed 400 `Invalid signature in thinking block` when Claude thinks again after text, then calls a tool - [PR #60994](https://github.com/BerriAI/litellm/pull/60994), [PR #61090](https://github.com/BerriAI/litellm/pull/61090), [PR #61320](https://github.com/BerriAI/litellm/pull/61320)
- **AWS Bedrock:** Fixed 400 `Invalid signature in thinking block` on Converse when Claude thinks again after text, then calls a tool - [PR #61118](https://github.com/BerriAI/litellm/pull/61118), [PR #61365](https://github.com/BerriAI/litellm/pull/61365)
- **Responses API:** Fixed 400 `Invalid signature in thinking block` in multi-step tool calls on `/v1/responses` with Claude 5.6 models - [PR #60872](https://github.com/BerriAI/litellm/pull/60872)
- **Routing and fallbacks:** Fixed `silent_model` mirroring never firing on `/v1/messages` and `/v1/responses` - [PR #57357](https://github.com/BerriAI/litellm/pull/57357), [PR #57553](https://github.com/BerriAI/litellm/pull/57553), [PR #58119](https://github.com/BerriAI/litellm/pull/58119), [PR #58120](https://github.com/BerriAI/litellm/pull/58120)
- **Routing and fallbacks:** Fixed errors managing stored models that set `provider_affinity_header` or `daily_reset_time` - [PR #58749](https://github.com/BerriAI/litellm/pull/58749)
- **Logging and observability:** Added loading of request and response bodies from Azure Blob Storage on the Logs page - [PR #55502](https://github.com/BerriAI/litellm/pull/55502), [PR #59082](https://github.com/BerriAI/litellm/pull/59082)
- **Logging and observability:** Added optional team and key folders for `azure_storage` logs - [PR #58748](https://github.com/BerriAI/litellm/pull/58748)
- **Keys, teams and auth:** Added reading `MICROSOFT_CLIENT_SECRET` from the configured secret manager for Microsoft SSO - [PR #58155](https://github.com/BerriAI/litellm/pull/58155)
- **Deployment:** Fixed `/ui` returning 404 on pip installs because the package had no Admin UI files, broken since v1.114.0 - [PR #60755](https://github.com/BerriAI/litellm/pull/60755)
- **Deployment:** Changed the bundled PgBouncer from 1.26.0 to 1.26.2, which refuses logins with an empty password - [PR #51470](https://github.com/BerriAI/litellm/pull/51470), [PR #61154](https://github.com/BerriAI/litellm/pull/61154)
- **Deployment:** Improved the Docker image by updating its Wolfi base to glibc 2.44-r39 - [PR #60782](https://github.com/BerriAI/litellm/pull/60782)

Each change is a backport to the 1.114 stable line, linked above. {/* keep-version-note */}

## Full Changelog

https://github.com/BerriAI/litellm/compare/v1.114.2...v1.114.3
