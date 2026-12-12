---
title: "LiteLLM v1.113.3 and v1.112.5 fix spend delivery retry backlogs"
description: "Spend totals keep up under a large retry backlog, Bedrock Runtime keeps `web_search` for OpenAI GPT models, and `fips_mode` crypto runs in the FIPS module."
slug: "v1-113-3"
date: 2026-12-12T04:38:40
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
docker.litellm.ai/berriai/litellm:1.113.3
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install 'litellm[proxy]==1.113.3'
```

</TabItem>
</Tabs>

This release is published as [`ghcr.io/berriai/litellm:v1.113.3`](https://github.com/BerriAI/litellm/pkgs/container/litellm). See the [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.113.3) and the full [releases page](https://github.com/BerriAI/litellm/releases).

:::danger Breaking Changes

Changes from [`v1.113.2`](/release_notes/v1.113.2/v1-113-2) that need action when upgrading.

**The `proxy` extra now installs `meteorjson` in place of `orjson`, and the proxy imports `meteorjson` at startup.** A pip upgrade that leaves out the extra, such as `pip install litellm==1.113.3`, does not install `meteorjson`, so the proxy fails to start with `ModuleNotFoundError: No module named 'meteorjson'`. Upgrade with `pip install 'litellm[proxy]==1.113.3'`. Docker images already include it. See [PR #57958](https://github.com/BerriAI/litellm/pull/57958).

**The Bedrock Runtime Responses API now forwards the `web_search` tool for OpenAI GPT models instead of dropping it.** A caller whose IAM role lacks `bedrock-websearch:InvokeSearch` and whose client sends `web_search` by default, such as Codex, now gets a 403 from Bedrock. Grant the role `bedrock-websearch:InvokeSearch`, or stop sending the tool. See [PR #58019](https://github.com/BerriAI/litellm/pull/58019).

**`use_spend_logs_ledger: false` now also stops the spend delivery drain, retry scan and cleanup.** Before, spend already queued in the ledger was still applied to key, team, user and daily totals in the background. Now that spend stays out of those totals until you set `use_spend_logs_ledger` back to `true`. See [PR #58203](https://github.com/BerriAI/litellm/pull/58203).

:::

`v1.113.3` is a patch release on top of [`v1.113.2`](/release_notes/v1.113.2/v1-113-2). It adds no database migrations. The migration job, or the proxy at startup, builds one new index on `LiteLLM_SpendLogDelivery` concurrently, without a table lock. The `v1.113.3` tag points at [`a6bac0c`](https://github.com/BerriAI/litellm/commit/a6bac0cd02848d38d8f936271e6a6aa2810706ff).

### What's Changed

- **AWS Bedrock:** Fixed the Bedrock Runtime Responses API dropping the `web_search` tool for OpenAI GPT models - [PR #58019](https://github.com/BerriAI/litellm/pull/58019)
- **Messages API:** Fixed `/v1/messages` streams billing only output tokens when the final usage sends input and cache counts as null or 0, broken since v1.113.0 - [PR #57279](https://github.com/BerriAI/litellm/pull/57279)
- **MCP:** Improved `tools/list` speed, which added up to about a second per listing with many servers and tools - [PR #56880](https://github.com/BerriAI/litellm/pull/56880)
- **Cost tracking and pricing:** Fixed key, team and user spend falling behind when a large backlog of spend deliveries waits on retry, broken since v1.111.0 - [PR #54530](https://github.com/BerriAI/litellm/pull/54530), [PR #55601](https://github.com/BerriAI/litellm/pull/55601), [PR #56057](https://github.com/BerriAI/litellm/pull/56057), [PR #56232](https://github.com/BerriAI/litellm/pull/56232)
- **Cost tracking and pricing:** Changed `use_spend_logs_ledger: false` to also stop the delivery drain, retry scan and cleanup - [PR #58203](https://github.com/BerriAI/litellm/pull/58203)
- **Deployment:** Added `LITELLM_FIPS_MODE` to turn on `fips_mode` before the config loads, and botocore now signs in the FIPS provider - [PR #57378](https://github.com/BerriAI/litellm/pull/57378)
- **Deployment:** Fixed session affinity and `prompt_cache_alerts` failing on the FIPS image - [PR #57098](https://github.com/BerriAI/litellm/pull/57098), [PR #57099](https://github.com/BerriAI/litellm/pull/57099), [PR #57692](https://github.com/BerriAI/litellm/pull/57692)
- **Deployment:** Changed the `proxy` extra to install `meteorjson` in place of `orjson` - [PR #57958](https://github.com/BerriAI/litellm/pull/57958)
- **Deployment:** Improved `fips_mode` so JWT, AWS SigV4, Redis TLS key and MCP token crypto run inside the FIPS module - [PR #50875](https://github.com/BerriAI/litellm/pull/50875), [PR #54422](https://github.com/BerriAI/litellm/pull/54422), [PR #54429](https://github.com/BerriAI/litellm/pull/54429), [PR #55972](https://github.com/BerriAI/litellm/pull/55972), [PR #56918](https://github.com/BerriAI/litellm/pull/56918), [PR #57376](https://github.com/BerriAI/litellm/pull/57376), [PR #57979](https://github.com/BerriAI/litellm/pull/57979)
- **Performance:** Improved FIPS image cold starts by shipping precompiled Python bytecode - [PR #58217](https://github.com/BerriAI/litellm/pull/58217)

Each change is a backport to the 1.113 stable line, linked above. The spend changes also ship in [`v1.112.5`](/release_notes/v1.112.5/v1-112-5), and the MCP change also ships in [`v1.112.4`](/release_notes/v1.112.4/v1-112-4). {/* keep-version-note */}

## Full Changelog

https://github.com/BerriAI/litellm/compare/v1.113.2...v1.113.3
