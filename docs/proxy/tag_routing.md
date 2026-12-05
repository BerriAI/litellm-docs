---
sidebar_label: "Tag Routing"
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Tag Based Routing

## Quick Start

### 1. Define tags on config.yaml

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: openai/fake
      api_key: fake-key
      api_base: https://exampleopenaiendpoint-production.up.railway.app/
      tags: ["free"] # Key Change
  - model_name: {{openai_large}}
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY
      tags: ["paid"] # Key Change
  - model_name: {{openai_large}}
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY
      api_base: https://exampleopenaiendpoint-production.up.railway.app/
      tags: ["default"] # OPTIONAL - All untagged requests will get routed to this

router_settings:
  enable_tag_filtering: True # Key Change

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

### 2. Make Request with `tags=["free"]`

```bash
curl -i http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "{{openai_large}}",
    "messages": [
      {"role": "user", "content": "Hello, Claude gm!"}
    ],
    "tags": ["free"]
  }'
```

**Response:**

```json
{
  "id": "chatcmpl-33c534e3d70148218e2d62496b81270b",
  "choices": [
    {
      "finish_reason": "stop",
      "index": 0,
      "message": {
        "content": "\n\nHello there, how may I assist you today?",
        "role": "assistant"
      }
    }
  ],
  "model": "{{openai_large}}",
  "object": "chat.completion",
  "usage": {"completion_tokens": 12, "prompt_tokens": 9, "total_tokens": 21}
}
```

### 3. Make Request with `tags=["paid"]`

```bash
curl -i http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "{{openai_large}}",
    "messages": [
      {"role": "user", "content": "Hello, Claude gm!"}
    ],
    "tags": ["paid"]
  }'
```

**Response:**

```json
{
  "id": "chatcmpl-9maCcqQYTqdJrtvfakIawMOIUbEZx",
  "choices": [
    {
      "finish_reason": "stop",
      "index": 0,
      "message": {
        "content": "Good morning! How can I assist you today?",
        "role": "assistant"
      }
    }
  ],
  "model": "{{openai_large}}",
  "object": "chat.completion",
  "usage": {"completion_tokens": 10, "prompt_tokens": 12, "total_tokens": 22}
}
```

## Calling via Request Header

```bash
curl -L -X POST 'http://0.0.0.0:4000/v1/chat/completions' \
-H 'Content-Type: application/json' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-H 'x-litellm-tags: free,my-custom-tag' \
-d '{
  "model": "{{openai_large}}",
  "messages": [
    {
      "role": "user",
      "content": "Hey, how'\''s it going?"
    }
  ]
}'
```

:::info
If a request contains both an `x-litellm-tags` header and a body `tags` list then routing will use the tags from both <SinceVersion v="1.114.0" />. On the 1.108.x LTS line this starts with the first patch release after v1.108.25. With the default `tag_filtering_match_any: true` a deployment with any of those tags will be able to serve the request and so traffic can move to the deployment that has the header tag. With `tag_filtering_match_any: false` a deployment must have all of those tags. Only a deployment with no `tags` of its own can match via its `tag_regex`. If none of the deployments in the group qualify then the request will go to the `default` deployment only if no deployment in the group has any of those tags. Otherwise it will get a 401 "Not allowed to access model due to tags configuration" unless the group has set `allow_fail_open: true` in which case it will fall back instead. To keep the body tags in control you don't include the header on those requests. See [Request Tags](./request_tags) for how the two lists are merged.
:::

## Setting Default Tags

### 1. Set default tag on yaml

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: fake-openai-endpoint
    litellm_params:
      model: openai/fake
      api_key: fake-key
      api_base: https://exampleopenaiendpoint-production.up.railway.app/
      tags: ["default"] # Key Change - All untagged requests will get routed to this
    model_info:
      id: "default-model"
```

### 2. Start proxy

```bash
$ litellm --config /path/to/config.yaml
```

### 3. Make request with no tags

```bash
curl -i http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "fake-openai-endpoint",
    "messages": [
      {"role": "user", "content": "Hello, Claude gm!"}
    ]
  }'
