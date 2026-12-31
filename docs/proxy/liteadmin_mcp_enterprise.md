---
title: Deploy LiteAdmin MCP on Enterprise
sidebar_label: Deploy MCP (Enterprise)
description: Enable LiteAdmin MCP in monolith or componentized LiteLLM deployments and connect Claude Code or Codex.
toc_max_heading_level: 2
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Deploy LiteAdmin MCP on Enterprise

Connect Claude Code or Codex to your gateway at `/admin/mcp` to manage keys, teams, models, and budgets

<EnterpriseFeature feature="Embedded LiteAdmin MCP" />

:::info Image availability

<SinceVersion v="1.106.0" /> Start with an HTTPS deployment and a database. Hosting is off by default; a base Enterprise license covers this feature

:::

## 1. Enable MCP {#enable-the-endpoint}

Keep your existing `DATABASE_URL`, `LITELLM_MASTER_KEY`, and proxy configuration. Rename any MCP server alias called `admin` before enabling the endpoint, which reserves `/admin`

<Tabs groupId="liteadmin-deployment">
<TabItem value="unified" label="Docker" default>

Add these entries to your existing `litellm` service. Supply the license through your secret store or Compose environment

```yaml title="docker-compose.yml (service fragment)"
services:
  litellm:
    environment:
      LITELLM_ENABLE_ADMIN_MCP: "true"
      LITELLM_LICENSE: ${LITELLM_LICENSE}
      PROXY_BASE_URL: https://gateway.example.com
```

Recreate the service:

```bash
docker compose up -d litellm
```

Route `/admin/mcp` to the container's existing port, default `4000`. Use the shared LiteLLM image in proxy mode

</TabItem>
<TabItem value="componentized" label="Componentized (Helm)">

