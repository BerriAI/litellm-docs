---
title: "LiteLLM v1.113.1 fixes /v1/messages fallback pricing and delegated agent access"
description: "Retries and fallbacks on /v1/messages are billed at the deployment they reached, delegated managed agents stop returning 403, and Bedrock /v1/messages stops failing near credential expiry."
slug: "v1-113-1"
date: 2026-12-09T23:01:48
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
docker.litellm.ai/berriai/litellm:1.113.1
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install litellm==1.113.1
```

</TabItem>
</Tabs>

This release is published as [`ghcr.io/berriai/litellm:v1.113.1`](https://github.com/BerriAI/litellm/pkgs/container/litellm). See the [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.113.1) and the full [releases page](https://github.com/BerriAI/litellm/releases).

`v1.113.1` is a patch release on top of [`v1.113.0`](/release_notes/v1.113.0/v1-113-0). There are no new database migrations. The `v1.113.1` tag points at [`b257ce8`](https://github.com/BerriAI/litellm/commit/b257ce835f4d3fc73fdc7e6a0f6691262a57ca72).

### What's Changed

- **AWS Bedrock:** Fixed `/v1/messages` failing for up to a minute when container credentials are close to expiry, broken since v1.111.0 - [PR #56283](https://github.com/BerriAI/litellm/pull/56283)
- **Cost tracking and pricing:** Fixed `/v1/messages` retries and fallbacks being billed at the price of the wrong deployment, broken since v1.113.0 - [PR #57490](https://github.com/BerriAI/litellm/pull/57490)
- **Logging and observability:** Fixed OTel v2 exporting no server span when the proxy runs under `ddtrace-run`, broken since v1.108.0 - [PR #54016](https://github.com/BerriAI/litellm/pull/54016)
- **Keys, teams and auth:** Fixed 403 on every delegated managed agent call when role-based access control is on - [PR #57293](https://github.com/BerriAI/litellm/pull/57293)
- **Performance:** Improved Docker image startup by shipping precompiled Python bytecode - [PR #57613](https://github.com/BerriAI/litellm/pull/57613)
- **Other:** Changed the blocked URL message to name the `user_url_allowed_hosts` setting that takes precedence - [PR #57253](https://github.com/BerriAI/litellm/pull/57253)

Each change is a backport to the 1.113 stable line, linked above.

## Full Changelog

https://github.com/BerriAI/litellm/compare/v1.113.0...v1.113.1
