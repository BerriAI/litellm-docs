---
title: "LiteLLM v1.113.2, v1.114.0rc2 and v1.108.30 fix Fireworks router spend logs"
description: "Streamed responses count toward deployment tpm limits, and Vertex AI rank and Lyria pass-through calls record their spend."
slug: "v1-108-30"
date: 2026-12-11T01:39:21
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

:::tip

`v1.108.30` is a patch release on the 1.108 LTS line. The `lts` image tag always points to the latest LTS release, so pull `docker.litellm.ai/berriai/litellm:lts` to stay on the newest LTS patch. See the [LTS pilot](/docs/enterprise/lts_pilot).

:::

:::danger Breaking Changes

Changes from [`v1.108.29`](/release_notes/v1.108.29/v1-108-29) that need action when upgrading.

**The `proxy` extra now installs `meteorjson` in place of `orjson`, and the proxy imports `meteorjson` at startup.** A pip upgrade that leaves out the extra, such as `pip install litellm==1.108.30`, does not install `meteorjson`, so the proxy fails to start with `ModuleNotFoundError: No module named 'meteorjson'`. Upgrade with `pip install 'litellm[proxy]==1.108.30'`. Docker images already include it. See [PR #57934](https://github.com/BerriAI/litellm/pull/57934).

:::

## Deploy this version

<Tabs>
<TabItem value="docker" label="Docker">

```bash
docker run \
-e LITELLM_MASTER_KEY=sk-<paste-a-long-random-key> \
-e DATABASE_URL=postgresql://<user>:<password>@<host>:5432/<dbname> \
-e STORE_MODEL_IN_DB=True \
-p 4000:4000 \
docker.litellm.ai/berriai/litellm:1.108.30
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install 'litellm[proxy]==1.108.30'
```

</TabItem>
</Tabs>

This release is published as [`ghcr.io/berriai/litellm:v1.108.30`](https://github.com/BerriAI/litellm/pkgs/container/litellm). See the [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.108.30) and the full [releases page](https://github.com/BerriAI/litellm/releases).

`v1.108.30` is a patch release on top of [`v1.108.29`](/release_notes/v1.108.29/v1-108-29). It adds no database migrations. The `v1.108.30` tag points at [`a8c882b`](https://github.com/BerriAI/litellm/commit/a8c882b193316cc4d2299ad3d71471ece13c8c46).

### What's Changed

- **OpenAI:** Fixed `gpt-transcribe` audio transcriptions without `response_format` failing with a 400 - [PR #57931](https://github.com/BerriAI/litellm/pull/57931)
- **Vertex AI and Gemini:** Fixed Discovery Engine rank pass-through calls recording zero spend - [PR #55284](https://github.com/BerriAI/litellm/pull/55284)
- **Vertex AI and Gemini:** Fixed Lyria pass-through `generateContent` and Interactions calls logging $0 spend, they now bill per clip - [PR #55825](https://github.com/BerriAI/litellm/pull/55825)
- **Other providers:** Fixed Fireworks router spend logs: they now show the served model, not `auto`, and the cost Fireworks reports - [PR #57642](https://github.com/BerriAI/litellm/pull/57642)
- **Routing and fallbacks:** Fixed streamed responses not counting toward a deployment's `tpm` limit under `enforce_model_rate_limits` - [PR #57854](https://github.com/BerriAI/litellm/pull/57854)
- **Deployment:** Changed the `proxy` extra to install `meteorjson` in place of `orjson` - [PR #57934](https://github.com/BerriAI/litellm/pull/57934)

Each change is a backport to the 1.108 LTS line, linked above. The Fireworks change also ships in [`v1.113.2`](/release_notes/v1.113.2/v1-113-2) and [`v1.114.0rc2`](/release_notes/v1.114.0rc2/v1-114-0-rc-2).

## Full Changelog

https://github.com/BerriAI/litellm/compare/v1.108.29...v1.108.30
