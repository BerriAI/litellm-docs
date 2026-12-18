---
title: "LiteLLM v1.113.5 and v1.112.7 restore spend queues and fix PgBouncer auth"
description: "Ordinary requests go back to the spend queues by default, and `silent_model` also mirrors `/v1/messages` and `/v1/responses` traffic."
slug: "v1-113-5"
date: 2026-12-15T04:04:10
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
-e LITELLM_MASTER_KEY=sk-<paste-a-long-random-key> \
-e DATABASE_URL=postgresql://<user>:<password>@<host>:5432/<dbname> \
-e STORE_MODEL_IN_DB=True \
-p 4000:4000 \
docker.litellm.ai/berriai/litellm:1.113.5
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install 'litellm[proxy]==1.113.5'
```

</TabItem>
</Tabs>

This release is published as [`ghcr.io/berriai/litellm:v1.113.5`](https://github.com/BerriAI/litellm/pkgs/container/litellm). See the [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.113.5) and the full [releases page](https://github.com/BerriAI/litellm/releases).

:::danger Breaking Changes

Changes from [`v1.113.4`](/release_notes/v1.113.4/v1-113-4) that need action when upgrading.

**Ordinary requests use the spend queues again when `use_spend_logs_ledger` is unset.** Since v1.110.0 every request went through the SpendLogs ledger by default. Now only Rust gateway and customer usage requests use the ledger unless `use_spend_logs_ledger` is `true`. Set `use_spend_logs_ledger: true` to keep every request on the ledger. See [PR #58604](https://github.com/BerriAI/litellm/pull/58604).

**The proxy does not start when its Rust database pool cannot connect.** Before, it started, reported the database as connected and answered 503 `no_db_connection` for every virtual key. Fix the connection first, for example reissue a server certificate that names the host with a trailing dot. `allow_requests_on_db_unavailable: true` still allows a degraded start for connection failures. See [PR #56427](https://github.com/BerriAI/litellm/pull/56427).

**The database pool stops a silent connect after 5 seconds.** Before, it waited for `pool_timeout`, 60 seconds by default. Set `database_connect_timeout: 0` to keep the old wait. See [PR #56443](https://github.com/BerriAI/litellm/pull/56443).

:::

`v1.113.5` is a patch release on top of [`v1.113.4`](/release_notes/v1.113.4/v1-113-4). It adds no database migrations. The `v1.113.5` tag points at [`ebe477d`](https://github.com/BerriAI/litellm/commit/ebe477db33621b20f16c2f4c99522e01242cd334).

### What's Changed

- **Caching:** Fixed Azure Redis with AKS Workload Identity and a client ID, so every worker sees the same cached keys - [PR #58394](https://github.com/BerriAI/litellm/pull/58394)
- **Routing and fallbacks:** Added `silent_model` mirroring for `/v1/messages` and `/v1/responses`, not only `/v1/chat/completions` - [PR #57357](https://github.com/BerriAI/litellm/pull/57357)
- **Routing and fallbacks:** Fixed `silent_model` mirrors dropping the primary deployment's `store: false` - [PR #58119](https://github.com/BerriAI/litellm/pull/58119)
- **Cost tracking and pricing:** Changed spend tracking back to the spend queues for Python-served requests, unless `use_spend_logs_ledger: true` - [PR #58604](https://github.com/BerriAI/litellm/pull/58604)
- **Keys, teams and auth:** Fixed 401 on new virtual keys and startup failures behind transaction poolers like PgBouncer, broken since v1.112.0 - [PR #56466](https://github.com/BerriAI/litellm/pull/56466), [PR #58069](https://github.com/BerriAI/litellm/pull/58069)
- **Deployment:** Changed the proxy to refuse to start when its Rust database pool cannot connect, instead of failing every virtual key - [PR #56427](https://github.com/BerriAI/litellm/pull/56427)
- **Deployment:** Changed the database pool to give up on a silent connect after 5s, set `database_connect_timeout: 0` for the old wait - [PR #56443](https://github.com/BerriAI/litellm/pull/56443)

Each change is a backport to the 1.113 stable line, linked above. The spend, database pool and Azure Redis changes also ship in [`v1.112.7`](/release_notes/v1.112.7/v1-112-7). {/* keep-version-note */}

## Full Changelog

https://github.com/BerriAI/litellm/compare/v1.113.4...v1.113.5