```

## Negation Tags (Denylist)

Prefix any `!` to **exclude** deployments that carry that exact tag. Useful if you want to exclude a particular provider or model family without having to list out all the alternatives that are allowed.

### Quick example

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "{{openai_large}}",
    "messages": [{"role": "user", "content": "Hello"}],
    "metadata": {"tags": ["!provider:anthropic"]}
  }'
```

Any deployment tagged `provider:anthropic` is removed from the candidate pool prior to routing. All other deployments are eligible.

### Config example

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: chat
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY
      tags: ["provider:anthropic"]

  - model_name: chat
    litellm_params:
      model: openai/{{openai_small}}
      api_key: os.environ/OPENAI_API_KEY
      tags: ["provider:openai"]

  - model_name: chat
    litellm_params:
      model: vertex_ai/{{gemini_flash}}
      api_key: os.environ/VERTEX_API_KEY
      tags: ["provider:vertex"]

router_settings:
  enable_tag_filtering: true

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

### Combining positive and negation tags

Use positive tags to select a tier and negation tags to exclude a provider within that tier:

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "chat",
    "messages": [{"role": "user", "content": "Hello"}],
    "metadata": {"tags": ["paid", "!provider:anthropic"]}
  }'
```

### Excluding multiple providers

Send multiple `!` tags to exclude more than one deployment group:

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "chat",
    "messages": [{"role": "user", "content": "Hello"}],
    "metadata": {"tags": ["!provider:anthropic", "!provider:openai"]}
  }'
```

Only the vertex deployment is still eligible.

### Negation with fallback chains

When the primary model group is banned, the router falls through to the configured fallback automatically:

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: primary
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY
      tags: ["provider:anthropic"]

  - model_name: fallback
    litellm_params:
      model: openai/{{openai_small}}
      api_key: os.environ/OPENAI_API_KEY
      tags: ["provider:openai"]

router_settings:
  enable_tag_filtering: true
  fallbacks:
    - {"primary": ["fallback"]}

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "primary",
    "messages": [{"role": "user", "content": "Hello"}],
    "metadata": {"tags": ["!provider:anthropic"]}
  }'
# primary is banned -> falls through to fallback (provider:openai)
```

### Negation semantics

| Behavior | Detail |
|----------|--------|
| Matching | Exact tag string match. `!provider:anthropic` removes only deployments tagged exactly `provider:anthropic` |
| No regex. | Negation tags are plain strings (not regex patterns). `!provider:(anthropic\|openai)` will only exclude a deployment that has the tag `provider:(anthropic\|openai)`. To exclude multiple providers you'd send multiple tags: `["!provider:anthropic", "!provider:openai"]`. Note: `tag_regex` in the deployment config is regex but that's operator configured and has nothing to do with the negation tags that the client supplies. |
| Ban only request | If the request contains only `!` tags and no positive tags then the base pool behaves in exactly the same way as it would for an untagged request (i.e. default tagged deployments if any, otherwise all deployments). The exclusion set is then applied to that pool. |
| All excluded | If negation tags remove every candidate, the request fails with `no_deployments_with_tag_routing` |
| Untagged deployments | Deployments with no `tags` field are never excluded by negation tags |
| Header | Negation tags work via `x-litellm-tags` header too: `-H 'x-litellm-tags: !provider:anthropic'` |

## Required Tags (AND)

Prefix any tag with `&` to make it required. A deployment must carry every `&`-prefixed tag in the request in order to be a candidate (unlike plain tags which only require one match). This is useful for combining independent constraints e.g. "must be high-reasoning and specifically from Anthropic" where plain OR tags would instead match a low-reasoning Anthropic or a high-reasoning non-Anthropic.

### Quick example

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "chat",
    "messages": [{"role": "user", "content": "Hello"}],
    "metadata": {"tags": ["&reasoning_type:high", "&provider:anthropic"]}
  }'
```

Only a deployment containing both the `reasoning_type:high` and the `provider:anthropic` is eligible.

