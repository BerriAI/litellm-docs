---
title: "LiteLLM v1.114.2 puts spend reconciliation and prompt cache alerts behind flags"
description: "Spend reconciliation and prompt cache alerts stay off unless their experimental flag is set, customer creation accepts per-model limits again, and Entra SCIM can use the LiteLLM user ID."
slug: "v1-114-2"
date: 2026-12-19T02:35:59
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

:::danger[Known Issue - Admin UI on pip install]

The Admin UI returns a 404 on `pip install`. Docker is not affected, and the API still works.

Fixed in [`v1.114.3`](/release_notes/v1.114.3/v1-114-3). Upgrade with `pip install 'litellm[proxy]==1.114.3'`.

Affected versions: 1.114.0, 1.114.1, 1.114.2, and 1.115.0. {/* keep-version-note */}

:::

## Deploy this version

<Tabs>
<TabItem value="docker" label="Docker">

```bash
docker run \
-e LITELLM_MASTER_KEY="sk-<paste-a-long-random-key>" \
-e DATABASE_URL="postgresql://<user>:<password>@<host>:5432/<dbname>" \
-e STORE_MODEL_IN_DB=True \
-p 4000:4000 \
docker.litellm.ai/berriai/litellm:1.114.2
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install 'litellm[proxy]==1.114.2'
```

</TabItem>
</Tabs>

This release is published as [`ghcr.io/berriai/litellm:v1.114.2`](https://github.com/BerriAI/litellm/pkgs/container/litellm). See the [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.114.2) and the full [releases page](https://github.com/BerriAI/litellm/releases).

:::danger Breaking Changes

Changes from [`v1.114.1`](/release_notes/v1.114.1/v1-114-1) that need action when upgrading.

**Spend reconciliation runs only when `LITELLM_ENABLE_EXPERIMENTAL_SPEND_RECONCILIATION=true` is set.** Without it, `GET /spend/capture_rate` returns 404, the scheduled `spend_capture_rate_check` job skips its run, and the Usage page hides Provider Cost Reconciliation. Set the environment variable to `true` and restart the proxy to keep using it. See [PR #59822](https://github.com/BerriAI/litellm/pull/59822).

**Prompt cache alerts run only when `LITELLM_ENABLE_EXPERIMENTAL_PROMPT_CACHE_ALERTS=true` is set.** Without it, alerts stop firing even with `general_settings.prompt_cache_alerts: true`, and the Usage page hides the Prompt Caching tab and its analytics. Set the environment variable to `true` and restart the proxy to keep using it. Nothing saved is deleted, so your config and existing alerts come back when the flag is set. See [PR #59822](https://github.com/BerriAI/litellm/pull/59822).

:::

`v1.114.2` is a patch release on top of [`v1.114.1`](/release_notes/v1.114.1/v1-114-1). It adds the `scim_settings.attribute_mapping.userName` setting and no database migrations. The `v1.114.2` tag points at [`262abf4`](https://github.com/BerriAI/litellm/commit/262abf4f94f480c68fa062ce63c3765d0ed68903).

### What's Changed

- **Cost tracking and pricing:** Changed spend reconciliation and prompt cache alerts to stay off unless their `LITELLM_ENABLE_EXPERIMENTAL_*` flag is on - [PR #59822](https://github.com/BerriAI/litellm/pull/59822)
- **Vertex AI and Gemini:** Changed Gemini request handling to read model behavior from `gemini_` cost map flags before the model name - [PR #59507](https://github.com/BerriAI/litellm/pull/59507)
- **Keys, teams and auth:** Added `scim_settings.attribute_mapping.userName: user_id` so Entra SCIM updates stop hitting `DuplicateTargetEntries` - [PR #59809](https://github.com/BerriAI/litellm/pull/59809)
- **Keys, teams and auth:** Fixed `POST /customer/new` returning 422 when a customer has per-model `model_rpm_limit` or `model_tpm_limit`, broken since v1.114.1 - [PR #59803](https://github.com/BerriAI/litellm/pull/59803)

Each change is a backport to the 1.114 stable line, linked above. {/* keep-version-note */}

## Full Changelog

https://github.com/BerriAI/litellm/compare/v1.114.1...v1.114.2
