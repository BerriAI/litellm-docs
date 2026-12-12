---
title: "LiteLLM v1.114.0rc3 fixes /v1/messages stream spend and speeds up tools/list"
description: "Streamed /v1/messages calls bill input and cache tokens again, MCP tools/list returns faster, and the proxy extra installs meteorjson in place of orjson."
slug: "v1-114-0-rc-3"
date: 2026-12-12T00:25:18
date: 2026-12-11T00:07:28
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
docker.litellm.ai/berriai/litellm:1.114.0-rc.3
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install 'litellm[proxy]==1.114.0rc3'
```

</TabItem>
</Tabs>

This release is published as [`ghcr.io/berriai/litellm:v1.114.0-rc.3`](https://github.com/BerriAI/litellm/pkgs/container/litellm). See the [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.114.0-rc.3) and the full [releases page](https://github.com/BerriAI/litellm/releases).

`v1.114.0-rc.3` is the third release candidate for 1.114.0, on top of [`v1.114.0-rc.2`](/release_notes/v1.114.0rc2/v1-114-0-rc-2). The `v1.114.0-rc.3` tag points at [`4e7ef06`](https://github.com/BerriAI/litellm/commit/4e7ef0699c97557f7c7c605e924865d5a208b471).

:::danger Breaking Changes

Changes from [`v1.114.0-rc.2`](/release_notes/v1.114.0rc2/v1-114-0-rc-2) that need action when upgrading.

**The `proxy` extra now installs `meteorjson` in place of `orjson`, and the proxy imports `meteorjson` at startup.** A pip upgrade that leaves out the extra, such as `pip install litellm==1.114.0rc3`, does not install `meteorjson`, so the proxy fails to start with `ModuleNotFoundError: No module named 'meteorjson'`. Upgrade with `pip install 'litellm[proxy]==1.114.0rc3'`. Docker images already include it. See [PR #57948](https://github.com/BerriAI/litellm/pull/57948).

:::

### What's Changed

- **Messages API:** Fixed `/v1/messages` streams billing only output tokens when the final usage sends input and cache counts as null or 0, broken since v1.113.0-rc.1 - [PR #57279](https://github.com/BerriAI/litellm/pull/57279)
- **MCP:** Improved `tools/list` speed, which added up to about a second per listing with many servers and tools - [PR #56880](https://github.com/BerriAI/litellm/pull/56880)
- **Deployment:** Changed the `proxy` extra to install `meteorjson` in place of `orjson` - [PR #57948](https://github.com/BerriAI/litellm/pull/57948)

Each change is a backport to the 1.114 release candidate line, linked above. The MCP change also ships in [`v1.112.4`](/release_notes/v1.112.4/v1-112-4). {/* keep-version-note */}

## Full Changelog

https://github.com/BerriAI/litellm/compare/v1.114.0-rc.2...v1.114.0-rc.3