### Config example

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: chat
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY
      tags: ["reasoning_type:high", "provider:anthropic"]

  - model_name: chat
    litellm_params:
      model: openai/{{openai_small}}
      api_key: os.environ/OPENAI_API_KEY
      tags: ["reasoning_type:high", "provider:openai"]

router_settings:
  enable_tag_filtering: true

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

### Combining required, negation, and plain tags

`!` exclusion takes precedence, then the `&` required tags further restrict the pool, and finally the plain tags apply the normal OR preference to the remainder:

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "chat",
    "messages": [{"role": "user", "content": "Hello"}],
    "metadata": {"tags": ["&reasoning_type:high", "provider:anthropic", "provider:openai", "!inference:cerebras"]}
  }'
# must be high-reasoning, AND (anthropic OR openai), AND not cerebras-hosted
```

### Required-AND semantics

| Behavior | Detail |
|----------|--------|
| Matching | Exact tag string match, same as negation tags. Not regex |
| Required only request | If the request contains only `&` tags (no plain or negation tags) then the base pool behaves in exactly the same way as it would for an untagged request: default tagged deployments if any, otherwise all deployments. The required tag filter is then applied on top of that pool |
| Regex/header preference does not dilute a required-AND request. | A required-AND-only request will always return every deployment which satisfies the required tags, even if one of those tags also happens to match an unrelated `tag_regex`/User-Agent preference. It is never narrowed down to just the regex matched deployment. |
| All eliminated | If required tags eliminate every candidate then the request fails with `no_deployments_with_tag_routing` unless the model group has opted into [`allow_fail_open`](#fail-open-fallback-allow_fail_open) |
| Header | Required tags work via `x-litellm-tags` header too: `-H 'x-litellm-tags: &reasoning_type:high'` |

## Fail-Open Fallback (`allow_fail_open`)

By default if an `!` or `&` tag removes every deployment in a model group the request will fail with `no_deployments_with_tag_routing`. To fall back to the default tagged pool instead of failing the request set `allow_fail_open: true` in `model_info` on every deployment in the group.

This is an explicit opt-in. Without it the behavior is unchanged: an unsatisfiable `!` or `&` constraint will always raise, just as negation does today.

### Config example

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: chat
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY
      tags: ["provider:anthropic"]
    model_info:
      allow_fail_open: true

  - model_name: chat
    litellm_params:
      model: openai/{{openai_small}}
      api_key: os.environ/OPENAI_API_KEY
      tags: ["provider:openai", "default"]
    model_info:
      allow_fail_open: true

router_settings:
  enable_tag_filtering: true

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

### Without `allow_fail_open`

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "chat",
    "messages": [{"role": "user", "content": "Hello"}],
    "metadata": {"tags": ["!provider:anthropic", "!provider:openai"]}
  }'
# both deployments banned, allow_fail_open unset -> fails with no_deployments_with_tag_routing
```

### With `allow_fail_open`

Using that config the same request will just fall back to the default-tagged deployment (i.e. the one it was trying to ban):

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "chat",
    "messages": [{"role": "user", "content": "Hello"}],
    "metadata": {"tags": ["!provider:openai"]}
  }'
