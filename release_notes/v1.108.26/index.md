---
title: "LiteLLM v1.108.26 (LTS) fixes Bedrock Invoke service tiers and lowercase bearer auth"
description: "Bedrock Invoke calls send and bill the requested service tier, Vertex streamed function call arguments work, and any casing of the Bearer scheme authenticates."
slug: "v1-108-26"
date: 2026-12-05T21:02:33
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

`v1.108.26` is a patch release on the 1.108 LTS line. The `lts` image tag always points to the latest LTS release, so pull `docker.litellm.ai/berriai/litellm:lts` to stay on the newest LTS patch. See the [LTS pilot](/docs/enterprise/lts_pilot).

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
docker.litellm.ai/berriai/litellm:1.108.26
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install litellm==1.108.26
```

</TabItem>
</Tabs>

This release is published as [`ghcr.io/berriai/litellm:v1.108.26`](https://github.com/BerriAI/litellm/pkgs/container/litellm). See the [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.108.26) and the full [releases page](https://github.com/BerriAI/litellm/releases).

`v1.108.26` is a patch release on top of [`v1.108.25`](/release_notes/v1.108.25/v1-108-25). There are no new database migrations. The `v1.108.26` tag points at [`becf435`](https://github.com/BerriAI/litellm/commit/becf435df0e7d5579527808429943d6a76af3561).

### What's Changed

- **AWS Bedrock:** Fixed Invoke calls ignoring the requested service tier and billing at the default rate instead of the served tier - [PR #56381](https://github.com/BerriAI/litellm/pull/56381)
- **AWS Bedrock:** Changed the thinking 400 for an inference profile ARN without `base_model` to name `base_model` as the fix - [PR #53488](https://github.com/BerriAI/litellm/pull/53488)
- **Vertex AI and Gemini:** Fixed Gemini batch rows failing when a `json_schema` `anyOf` has branches with different keys - [PR #55296](https://github.com/BerriAI/litellm/pull/55296)
- **Vertex AI and Gemini:** Fixed `KeyError: 'args'` on streams and failed `/health` checks when `streamFunctionCallArguments` is on - [PR #56164](https://github.com/BerriAI/litellm/pull/56164)
- **Batches and files:** Fixed unmanaged batch cost landing on whichever key checked the finished batch with `track_unmanaged_batch_cost` - [PR #55639](https://github.com/BerriAI/litellm/pull/55639)
- **Keys, teams and auth:** Fixed 401 and 403 for `bearer` or `BEARER` in the `Authorization` scheme on realtime and HTTP routes - [PR #53259](https://github.com/BerriAI/litellm/pull/53259)

Each change is a backport to the 1.108 LTS line, linked above.

## Full Changelog

https://github.com/BerriAI/litellm/compare/v1.108.25...v1.108.26
