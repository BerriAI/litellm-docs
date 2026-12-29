---
title: "LiteLLM v1.114.1 fixes proxy startup without a2a-sdk and tightens MCP sign-in"
description: "The proxy starts again without a2a-sdk, MCP OAuth sign-in reaches internal hosts only when allowlisted and stops following redirects, and custom code guardrails get plain values."
slug: "v1-114-1"
date: 2026-12-18T05:02:38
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
docker.litellm.ai/berriai/litellm:1.114.1
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install 'litellm[proxy]==1.114.1'
```

</TabItem>
</Tabs>

This release is published as [`ghcr.io/berriai/litellm:v1.114.1`](https://github.com/BerriAI/litellm/pkgs/container/litellm). See the [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.114.1) and the full [releases page](https://github.com/BerriAI/litellm/releases).

:::danger Breaking Changes

Changes from [`v1.114.0`](/release_notes/v1.114.0/v1-114-0) that need action when upgrading.

**MCP OAuth sign-in reaches an internal identity provider only when you allowlist it.** LiteLLM now sends MCP OAuth token and registration requests to an internal address only when its host is in `user_url_allowed_hosts`. Until you add it, sign-in fails for MCP servers added before the upgrade, for servers that find their sign-in URLs automatically (including servers configured with an `issuer`), and for the Admin UI's Authorize & Fetch Token button. Add your identity provider's hostname to `general_settings.user_url_allowed_hosts` before you upgrade, for example `user_url_allowed_hosts: ["idp.corp.internal"]`. A list in `general_settings` replaces the whole list in `litellm_settings`, so copy over any hosts you already allow there. Identity providers on public addresses, such as Okta, Entra ID and Auth0, are not affected. See [PR #59548](https://github.com/BerriAI/litellm/pull/59548).

**MCP OAuth sign-in looks up each hostname itself.** If your gateway reaches the internet only through an HTTP proxy, MCP OAuth sign-in fails with a 503, even for Okta, Entra ID or Auth0, and the allowlist does not help. Set `general_settings.user_url_validation: false`, or for a server that uses client credentials, set its `token_url` in `config.yaml`. See [PR #59548](https://github.com/BerriAI/litellm/pull/59548).

**Outbound MCP requests no longer follow redirects.** OAuth token and registration requests fail on any redirect, even to the same host. OpenAPI tool calls no longer follow a redirect to a different host, and an MCP server whose URL redirects to a sign-in page on another host now shows no tools. Set the server's `token_url`, `registration_url` or base URL to the final URL. Browser redirects during sign-in, such as your OAuth callback, are not affected. See [PR #59548](https://github.com/BerriAI/litellm/pull/59548).

**OpenAPI-based MCP tools call an internal address only when you approve it.** When the spec's `servers` field lists an internal address you did not set, set that address as the server's base URL or add its host to `user_url_allowed_hosts`. See [PR #59548](https://github.com/BerriAI/litellm/pull/59548).

**`general_settings.user_url_validation: false` restores the old behavior for the MCP changes above.** It also turns off LiteLLM's address checks for every outbound URL, so prefer the allowlist. See [PR #59548](https://github.com/BerriAI/litellm/pull/59548).

**Custom code guardrails receive plain values instead of LiteLLM's internal objects.** Request metadata now holds only text, numbers, lists and dictionaries, and values that were enums are plain strings. `request_data["metadata"]["user_api_key_auth"]` is no longer passed, so `metadata["user_api_key_auth"]` fails the request with a 500 and `metadata.get("user_api_key_auth")` returns `None`. Tool calls on streamed `/v1/messages` requests are dictionaries. Read the caller from `request_data["user_id"]`, `request_data["team_id"]` or `request_data["end_user_id"]` (the flat `metadata["user_api_key_*"]` keys still work), and read tool calls with dictionary access such as `tc["function"]["name"]`. To pass the metadata as before, set `full_request_metadata: true` on the guardrail. `user_api_key_auth` is still not passed with this setting. See [PR #59548](https://github.com/BerriAI/litellm/pull/59548).

**A custom guardrail's own cost is no longer billed on a failed request.** Logging callbacks see only the guardrail costs that were billed. Set `general_settings.bill_all_guardrail_entries_on_failure: true` to bill these costs as before. See [PR #59548](https://github.com/BerriAI/litellm/pull/59548).

**Key settings apply to requests whose `Content-Type` does not match the body.** A JSON body labeled `multipart/form-data`, for example, now goes through the key's allowed models and other key settings, and a request the key does not allow returns 401 or 403. Send the `Content-Type` that matches the body. See [PR #59548](https://github.com/BerriAI/litellm/pull/59548).

:::

`v1.114.1` is a patch release on top of [`v1.114.0`](/release_notes/v1.114.0/v1-114-0). It adds the `bill_all_guardrail_entries_on_failure` and `full_request_metadata` settings and no database migrations. The `v1.114.1` tag points at [`8e455fa`](https://github.com/BerriAI/litellm/commit/8e455fa16cafadbbad8c3301465bdc7c53c0bd17).

### What's Changed

- **MCP:** Changed OAuth token and registration requests to reach internal addresses only when allowlisted - [PR #59548](https://github.com/BerriAI/litellm/pull/59548)
- **MCP:** Changed OAuth token and registration requests to stop following redirects - [PR #59548](https://github.com/BerriAI/litellm/pull/59548)
- **MCP:** Changed OpenAPI tool calls to stop following redirects to another host - [PR #59548](https://github.com/BerriAI/litellm/pull/59548)
- **Guardrails:** Changed custom code guardrails to receive plain values, and `user_api_key_auth` is no longer passed - [PR #59548](https://github.com/BerriAI/litellm/pull/59548)
- **Cost tracking and pricing:** Changed failed requests to leave out custom guardrail costs unless `bill_all_guardrail_entries_on_failure` is on - [PR #59548](https://github.com/BerriAI/litellm/pull/59548)
- **Keys, teams and auth:** Fixed key settings not applying to requests whose `Content-Type` does not match the body - [PR #59548](https://github.com/BerriAI/litellm/pull/59548)
- **Other:** Fixed JSON request bodies sent as UTF-16 failing with a 400 error - [PR #59548](https://github.com/BerriAI/litellm/pull/59548)
- **Logging and observability:** Fixed spend log rows with a wrongly typed field being dropped, the field is now left empty - [PR #59548](https://github.com/BerriAI/litellm/pull/59548)
- **Other providers:** Fixed Fireworks calls on `/v1/messages`, `generateContent` and Interactions dropping the FireRouter response headers - [PR #59339](https://github.com/BerriAI/litellm/pull/59339)
- **Deployment:** Fixed proxy startup failing with `TypeError: NoneType takes no arguments` without `a2a-sdk`, broken since v1.114.0 - [PR #57905](https://github.com/BerriAI/litellm/pull/57905)

Each change is a backport to the 1.114 stable line, linked above. The same MCP, guardrail and request changes also ship in [`v1.108.33`](/release_notes/v1.108.33/v1-108-33), [`v1.112.9`](/release_notes/v1.112.9/v1-112-9) and [`v1.113.7`](/release_notes/v1.113.7/v1-113-7). {/* keep-version-note */}

## Full Changelog

https://github.com/BerriAI/litellm/compare/v1.114.0...v1.114.1