# openai deployment banned; anthropic deployment is not "default"-tagged, so the
# pool falls back to whichever deployment IS "default"-tagged (openai here) -> the
# ban is treated as advisory rather than failing the request
```

:::warning
You can still end up with a deployment that the original request was specifically trying to exclude if you fall back to the default-tagged pool for any constraint that can be attributed to the caller. Only set `allow_fail_open` on a model group where a `!`/`&` constraint that is unacceptable to degrade on is in fact acceptable to degrade on (e.g. "it's OK to route this account's traffic to Provider X"). Don't set it on a group where the constraint is a hard compliance requirement (e.g. "you must never route this account's traffic to Provider X").

A constraint inherited at the key or team level is immune to being dropped. The proxy maintains a distinction between the tags it picks up from key/team level policy and those supplied by the request (`metadata.inherited_tags`), so `allow_fail_open` will only ever drop a constraint that the caller has provided. That is true even if the caller goes on to resubmit the exact value of the inherited tag (i.e. the value that was inherited) along with a conflicting value (a value collision). A plain old set difference couldn't distinguish between that and the caller having simply supplied a tag of their own. If dropping just the caller controlled portion still leaves nothing to route to then the request will raise rather than fall open.

This protection is provided via the proxy layer. A direct SDK `Router` call that bypasses the proxy (i.e. no `metadata.inherited_tags` set) will unconditionally fall back to the fully unconstrained default pool, exactly as has always been the case with `allow_fail_open` outside of the proxy. That's the same behavior that `allow_fail_open` has always had in that scenario.
:::

### allow_fail_open semantics

| Behavior | Detail |
|----------|--------|
| Location | `model_info.allow_fail_open` (not `litellm_params`). Set it on every deployment that shares the model group as that will give the desired behavior (the router will check any one member). |
| Default | Unset (`false`). Existing `!` negation behavior is unchanged unless a group opts in |
| Scope: | gates every case where tag routing would otherwise have failed the request: `!` or `&` tags (i.e. eliminates every deployment, plain tags that match no deployment when the group has no `default` deployment and plain tags that match no deployment whilst some deployment in the group has one of them). Any other plain tag miss goes to the `default` deployment |
| Fallback pool: | The same default-tagged pool used for untagged and ban-only requests (without re-applying the request's own `!`/`&` constraints) |
| Inherited tag protection. | Discard is based on tag provenance (`metadata.inherited_tags`, populated by the proxy from the key/team policy) rather than on the subtraction of the caller's own tags from the total. The key/team inherited constraint is therefore protected even if the caller independently submits the same value. |

## Explicit Routing Directives (`tag_routing_prefix`)

Tag based routing works by determining "is this tag actually meant for routing" by checking whether the literal tag string of some deployment happens to match. That heuristic is generally correct but there's a problem with a caller invented `&`/`!` tag which matches nothing which is treated as suspicious noise and can therefore block `allow_fail_open`'s fallback (as described above) even when the caller really did just want an honest if unsatisfiable request. Configure `router_settings.tag_routing_prefix` to allow a caller to mark certain tags as trusted, unambiguous routing instructions and that will remove the ambiguity entirely for those tags.

Any request tag that starts with the configured prefix is stripped of the prefix and then matched via the normal `!`/`&`/plain tag logic with no vocabulary check required as the caller has already explicitly stated their routing intent. Once the prefix is in place, a request tag without the prefix is simply ignored by tag routing. It's not matched, not required and not excluded. So a spend or attribution tag such as `user_id:234` can no longer cause `no_deployments_with_tag_routing`. The tags set on the key, team and project (`metadata.inherited_tags`) are the exception to this as the caller has no control over them and they will continue to route with or without the prefix.

:::caution

Configuring `tag_routing_prefix` on a proxy where the callers route with plain (unprefixed) tags (i.e. `!` and `&` tags) will stop that routing for those callers. If you turn it on then you either move the caller's routing tags to the prefix (`route:region:eu`, `route:!provider:openai`) or you put those routing tags on the key or team.

:::

### Quick example

With `tag_routing_prefix: "route:"` configured:

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "chat",
    "messages": [{"role": "user", "content": "Hello"}],
    "metadata": {"tags": ["feature:demo", "route:!provider:openai"]}
  }'
# feature:demo is untouched attribution, never meant for routing; route:!provider:openai
# is stripped to !provider:openai and matched as an explicit ban
```

### Config example

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: chat
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY
      tags: ["default", "provider:anthropic"]
    model_info:
      allow_fail_open: true

  - model_name: chat
    litellm_params:
      model: openai/{{openai_small}}
      api_key: os.environ/OPENAI_API_KEY
      tags: ["provider:openai"]

router_settings:
  enable_tag_filtering: true
  tag_routing_prefix: "route:" # opt-in: enables the prefix mechanism

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

### Prefixed tags and the unknown-tag fail-open guard

A prefixed `&`/`!` tag is considered known to the [unknown-tag fail-open guard](#fail-open-fallback-allow_fail_open) irrespective of whether any deployment's actual tags match it, as the caller has explicitly stated their intent to route.

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "chat",
    "messages": [{"role": "user", "content": "Hello"}],
    "metadata": {"tags": ["route:&provider:anthropic", "route:&custom-routing-key"]}
  }'