For the [`helm/litellm` chart](https://github.com/BerriAI/litellm/tree/main/litellm/deploy/helm/litellm), merge these entries into `backend.extraEnv`. Reuse existing license and public-URL entries to avoid duplicates

```yaml title="values.yaml (componentized chart fragment)"
backend:
  extraEnv:
    - name: LITELLM_ENABLE_ADMIN_MCP
      value: "true"
    - name: LITELLM_LICENSE
      valueFrom:
        secretKeyRef:
          name: litellm-enterprise
          key: license
    - name: PROXY_BASE_URL
      value: https://gateway.example.com
```

Replace `litellm-enterprise` and `license` with your existing Secret name and key, then apply your Helm upgrade

The chart's ingress routes `/admin/mcp` to the backend. For custom ingress, use the backend service port, default `4001`, and preserve the path and `Authorization` header. The gateway component does not serve this endpoint. With `monolith.enabled: true`, put the same environment entries under `gateway.extraEnv` and route to the monolith Service on port `4000`

</TabItem>
</Tabs>

<details>
<summary>Public URL and startup settings</summary>

Set `PROXY_BASE_URL` to your public HTTPS origin for Host and Origin checks. For a separate MCP hostname, set `LITELLM_MCP_PUBLIC_URL=https://admin-mcp.example.com` and connect to `https://admin-mcp.example.com/admin/mcp`

Opting in with an invalid license or enable-flag value fails startup. To disable MCP, set `LITELLM_ENABLE_ADMIN_MCP=false` and restart the serving container

</details>

## 2. Connect a client {#connect-a-client}

For non-admin access, upgrade to a gateway build containing [LiteLLM #55591](https://github.com/BerriAI/litellm/pull/55591). It bundles the connector. If embedded MCP is already enabled, keep your existing `/admin/mcp` URL. Send your own [virtual key](./virtual_keys.md) or [gateway JWT](./jwt_user_team_auth.md) as the bearer credential. Keep the master key on the server.

Embedded MCP filters tool discovery by the caller's route permissions. Each tool call uses the same credential so the management API can check the specific resource. For example, a team admin can discover `get_team` and read their own team. Requesting another team's details returns a tool error. Non-admin results are returned inline.

If the gateway maps JWTs to virtual keys, create the [JWT mapping](./jwt_key_mapping.md) before connecting. Embedded discovery is read-only and rejects an unmapped JWT. Custom authentication, OAuth2 introspection, and OAuth2 proxy authentication retain the proxy-admin requirement.

<Tabs groupId="liteadmin-enterprise-client">
<TabItem value="claude-code" label="Claude Code" default>

```bash
claude mcp add --scope user --transport http litellm-admin \
  https://gateway.example.com/admin/mcp \
  --header 'Authorization: Bearer <your-virtual-key-or-jwt>'
```

Restart Claude Code and run `/mcp`. The command stores your key in Claude's configuration and may leave it in shell history

</TabItem>
<TabItem value="codex" label="Codex">

```toml title="~/.codex/config.toml"
[mcp_servers.litellm-admin]
url = "https://gateway.example.com/admin/mcp"
bearer_token_env_var = "LITELLM_API_KEY"
```

For Codex CLI:

```bash
export LITELLM_API_KEY='<your-virtual-key-or-jwt>'
codex
```

Run `/mcp` to check the connection. For Codex desktop, make the same environment variable available to the app and restart it

</TabItem>
</Tabs>

Keep client keys out of version control. The endpoint does not provide browser OAuth login for `codex mcp login`. For Claude Desktop, use the [local MCP setup](./liteadmin_mcp.md#connect-your-client)

<details>
<summary id="native-key-authentication">Custom key headers</summary>

Send `Authorization: Bearer ...` even with `general_settings.litellm_key_header_name`. LiteLLM forwards the same key under your configured header

Keep credential headers separate from identity, transport, audit, network, and policy headers. Conflicting names fail startup

</details>

<details>
<summary id="oauth2-proxy-authentication">OAuth2 proxy authentication</summary>

With `general_settings.enable_oauth2_proxy_auth`, route requests through your authentication proxy. The original caller's direct peer must match `trusted_proxy_ranges`; the headers in `oauth2_config_mappings` select a user with the stored `proxy_admin` role

Configure the proxy to overwrite identity headers with the authenticated user's values. The connector requires a bearer, but native authentication uses the identity headers. A personal admin key does not override this mode

</details>

## 3. Verify {#verify-the-deployment}

Ask your connected client:

> Use LiteAdmin to get the details for my team with ID `<team-id>`.

Confirm that it calls an admin tool and returns your gateway's data. Use a team ID your credential can read

<details>
<summary>Check with curl</summary>

Set `LITELLM_API_KEY` to your virtual key or current JWT, then request the tool catalog:

```bash
curl --fail-with-body https://gateway.example.com/admin/mcp \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

Expect a filtered tool catalog with a valid credential and `401` with a missing or invalid bearer. A disabled endpoint or a request to the gateway component returns `404`

</details>

## Tool and response settings

<details>
<summary>Restrict tools or change response formats</summary>

Set these variables on the LiteLLM or backend container, then restart it

| Variable | Default | Options |
| --- | --- | --- |
| `LITELLM_ADMIN_READ_ONLY` | `false` | `true` restricts discovery and execution to reviewed read operations |
| `LITELLM_ADMIN_TOOLS` | The connector's reviewed operations, plus the router settings and fallback tools | Comma-separated tool names, such as `list_keys,list_teams`, or `*` for every management route; combines with read-only restrictions |
| `LITELLM_ADMIN_RESPONSE_VIEW` | `full` | `full` returns results inline; `compact` can return saved-result references |
| `LITELLM_ADMIN_SCHEMA_MODE` | `full` | `discovery` defers parameter details to `describe_admin_tool`; execution validates the full schema |

From v1.118.0 the server names each tool after its gateway route, so the tool for `/key/info` is `info_key_fn` <SinceVersion v="1.118.0" />. `LITELLM_ADMIN_TOOLS` takes the names the server lists, and it also takes the connector's names from the [operation catalog](https://github.com/BerriAI/liteadmin-mcp/blob/main/src/litellm_admin_mcp/operations.json), such as `get_key`. When both use a name, the server's own tool wins. A name that matches neither is ignored

`LITELLM_ADMIN_TOOLS=*` lists more than 500 tools. OpenAI Chat Completions takes at most 128 tools in a request, so use `*` only with a client that does not send the whole list to a model, and count the client's own tools toward that limit when you choose a list

Saved results are available only to proxy admins. Keep `full` responses for multiple workers or replicas. With `compact`, send `read_admin_result` calls to the same worker process; pod affinity alone is insufficient. Results expire and disappear on worker restart. Inspect gateway state before retrying a write

</details>

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Startup fails | Check the license, enable flag, and conflicting header names in the startup error |
| Missing MCP dependency | Use a compatible LiteLLM image containing the MCP dependency <SinceVersion v="1.106.0" /> |
| `404` | Check the image version, enable flag, and container restart. Route `/admin/mcp` unchanged to the proxy or backend |
| `401` or `403` in key mode | Check the bearer credential and its route permissions. For mapped JWTs, verify that the mapping exists |
| OAuth2 proxy authentication fails | Check the trusted direct peer, mapped identity headers, and stored user role |
| Host or Origin rejected | Match `PROXY_BASE_URL` or `LITELLM_MCP_PUBLIC_URL` to your public HTTPS origin |
| Missing tools | Check tool restrictions and the underlying management API's availability |
| Compact result unavailable | Use the same worker process or switch to `full` |
| Write times out | Inspect gateway state before retrying; the connector does not retry tool calls |

For model creation, see [Add a model deployment](./liteadmin_mcp.md#add-a-model-deployment). To run the Slack agent worker, follow [LiteAdmin Slack app setup](./liteadmin_slack.md)
