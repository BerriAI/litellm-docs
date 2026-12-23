# Call MCP tools on behalf of a user

Use on-behalf-of (OBO) authentication when an MCP server needs to know which user called a tool. The client sends a user access token to the LiteLLM gateway. LiteLLM exchanges it for a token that the MCP server accepts. The MCP server can then check the user's permissions without receiving the original token.

Choose the exchange profile that your identity provider supports.

| Identity provider | `token_exchange_profile` | How to specify the target |
| --- | --- | --- |
| [WorkOS Connect](#workos-connect) | `rfc8693` (default) | Set `upstream_resource` to the registered URI of the MCP server. |
| Other [RFC 8693](https://datatracker.ietf.org/doc/html/rfc8693) providers | `rfc8693` (default) | Set `audience`, `upstream_resource`, or both, as your provider requires. |
| [Microsoft Entra ID](#microsoft-entra-id-azure-ad) | `entra_obo` | Specify the target API in `scopes`. |

## How it works

```mermaid
sequenceDiagram
    participant Client as MCP client
    participant Gateway as LiteLLM
    participant IdP as Identity provider
    participant Server as MCP server
    Client->>Gateway: Call a tool with the user's gateway token
    opt Cache miss
        Gateway->>IdP: Request a token for the MCP server
        IdP-->>Gateway: Return the user's MCP server token
    end
    Gateway->>Server: Call the tool with the exchanged token
    Server-->>Gateway: Return the tool result
    Gateway-->>Client: Return the tool result
```

## Configure an MCP server for OBO

Set `auth_type` to `oauth2_token_exchange` in `config.yaml`. The following example uses an RFC 8693 provider that accepts `audience`. For WorkOS, use the [WorkOS Connect configuration](#workos-connect).

```yaml title="config.yaml" showLineNumbers
mcp_servers:
  internal_tools:
    url: "https://mcp.example.com/mcp"
    transport: "http"
    auth_type: oauth2_token_exchange
    token_exchange_endpoint: "https://idp.example.com/oauth2/token"
    client_id: os.environ/MCP_CLIENT_ID
    client_secret: os.environ/MCP_CLIENT_SECRET
    audience: "api://internal-tools-mcp"
    scopes:
      - "mcp.tools.read"
      - "mcp.tools.execute"
```

### Configuration fields {#config-fields}

| Field | Required | Description |
| --- | --- | --- |
| `auth_type` | Yes | Set to `oauth2_token_exchange`. |
| `token_exchange_profile` | No | Choose `rfc8693` (default) or `entra_obo`. |
| `token_exchange_endpoint` | Yes for this example | The endpoint where LiteLLM requests the exchanged token. |
| `client_id` | Yes | The client ID of the OAuth application that represents LiteLLM. |
| `client_secret` | Yes | The client secret for that application. |
| `audience` | Depends on the provider | Sets the RFC 8693 `audience` parameter. |
| `upstream_resource` | Required for WorkOS | Sets the RFC 8693 `resource` parameter. Specify the registered URI or use `auto` to derive it from `url`. |
| `scopes` | Required for Entra | The permissions to request. LiteLLM joins the list with spaces to form the OAuth `scope` parameter. |
| `subject_token_type` | No | The type of the incoming token for RFC 8693. Defaults to `urn:ietf:params:oauth:token-type:access_token`. |
| `upstream_token_header` | No | The [header for the exchanged token](#sending-the-exchanged-token-on-a-different-header). Defaults to `Authorization`. |

For RFC 8693, LiteLLM sends both `audience` and `resource` if you configure both. If you omit `upstream_resource` or leave it blank, LiteLLM omits `resource`. With `auto`, LiteLLM removes the query string, fragment, and trailing slash from the server URL. If the registered URI includes a trailing slash, specify it explicitly.

:::note
If you already set `upstream_resource` on an RFC 8693 server, LiteLLM starts sending that value as `resource` when you upgrade to a build that supports it. Remove `upstream_resource` to keep the previous request format.
:::

### Send the exchanged token in a different header {#sending-the-exchanged-token-on-a-different-header}

By default, LiteLLM sends the exchanged token in `Authorization`. If an API gateway expects the exchanged token in a custom header, set `upstream_token_header` to that header's name. You can then use `static_headers` to send a separate credential to the MCP server.

```yaml title="config.yaml" showLineNumbers
mcp_servers:
  my_mcp_server:
    url: "https://gateway.example.com/mcp"
    auth_type: oauth2_token_exchange
    token_exchange_endpoint: "https://idp.example.com/token"
    client_id: os.environ/MCP_CLIENT_ID
    client_secret: os.environ/MCP_CLIENT_SECRET
    audience: "api://esb"
    upstream_token_header: "esb-oauth"
    static_headers:
      Authorization: "Bearer os.environ/UPSTREAM_MCP_TOKEN"
```

LiteLLM sends both headers on each request.

```
esb-oauth: Bearer <token exchanged for this user>
Authorization: Bearer <the shared token you configured>
```

If the gateway redirects the request to a different origin, LiteLLM removes the custom header before following the redirect.

## Token exchange request

If the token isn't in the cache, LiteLLM sends a form-encoded request to `token_exchange_endpoint`. The following example shows the decoded form fields for the `audience` configuration.

```http
POST /oauth2/token
Content-Type: application/x-www-form-urlencoded

grant_type=urn:ietf:params:oauth:grant-type:token-exchange
&subject_token=<caller-bearer-token>
&subject_token_type=urn:ietf:params:oauth:token-type:access_token
&client_id=<idp-client-id>
&client_secret=<idp-client-secret>
&audience=api://internal-tools-mcp
&scope=mcp.tools.read mcp.tools.execute
```

The identity provider returns an access token.

```json
{
  "access_token": "scoped-token-for-mcp-server",
  "token_type": "Bearer",
  "expires_in": 3600
}
```

LiteLLM sends the exchanged token to the MCP server.

```http
Authorization: Bearer scoped-token-for-mcp-server
```

## WorkOS Connect

:::note
Use a LiteLLM build that includes [support for the RFC 8693 `resource` parameter](https://github.com/BerriAI/litellm/pull/60736). Earlier builds omit the `resource` parameter that WorkOS requires.
:::

WorkOS issues a separate access token for each service. In this example, the client calls LiteLLM, and LiteLLM calls the `internal_tools` MCP server.

| Token | Audience (`aud`) | Where to specify the URI |
| --- | --- | --- |
| User token sent to LiteLLM | `https://litellm.example.com/mcp/internal_tools` | Set `resource` in the client's authorization request to WorkOS. |
| Exchanged token sent to the MCP server | `https://tools.example.com/mcp` | Set `upstream_resource` in the LiteLLM server configuration. |

### Set up WorkOS

1. In the same WorkOS environment, register the gateway URI and the MCP server URI as [resource indicators](https://workos.com/docs/reference/authkit/oauth-resource).
2. Enable token exchange for the environment.
3. Create a first-party, confidential [WorkOS Connect OAuth application](https://workos.com/docs/authkit/connect/oauth) for LiteLLM.
4. Set `WORKOS_CONNECT_CLIENT_ID` and `WORKOS_CONNECT_CLIENT_SECRET` in the LiteLLM environment to the application's client ID and secret. The WorkOS environment client ID and management API key can't authenticate this exchange.

### Configure LiteLLM

Add the MCP server to `config.yaml`. Replace `<your-authkit-domain>` with your AuthKit domain.

```yaml title="config.yaml" showLineNumbers
mcp_servers:
  internal_tools:
    url: "https://tools.example.com/mcp"
    transport: "http"
    auth_type: oauth2_token_exchange
    token_exchange_endpoint: "https://<your-authkit-domain>/oauth2/token"
    client_id: os.environ/WORKOS_CONNECT_CLIENT_ID
    client_secret: os.environ/WORKOS_CONNECT_CLIENT_SECRET
    upstream_resource: "https://tools.example.com/mcp"
```

LiteLLM sends `upstream_resource` as `resource` in the [WorkOS token exchange request](https://workos.com/docs/reference/workos-connect/token/token-exchange-grant). WorkOS requires this parameter even if you set `audience`.

If you use the management API, set `credentials.upstream_resource` in the body of `POST /v1/mcp/server` or `PUT /v1/mcp/server`.

### Verify the exchange

1. Sign in through the client and request a user access token for the gateway URI. WorkOS doesn't accept a client credentials token as the user's token.
2. [Call the MCP server through LiteLLM](#calling-an-obo-mcp-server). Send the user token in `Authorization` and the LiteLLM key in `x-litellm-api-key`.
3. At the MCP server, [verify the token signature and claims](https://workos.com/blog/mcp-server-call-api-on-behalf-of-user). Check the issuer, expiration, and scopes required by the tool. Verify that the claims match the values in the table.

| Claim | Expected value |
| --- | --- |
| `aud` | The MCP server URI, `https://tools.example.com/mcp`. |
| `sub` | The same user ID as in the original token. |
| `act.sub` | The client ID of LiteLLM's WorkOS Connect application. |

If you omit `scopes`, the exchanged token retains the user's scopes. To request fewer permissions, set `scopes` to a subset of the scopes the user already has.

## Microsoft Entra ID (Azure AD)

Set `token_exchange_profile` to `entra_obo` to use the Microsoft Entra on-behalf-of flow. LiteLLM sends the user's access token as the `assertion` in an RFC 7523 JWT bearer grant with `requested_token_use=on_behalf_of`. Specify the target API in `scopes`. Entra OBO ignores `upstream_resource`, `audience`, and `subject_token_type`.

```yaml title="config.yaml" showLineNumbers
mcp_servers:
  internal_tools:
    url: "https://mcp.example.com/mcp"
    transport: "http"
    auth_type: oauth2_token_exchange
    token_exchange_profile: entra_obo
    token_exchange_endpoint: "https://login.microsoftonline.com/<tenant-id>/oauth2/v2.0/token"
    client_id: os.environ/ENTRA_CLIENT_ID
    client_secret: os.environ/ENTRA_CLIENT_SECRET
    scopes:
      - "api://internal-tools-mcp/.default"
```

When LiteLLM needs a new token, it sends a form-encoded request to Entra. The example shows the decoded fields.

```http
POST /<tenant-id>/oauth2/v2.0/token
Content-Type: application/x-www-form-urlencoded

grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer
&assertion=<caller-bearer-token>
&scope=api://internal-tools-mcp/.default
&requested_token_use=on_behalf_of
&client_id=<entra-app-client-id>
&client_secret=<entra-app-client-secret>
```

The incoming token's `aud` claim must match LiteLLM's application ID in Entra. If the client has a token for another API, request a token for LiteLLM before you call the gateway.

## Call an OBO MCP server {#calling-an-obo-mcp-server}

For direct MCP calls, set `LITELLM_API_KEY` to your LiteLLM key and `USER_ACCESS_TOKEN` to the user's access token for the gateway. The following command lists the tools on `internal_tools`. If the exchange succeeds, the response contains a `tools` array.

```bash title="Direct MCP call" showLineNumbers
curl -X POST "https://litellm.example.com/mcp/internal_tools" \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -H "x-litellm-api-key: $LITELLM_API_KEY" \
  -H "Authorization: Bearer $USER_ACCESS_TOKEN" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'
```

For the Responses API, use your LiteLLM key to authenticate the request to `/v1/responses`. In the MCP tool's `headers` object, pass the LiteLLM key and the user's access token in separate headers.

```bash title="Responses API with MCP OBO" showLineNumbers
curl -X POST "https://litellm.example.com/v1/responses" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <litellm-api-key>" \
  -d '{
    "model": "{{openai_large}}",
    "input": "List the available internal tools",
    "tools": [
      {
        "type": "mcp",
        "server_label": "internal_tools",
        "server_url": "https://litellm.example.com/mcp/internal_tools",
        "require_approval": "never",
        "headers": {
          "x-litellm-api-key": "Bearer <litellm-api-key>",
          "Authorization": "Bearer <user-token>"
        }
      }
    ]
  }'
```

## Caching behavior

Each LiteLLM worker caches exchanged tokens separately. A worker can reuse a token when the incoming token, tenant, MCP server, exchange profile, client credentials, authentication method, token endpoint, and grant fields match.

For example, if you change `upstream_resource` from API A to API B, LiteLLM requests a token for B. If you switch back to A, the worker can reuse its cached token for A while it's valid. With Entra OBO, changing `upstream_resource` has no effect on the cache. Changing `scopes` requests a token for the new scope.

LiteLLM uses `expires_in` to set the cache lifetime. It subtracts a buffer so that the next call can request a new token before the cached token expires. If the response omits `expires_in` or provides an invalid value, LiteLLM uses the default cache lifetime.

## Requests without a subject token

If you call a single OBO server without a user bearer token, LiteLLM returns `401 Unauthorized`. Check the `WWW-Authenticate` response header for the bearer challenge and the URL of the protected resource metadata. LiteLLM doesn't fall back to client credentials.

For machine-to-machine access, create a separate server entry with `auth_type: oauth2` and `oauth2_flow: client_credentials`. Configure `client_id`, `client_secret`, and `token_url` on that entry.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| LiteLLM returns `401 Unauthorized` | Send the user's access token for LiteLLM in `Authorization` and the LiteLLM key in `x-litellm-api-key`. |
| WorkOS returns `invalid_request` | Check that your build sends `resource` for RFC 8693 exchanges. Set `upstream_resource` to the MCP server URI. |
| WorkOS returns `invalid_target` | Compare the URI in `upstream_resource` with the resource indicator registered in the same WorkOS environment. Check the path and trailing slash. |
| WorkOS returns `unsupported_grant_type` | Check that token exchange is enabled in your WorkOS environment. |
| WorkOS returns `invalid_scope` | Check that the user's token grants the scopes you request. |
| The MCP server receives no `Authorization` header | Check `auth_type` and whether `upstream_token_header` sends the token in a different header. |
| LiteLLM exchanges a token on every request | Check whether requests reach the same worker and use the same incoming token and target. Check the lifetime in `expires_in`. |