# custom-routing-key matches no deployment's tags, but because it is prefix-marked
# the caller has explicitly declared it a routing directive -- allow_fail_open still
# proceeds to the default-tagged pool instead of being blocked by the "does an
# invented tag hide a satisfiable answer" guard
```

### tag_routing_prefix semantics

| Behavior | Detail |
|----------|--------|
| Location | `router_settings.tag_routing_prefix`, string, default `""` |
| Default | `""`. `str.startswith("")` matches every string, so the mechanism is a full no-op until configured |
| Matching | - exact literal prefix (no delimiter is auto-appended). You must configure your own trailing delimiter (e.g. `"route:"` not `"route"`). A prefix with no delimiter can inadvertently match a completely unrelated tag which just so happens to start with those same characters. |
| Stripping order | The prefix is stripped first, before `!`/`&` parsing, so `route:!provider:x` and `route:&provider:x` both work |
| Unprefixed tags | Ignored once the prefix is configured (never matched, never required, never excluded) and never a cause of `no_deployments_with_tag_routing`. Key, team and project tags (`metadata.inherited_tags`) continue to route with or without the prefix. |
| interaction with fail-open. | A prefixed `&`/`!` tag is counted as known to `allow_fail_open`'s unknown tag guard irrespective of the deployment tag vocabulary. |

## Per-Model-Group Tag Filtering (`enable_tag_filtering`)

Set `enable_tag_filtering` in `model_info` to override `router_settings.enable_tag_filtering` for just one model group (in either direction). It's checked at the model group level: the router will look at any deployment within the requested `model_name` group and if that deployment's `model_info.enable_tag_filtering` is set, it will replace the router wide default for every request to that group. You must set it consistently on every deployment that shares that group, which is exactly the convention that `allow_fail_open` already uses.

This is important on a proxy that serves a number of disparate model groups. If you turn on `router_settings.enable_tag_filtering` globally to meet the `&`/`!` driven compliance routing of one group then you're effectively exposing all the other groups' requests to tag evaluation. The way to avoid that is to turn `model_info.enable_tag_filtering: true` on just for that one group's deployments. The other way around is equally valid: you could have one tag immune catch all/incident response model group and turn tag evaluation on for the rest of the proxy.

### Quick example

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "chat-compliance",
    "messages": [{"role": "user", "content": "Hello"}],
    "metadata": {"tags": ["&provider:anthropic"]}
  }'
# router_settings.enable_tag_filtering is false, but chat-compliance opts in via
# model_info.enable_tag_filtering: true, so the "&" constraint still applies
```

### Config example

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: chat-compliance
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY
      tags: ["provider:anthropic"]
    model_info:
      enable_tag_filtering: true # opt in for this group only

  - model_name: chat-compliance
    litellm_params:
      model: openai/{{openai_small}}
      api_key: os.environ/OPENAI_API_KEY
      tags: ["provider:openai"]
    model_info:
      enable_tag_filtering: true

  - model_name: incident-response
    litellm_params:
      model: openai/{{openai_small}}
      api_key: os.environ/OPENAI_API_KEY
    model_info:
      enable_tag_filtering: false # opt out for this group only

router_settings:
  enable_tag_filtering: false # router-wide default; chat-compliance overrides it

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

With this config `chat-compliance` checks the tags on every request even though the router wide default is off. All the other model groups (including `incident-response`) just ignore the tags and go back to plain load balanced routing. Flip the router wide default to `true` and `chat-compliance` still evaluates the tags (unaffected), `incident-response`'s explicit `enable_tag_filtering: false` keeps it out.

### enable_tag_filtering semantics

