---
title: "LiteLLM v1.112.1 fixes MCP OAuth users getting stuck after token refresh failures"
description: "MCP OAuth users no longer get stuck after concurrent token refreshes, provider outages or a dead refresh grant."
slug: "v1-112-1"
date: 2026-12-02T21:32:45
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
docker.litellm.ai/berriai/litellm:1.112.1
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install litellm==1.112.1
```

</TabItem>
</Tabs>

This release is published as [`ghcr.io/berriai/litellm:v1.112.1`](https://github.com/BerriAI/litellm/pkgs/container/litellm). See the [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.112.1) and the full [releases page](https://github.com/BerriAI/litellm/releases).

`v1.112.1` is a patch release on top of [`v1.112.0`](/release_notes/v1.112.0/v1-112-0). There are no new database migrations. The `v1.112.1` tag points at [`acce1a1`](https://github.com/BerriAI/litellm/commit/acce1a113d2a36fa191446b468dbaa8de5187bc7).

### What's Changed

- **MCP:** Fixed MCP OAuth users getting stuck after concurrent token refreshes, provider outages or a dead refresh grant - [PR #55730](https://github.com/BerriAI/litellm/pull/55730)

PR #55730 backports the MCP OAuth fixes from main, [PR #54806](https://github.com/BerriAI/litellm/pull/54806) through [PR #54816](https://github.com/BerriAI/litellm/pull/54816).

## Full Changelog

https://github.com/BerriAI/litellm/compare/v1.112.0...v1.112.1