| Behavior | Detail |
|----------|--------|
| Location | `model_info.enable_tag_filtering` not `litellm_params`. Set it on every deployment of the model group. The router will check any one member. |
| Precedence: | (low to high) `router_settings.enable_tag_filtering` (router wide default), `model_info.enable_tag_filtering` if set on the requested group (this overrides the router default in either direction for that group alone), then `enable_tag_filtering` at request level from key/team settings |
| Request level escalation only. | The request level setting (set by the proxy from the key/team settings) can only turn filtering on. A request level `enable_tag_filtering=True` still wins over a group that has opted itself out via `enable_tag_filtering: false`. There is no request level way to turn filtering off once the router and the model group have already made their decision. |
| Default | Unset. The model group defers to `router_settings.enable_tag_filtering`, exactly as before this override existed |
| Scope: | applies to the entire tag filtering decision for the group (not just the `&`/`!` handling). A group with filtering disabled will ignore plain, negated and required tags in the same way. |
| Health independent | Resolved from every deployment in the model group (not just the ones that are currently healthy) so that the cooldown of a single deployment can't silently turn off (or on) the whole group's tag policy by simply removing the one deployment that has the override from rotation. |

## Regex-based tag routing (`tag_regex`)

Use `tag_regex` on a deployment to match incoming requests against their headers (e.g. `User-Agent`) without the client having to send any explicit tags. The patterns are operator configured and compiled on the server side rather than being provided by the caller.

:::warning
User-Agent is a client supplied header and can be set to any value by any caller. Use `tag_regex` for traffic classification, not for access control enforcement.

Header based routing on its own is not a security boundary. It only becomes a security boundary if there's an upstream auth layer (e.g. an API gateway or reverse proxy that does auth and rejects unauthenticated traffic before it even gets to LiteLLM). If there's no such upstream auth layer then any client can just spoof the User-Agent and get routed to a deployment that they shouldn't be.
:::

### 1. Config

```yaml showLineNumbers title="config.yaml"
model_list:
  # Claude Code traffic → dedicated deployment, matched by User-Agent
  - model_name: claude-sonnet
    litellm_params:
      model: bedrock/converse/anthropic-claude-sonnet-4-6
      aws_region_name: us-east-1
      aws_role_name: arn:aws:iam::111122223333:role/LiteLLMClaudeCode
      tag_regex:
        - "^User-Agent: claude-code\\/"   # matches claude-code/1.x, 2.x, etc.
    model_info:
      id: claude-code-deployment
  # All other traffic falls back to the default deployment
  - model_name: claude-sonnet
    litellm_params:
      model: bedrock/converse/anthropic-claude-sonnet-4-6
      aws_region_name: us-east-1
      aws_role_name: arn:aws:iam::444455556666:role/LiteLLMDefault
      tags:
        - default
    model_info:
      id: regular-deployment

router_settings:
  enable_tag_filtering: true
  tag_filtering_match_any: true

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

### 2. Verify routing

```bash
# Claude Code request (User-Agent set automatically by Claude Code)
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "User-Agent: claude-code/1.2.3" \
  -d '{"model": "claude-sonnet", "messages": [{"role": "user", "content": "hi"}]}'
# -> x-litellm-model-id: claude-code-deployment

# Any other client (no matching User-Agent) -> default deployment
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{"model": "claude-sonnet", "messages": [{"role": "user", "content": "hi"}]}'
# -> x-litellm-model-id: regular-deployment
```

### Matching semantics

| Behavior | Detail |
|----------|--------|
| Engine | Python `re.search` - patterns don't need to be anchored unless you specifically want to anchor to the start (`^`) or end (`$`) of the string. |
| Input format | Patterns are matched against `"Header-Name: value"` strings. Currently only `User-Agent` is exposed: `User-Agent: claude-code/1.2.3` |
| Logic | Always OR — any single pattern match is sufficient to select the deployment. `tag_filtering_match_any=False` only applies to plain `tags`, not to `tag_regex` |
| Invalid patterns | A pattern that fails `re.compile` is logged and simply skipped, it never causes a hard error |
| Interaction with plain tags | When a deployment has both `tags` and `tag_regex` and `tag_filtering_match_any=False` the regex path is blocked if the strict tag check has already failed. Regex cannot override a strict tag policy |
| Trusted input. | Patterns are set by the operator in config, never supplied by the caller. That's the fundamental difference to the negation tags (`!foo` in the request metadata) which are always treated as plain literals. |

### Interaction with negation tags

Negation exclusion occurs prior to `tag_regex` matching. The order is important when a deployment contains both a plain `tags` list and an `tag_regex`:

1. The router will remove any deployment whose `tags` intersects the request's excluded set.
2. `tag_regex` matching only runs on the surviving candidates.

**Case 1: negation removes a plain-tagged deployment; the `tag_regex` deployment is unaffected**

```yaml
model_list:
  - model_name: chat
    litellm_params:
      tag_regex: ["^User-Agent: claude-code\\/"]   # no plain tags
    model_info: {id: claude-code-deployment}

  - model_name: chat
    litellm_params:
      tags: ["provider:anthropic"]
    model_info: {id: anthropic-deployment}
```

```bash
curl ... -H "User-Agent: claude-code/1.2.3" \
  -d '{"model":"chat","metadata":{"tags":["!provider:anthropic"]}}'
# anthropic-deployment is excluded; claude-code-deployment is matched by User-Agent
# -> x-litellm-model-id: claude-code-deployment
```

**Case 2: negation removes the deployment that holds `tag_regex`; ban-only path fires**

If the negated tag is on the same deployment as `tag_regex` then that deployment is excluded first. There are no `tag_regex` deployments left in the candidate pool so `has_tag_filter` becomes `False`, the ban only path fires and the remaining deployments are just returned straight away.

```yaml
model_list:
  - model_name: chat
    litellm_params:
      tag_regex: ["^User-Agent: claude-code\\/"]
      tags: ["group:claude"]   # negation target is on the tag_regex deployment
    model_info: {id: claude-code-deployment}

  - model_name: chat
    litellm_params:
      tags: ["provider:openai"]
    model_info: {id: openai-deployment}
```

```bash
curl ... -H "User-Agent: claude-code/1.2.3" \
  -d '{"model":"chat","metadata":{"tags":["!group:claude"]}}'
# claude-code-deployment excluded; no tag_regex deployments remain
# ban-only path returns openai-deployment regardless of User-Agent
# -> x-litellm-model-id: openai-deployment
```

### Observability

```json
{
  "tag_routing": {
    "matched_via": "tag_regex",
    "matched_value": "^User-Agent: claude-code\\/",
    "user_agent": "claude-code/1.2.3",
    "request_tags": []
  }
}
```

## Team based tag routing (Enterprise)

### Configuration

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: fake-openai-endpoint
    litellm_params:
      model: openai/fake
      api_key: fake-key
      api_base: https://exampleopenaiendpoint-production.up.railway.app/
      tags: ["teamA"] # Key Change
    model_info:
      id: "team-a-model"
  - model_name: fake-openai-endpoint
    litellm_params:
      model: openai/fake
      api_key: fake-key
      api_base: https://exampleopenaiendpoint-production.up.railway.app/
      tags: ["teamB"] # Key Change
    model_info:
      id: "team-b-model"
  - model_name: fake-openai-endpoint
    litellm_params:
      model: openai/fake
      api_key: fake-key
      api_base: https://exampleopenaiendpoint-production.up.railway.app/
      tags: ["default"] # OPTIONAL - All untagged requests will get routed to this

router_settings:
  enable_tag_filtering: True # Key Change

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

### Create teams with tags

```bash
# Create Team A
curl -X POST http://0.0.0.0:4000/team/new \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"tags": ["teamA"]}'

# Create Team B
curl -X POST http://0.0.0.0:4000/team/new \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"tags": ["teamB"]}'
```

### Generate keys for team members

```bash
# Generate key for Team A
curl -X POST http://0.0.0.0:4000/key/generate \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"team_id": "team_a_id_here"}'

# Generate key for Team B
curl -X POST http://0.0.0.0:4000/key/generate \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"team_id": "team_b_id_here"}'
```

### Verify routing

```bash
curl -i -X POST http://0.0.0.0:4000/chat/completions \
  -H "Authorization: Bearer team_a_key_here" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "fake-openai-endpoint",
    "messages": [
      {"role": "user", "content": "Hello!"}
    ]
  }'
```
