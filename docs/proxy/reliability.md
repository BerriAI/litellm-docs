---
title: "Fallbacks (Provider Failover)"
description: "Set up automatic provider failover in LiteLLM. If a model or provider fails after num_retries, fallback to another model group for high availability and reliability."
keywords:
  [
    fallbacks,
    failover,
    provider failover,
    model failover,
    automatic failover,
    high availability,
    reliability,
    retries,
    backup model,
    cross-provider failover,
  ]
sidebar_label: "Fallbacks"
---

import Image from '@theme/IdealImage';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Fallbacks (Provider Failover)

Fallbacks are how LiteLLM does automatic **failover**. If a call fails after num_retries, LiteLLM falls back to another model group, so a failing model or provider automatically fails over to a healthy backup. If you are looking for "provider failover" or "model failover", this is the page. 

- Quick Start [load balancing](./load_balancing.md)
- Quick Start [client side fallbacks](./client_side_fallbacks.md)


Fallbacks are typically done from one `model_name` to another `model_name`. 

## Quick Start 

[Try it in the router playground](/router-playground#case=fallbacks): fallbacks save a dead model group, before and after.

### 1. Setup fallbacks

Key change: 

```python
fallbacks=[{"{{openai_small}}": ["{{openai_large}}"]}]
```

<Tabs>
<TabItem value="sdk" label="SDK">

```python keep-model-ids
from litellm import Router 
router = Router(
  model_list=[
    {
      "model_name": "{{openai_small}}",
      "litellm_params": {
        "model": "azure/<your-deployment-name>",
        "api_base": "<your-azure-endpoint>",
        "api_key": "<your-azure-api-key>",
        "rpm": 6
      }
    },
    {
      "model_name": "{{openai_large}}",
      "litellm_params": {
        "model": "azure/gpt-4-ca",
        "api_base": "https://my-endpoint-canada-berri992.openai.azure.com/",
        "api_key": "<your-azure-api-key>",
        "rpm": 6
      }
    }
  ],
  fallbacks=[{"{{openai_small}}": ["{{openai_large}}"]}] # KEY CHANGE
)

```

</TabItem>
<TabItem value="proxy" label="PROXY">


```yaml keep-model-ids
model_list:
  - model_name: {{openai_small}}
    litellm_params:
      model: azure/<your-deployment-name>
      api_base: <your-azure-endpoint>
      api_key: <your-azure-api-key>
      rpm: 6      # Rate limit for this deployment: in requests per minute (rpm)
  - model_name: {{openai_large}}
    litellm_params:
      model: azure/gpt-4-ca
      api_base: https://my-endpoint-canada-berri992.openai.azure.com/
      api_key: <your-azure-api-key>
      rpm: 6

router_settings:
  fallbacks: [{"{{openai_small}}": ["{{openai_large}}"]}]
```


</TabItem>
</Tabs>


### 2. Start Proxy

```bash
litellm --config /path/to/config.yaml
```

### 3. Test Fallbacks

:::warning[Deprecated for Proxy requests]
Starting in LiteLLM Proxy v1.85.0, `mock_testing_fallbacks`, `mock_testing_context_fallbacks`, and `mock_testing_content_policy_fallbacks` are stripped from incoming Proxy requests and have no effect. These flags remain supported only for direct `litellm.Router` calls in tests.
:::

For direct `Router` tests, pass `mock_testing_fallbacks=True` to trigger fallbacks.

<Tabs>
<TabItem value="sdk" label="SDK">


```python

from litellm import Router

model_list = [{...}, {...}] # defined in Step 1.

router = Router(model_list=model_list, fallbacks=[{"bad-model": ["my-good-model"]}])

response = router.completion(
  model="bad-model",
  messages=[{"role": "user", "content": "Hey, how's it going?"}],
  mock_testing_fallbacks=True,
)
```

</TabItem>
<TabItem value="proxy" label="PROXY">

The mock-testing flags are deprecated for Proxy requests. To validate Proxy fallbacks, trigger an actual provider error in a non-production environment and send a normal request without a `mock_testing_*` flag.

</TabItem>
</Tabs>




### Explanation

Fallbacks are done in-order - `["{{openai_small}}", "{{openai_large}}", "{{anthropic}}"]`, will do `{{openai_small}}` first, then `{{openai_large}}`, etc.

You can also set [`default_fallbacks`](#default-fallbacks), in case a specific model group is misconfigured / bad.

There are 3 types of fallbacks: 
- `content_policy_fallbacks`: For litellm.ContentPolicyViolationError - LiteLLM maps content policy violation errors across providers [**See Code**](https://github.com/BerriAI/litellm/blob/89a43c872a1e3084519fb9de159bf52f5447c6c4/litellm/utils.py#L8495C27-L8495C54)
- `context_window_fallbacks`: For litellm.ContextWindowExceededErrors - LiteLLM maps context window error messages across providers [**See Code**](https://github.com/BerriAI/litellm/blob/89a43c872a1e3084519fb9de159bf52f5447c6c4/litellm/utils.py#L8469)
- `fallbacks`: For all remaining errors - e.g. litellm.RateLimitError

A fallback to a deployment on another provider, or on another API key, cannot decrypt the encrypted reasoning the failed deployment produced on earlier turns (the Responses API reasoning items a client replays with `include: ["reasoning.encrypted_content"]`, or the thinking blocks of a `/v1/messages` conversation). The fallback drops what the target cannot decrypt and keeps each Responses reasoning item's readable summary (a thinking block is dropped whole), so the fallback target reasons fresh on that turn and answers instead of failing with `invalid_encrypted_content`. This happens on every fallback: the three types above, an [order-based fallback](./load_balancing.md#how-order-based-fallback-works) between the deployments of one model group, and the fallback of a stream that broke mid-stream. There is no per-deployment switch for it. For an ordered group of two providers also turn on [`encrypted_content_affinity`](../response_api.md#when-the-originating-deployment-cannot-serve-the-turn): it marks each reasoning item with the deployment that produced it, so a turn dispatched straight to `order: 2` while `order: 1` is cooled down (no fallback, so no strip) drops the reasoning too, and the turn after a fallback keeps the reasoning of the deployment that answers it instead of paying one failed call first

## Client Side Fallbacks

To set fallbacks per request from the client or the Python SDK, see [Client-Side Fallbacks](./client_side_fallbacks.md).

## Content Policy Violation Fallback

[Try it in the router playground](/router-playground#case=content-policy-fallbacks): blocked prompts move to another provider, before and after.

Key change: 

```python
content_policy_fallbacks=[{"{{anthropic}}": ["my-fallback-model"]}]
```

<Tabs>
<TabItem value="sdk" label="SDK">

```python
from litellm import Router 

router = Router(
  model_list=[
    {
      "model_name": "{{anthropic}}",
      "litellm_params": {
        "model": "{{anthropic}}",
        "api_key": "",
        "mock_response": Exception("content filtering policy"),
      },
    },
    {
      "model_name": "my-fallback-model",
      "litellm_params": {
        "model": "{{anthropic}}",
        "api_key": "",
        "mock_response": "This works!",
      },
    },
  ],
  content_policy_fallbacks=[{"{{anthropic}}": ["my-fallback-model"]}], # KEY CHANGE
  # fallbacks=[..], # [OPTIONAL]
  # context_window_fallbacks=[..], # [OPTIONAL]
)

response = router.completion(
  model="{{anthropic}}",
  messages=[{"role": "user", "content": "Hey, how's it going?"}],
)
```
</TabItem>
<TabItem value="proxy" label="PROXY">

In your proxy config.yaml just add this line

```yaml
router_settings:
  content_policy_fallbacks: [{"{{anthropic}}": ["my-fallback-model"]}]
```

Start proxy 

```bash
litellm --config /path/to/config.yaml

# RUNNING on http://0.0.0.0:4000
```

</TabItem>
</Tabs>

### Streamed responses blocked by the provider

A provider can also block a chat completion without generating an error (the response simply ends with `finish_reason: "content_filter"`). On a streamed `/chat/completions` request, if that finish comes in prior to any output from the model then LiteLLM will run the fallback and the client will receive the stream from the fallback model rather than an empty response (same as for a request without `stream`). This requires either a `content_policy_fallbacks` entry for the requested model group or `default_fallbacks` if no `content_policy_fallbacks` are present. A general `fallbacks` entry by itself won't trigger it and neither will a request sent with `disable_fallbacks`.

A stream blocked after some text has been sent retains that text and still terminates in `content_filter` as the client has already consumed the partial output. If the fallback is itself blocked or fails prior to opening a stream then the client will get the `content_filter` ending from the blocked stream. Streams on `/v1/responses` and `/v1/messages` are not covered. Added in [PR #63004](https://github.com/BerriAI/litellm/pull/63004), coming in the next release candidate.

## Context Window Exceeded Fallback

[Try it in the router playground](/router-playground#case=context-window-fallbacks): long prompts move to a bigger model, before and after.

Key change: 

```python
context_window_fallbacks=[{"{{anthropic}}": ["my-fallback-model"]}]
```

<Tabs>
<TabItem value="sdk" label="SDK">

```python
from litellm import Router 

router = Router(
  model_list=[
    {
      "model_name": "{{anthropic}}",
      "litellm_params": {
        "model": "{{anthropic}}",
        "api_key": "",
        "mock_response": Exception("prompt is too long"),
      },
    },
    {
      "model_name": "my-fallback-model",
      "litellm_params": {
        "model": "{{anthropic}}",
        "api_key": "",
        "mock_response": "This works!",
      },
    },
  ],
  context_window_fallbacks=[{"{{anthropic}}": ["my-fallback-model"]}], # KEY CHANGE
  # fallbacks=[..], # [OPTIONAL]
  # content_policy_fallbacks=[..], # [OPTIONAL]
)

response = router.completion(
  model="{{anthropic}}",
  messages=[{"role": "user", "content": "Hey, how's it going?"}],
)
```
</TabItem>
<TabItem value="proxy" label="PROXY">

In your proxy config.yaml just add this line

```yaml
router_settings:
  context_window_fallbacks: [{"{{anthropic}}": ["my-fallback-model"]}]
```

Start proxy 

```bash
litellm --config /path/to/config.yaml

# RUNNING on http://0.0.0.0:4000
```

</TabItem>
</Tabs>

## Advanced

### Retry Flex before standard-tier fallback {#flex-tier-fallbacks}

Use OpenAI Flex for work that can tolerate variable latency and capacity. When the application permits standard-tier cost, configure a separate fallback deployment for that tier. A fallback changes the deployment, but does not automatically change `service_tier`. See OpenAI's [Flex processing guide](https://platform.openai.com/docs/guides/flex-processing) for model availability and resource-unavailable errors.

In this standalone example, the client chooses `flex-workload` and each deployment sets its own tier. Replace the model with one that supports Flex in your provider account. The timeout values are examples to fit within your application's deadline:

```yaml
model_list:
  - model_name: flex-workload
    litellm_params:
      model: openai/{{openai_small}}
      api_key: os.environ/OPENAI_API_KEY
      service_tier: flex
      timeout: 120
      stream_timeout: 120
  - model_name: standard-workload
    litellm_params:
      model: openai/{{openai_small}}
      api_key: os.environ/OPENAI_API_KEY
      service_tier: default
      timeout: 60
      stream_timeout: 60

router_settings:
  num_retries: 0
  model_group_retry_policy:
    flex-workload:
      RateLimitErrorRetries: 2
  max_fallbacks: 1
  fallbacks:
    - flex-workload: [standard-workload]

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

OpenAI Flex capacity errors with HTTP `429` map to `RateLimitError`. This standalone configuration permits up to two router retries for that error in `flex-workload`, then one standard-tier fallback. Cooldowns and deployment availability can prevent a retry from reaching the provider. The router default for other errors and model groups is zero retries; the Flex policy grants its retry budget from the first failure. A request-level `num_retries: 0` disables the group retry policy; review caller, key, and existing router overrides before merging this into a shared gateway.

Configure [timeouts](./timeout.md) within the application's deadline. Allow for every permitted Flex attempt, backoff, connection setup, the standard-tier attempt, and any client retries. The shown values are per-attempt budgets, not a total request deadline. An ingress or client timeout that expires first prevents the application from benefiting from fallback.

Send the alias without a request-level `service_tier`:

```bash
curl http://localhost:4000/v1/responses \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model":"flex-workload","input":"Summarize this non-sensitive test sentence."}'
```

A request-level `service_tier: flex` takes precedence over deployment defaults and can carry through to the fallback, leaving both attempts on Flex. Keep the tier on the deployments for this pattern. This uses two model groups; it is not an automatic tier downgrade for arbitrary incoming requests. The fallback list handles general errors, so it is not restricted to Flex capacity errors. Use it only when standard-tier service is acceptable for the workload's failure cases, cost, and data policy. Grant the caller access to both aliases under [fallback model access checks](#enforce-key-model-access-on-fallbacks).

#### Validate the tier transition

Test a successful Flex request, a Flex capacity failure, and a Flex timeout. Check the tier returned by the provider where available, the retry count, final deployment, latency, and recorded cost. Use [fallback metadata in spend logs](#track-fallbacks-in-spend-logs) to distinguish the primary and final model groups. Then make the standard-tier target fail and confirm that the client receives an error after the configured attempts, rather than an unbounded retry loop.

Repeat with streaming and measure time to first content as well as total duration. Do not assume a fallback can transparently restart a response after the client has consumed partial output. If standard-tier cost is prohibited, omit this fallback and let the application queue or retry the Flex work within its own deadline. Coordinate [alert routing](./alerting.md#route-actionable-alerts) so expected Flex latency does not drown out gateway failures.

### Fallbacks + Retries + Timeouts + Cooldowns

[Try it in the router playground](/router-playground#case=timeout-fallback): timeouts, retries and fallbacks together, before and after.

To set fallbacks, just do: 

```
litellm_settings:
  fallbacks: [{"zephyr-beta": ["{{openai_small}}"]}] 
```

**Covers all errors (429, 500, etc.)** with the caveat that a file, batch, video, character, or container create which the provider may already have is never retried, and file and batch creates will never fall back to another model group. See [Creates that time out are sent once](#creates-that-time-out-are-sent-once).

**Set via config**
```yaml
model_list:
  - model_name: zephyr-beta
    litellm_params:
        model: huggingface/HuggingFaceH4/zephyr-7b-beta
        api_base: http://0.0.0.0:8001
  - model_name: zephyr-beta
    litellm_params:
        model: huggingface/HuggingFaceH4/zephyr-7b-beta
        api_base: http://0.0.0.0:8002
  - model_name: zephyr-beta
    litellm_params:
        model: huggingface/HuggingFaceH4/zephyr-7b-beta
        api_base: http://0.0.0.0:8003
  - model_name: {{openai_small}}
    litellm_params:
        model: {{openai_small}}
        api_key: <my-openai-key>
  - model_name: {{openai_large}}
    litellm_params:
        model: {{openai_large}}
        api_key: <my-openai-key>

litellm_settings:
  num_retries: 3 # retry call 3 times on each model_name (e.g. zephyr-beta)
  request_timeout: 10 # raise Timeout error if call takes longer than 10s. Sets litellm.request_timeout 
  fallbacks: [{"zephyr-beta": ["{{openai_small}}"]}] # fallback to {{openai_small}} if call fails num_retries 

router_settings:
  allowed_fails: 3 # cooldown a deployment once it fails more than 3 calls within cooldown_time
  cooldown_time: 30 # (in seconds) how long a deployment stays in cooldown
```

### Creates that time out are sent once

<SinceVersion v="1.113.0" />

Sending a chat completion twice will cost you a second answer. Sending a create twice, however, could result in two billed copies at the provider. So if a create fails in a way that would mean the provider may already have it, LiteLLM will just send it once. That covers `POST /v1/files` and `POST /v1/batches`, plus video creates on `POST /v1/videos` and its remix, edit, extension, and character paths, and `POST /v1/containers` <SinceVersion v="1.116.0" /> (first in `v1.116.0-rc.1`). All other creates (including image generation) are still retried after a timeout. For one of these creates LiteLLM will skip `num_retries`, `retry_policy`, the [order-based fallback](./load_balancing.md#how-order-based-fallback-works) to the next `order`, and [weighted failover](../routing.md#weighted-failover). A video or container create will also skip `fallbacks`. File and batch creates will never fall back to another model group at all.

The provider may already have created the item when LiteLLM timed out waiting for a response, when the connection dropped after the request was sent out, or when the provider returned a 504 without `x-should-retry: true`, or a 408 or 5xx with `x-should-retry: false`. If the provider returns a 200 for a file or batch create and LiteLLM can't parse it then it will still send it again with no header or note. LiteLLM will still retry and fall back as normal when the failure doesn't suggest that the provider made the create (e.g. refused connection, connect timeout, 429, 500, 502, or 503). On OpenAI and Azure the deployment will only re-send a file or batch create with `max_retries` if the failure was one that never reached the provider (e.g. refused connection, connect timeout) or if the response contains `x-should-retry: true` or, in the absence of that header, a 408, 409, 429, or 5xx other than 504.

With `enable_loadbalancing_on_batch_endpoints` on, a batch file whose rows name a model group is uploaded to every healthy deployment at the group's lowest `order`. Once any one of them has made the file the router won't send the upload to the group again even if another deployment answers 429.

The proxy returns the error with an `x-should-retry: false` header (which the OpenAI SDKs interpret as "do not retry") and then adds a note to `error.message` that the provider may have already created it. LiteLLM never got the new object's id back so you need to check whether the first create actually went through before you send it again. [Creates that may already exist](./error_reference.md#creates-that-may-already-exist) has a list of each note and where to look.

LiteLLM can't stop your own client sending the create again. The OpenAI SDKs will resend a request where their own timeout expires before the proxy has a chance to respond and will also resend one that gets a 504 without the header from a load balancer in front of the proxy. So either give the client a longer timeout than the proxy has, or set `max_retries=0` on the client for creates.

In the Python SDK the `litellm.Router`, `litellm.acreate_file`, and `litellm.acreate_batch` on OpenAI and Azure all send a create once in the same way, with only the proxy adding the header and the note.

### Fallback to Specific Model ID

If all models in a group are in cooldown (e.g. rate limited), LiteLLM will fallback to the model with the specific model ID.

This skips any cooldown check for the fallback model.

1. Specify the model ID in `model_info`
```yaml keep-model-ids
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: openai/{{openai_large}}
    model_info:
      id: my-specific-model-id # KEY CHANGE
  - model_name: {{openai_large}}
    litellm_params:
      model: azure/chatgpt-v-2
      api_base: os.environ/AZURE_API_BASE
      api_key: os.environ/AZURE_API_KEY
  - model_name: anthropic-claude
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY
```

**Note:** This will only fallback to the model with the specific model ID. If you want to fallback to another model group, you can set `fallbacks=[{"{{openai_large}}": ["anthropic-claude"]}]`

2. Set fallbacks in config

```yaml
litellm_settings:
  fallbacks: [{"{{openai_large}}": ["my-specific-model-id"]}]
```

3. Test it while the primary deployment is unavailable.

```bash
curl -X POST 'http://0.0.0.0:4000/chat/completions' \
-H 'Content-Type: application/json' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-d '{
  "model": "{{openai_large}}",
  "messages": [
    {
      "role": "user",
      "content": "ping"
    }
  ]
}'
```

Validate it works, by checking the response header `x-litellm-model-id`

```bash
x-litellm-model-id: my-specific-model-id
```

### Test Fallbacks! 

Check if your fallbacks are working as expected by triggering the relevant provider error in a non-production environment.

#### **Regular Fallbacks**

Make the primary test deployment return a retryable provider error, such as a rate-limit or server error, then send a normal request.


#### **Content Policy Fallbacks**

Use a test request that the primary provider rejects with a content-policy error.

#### **Context Window Fallbacks**

Enable pre-call checks and send a test request that exceeds the primary model's configured context window.


### Track Fallbacks in Spend Logs

Every spend log row records whether the request was served by the model group the client asked for, or by a fallback. The proxy writes two keys into the `metadata` column of `LiteLLM_SpendLogs`:

| Key | Type | Description |
|-----|------|-------------|
| `attempted_fallbacks` | int | Number of fallback attempts made. `0` means the requested model group served the request |
| `original_model_group` | str | The model group the client originally requested |

For example, a request to `{{openai_small}}` that fails over to `claude-fable-5` produces a row with `model_group=claude-fable-5`, `attempted_fallbacks=1`, and `original_model_group={{openai_small}}`, so fallback-served and directly-served requests stay distinguishable after the fact:

```sql
SELECT model_group,
       metadata->>'attempted_fallbacks' AS attempted_fallbacks,
       metadata->>'original_model_group' AS original_model_group
FROM "LiteLLM_SpendLogs";
```

Both keys are set by the proxy and overwrite any client-supplied values of the same name. Rows written before this feature read `null` for both keys.

### Context error fallback precedence

After retry handling, a `ContextWindowExceededError` uses the `context_window_fallbacks` chain that matches the requested model group. A matching chain takes priority over later `order` levels and generic `fallbacks`. The same lookup supports wildcard fallback keys.

If no context window rule matches, the router tries the remaining `order` levels in the group, then its generic `fallbacks`. A context window rule for another group does not disable these routes. If a matching context window chain is exhausted, the request returns an error rather than continuing through the original group's order or generic fallback chain. Include every desired backup in the matching context chain.

| Configuration for the requested group | Recovery after a context error |
| --- | --- |
| Matching `context_window_fallbacks` rule | Use that chain before later orders or generic fallbacks |
| No matching rule, with later `order` levels | Try later orders, then generic fallbacks |
| No matching rule or later orders | Try generic fallbacks |
| Context window rule for another group only | Follow this group's order and generic fallback settings |

For example, both deployments named `chat` belong to one group. The second deployment is an ordered backup. The `other` group has its own context fallback, which does not affect requests to `chat`.

```yaml
model_list:
  - model_name: chat
    litellm_params:
      model: openai/{{openai_small}}
      api_key: os.environ/OPENAI_API_KEY
      order: 1
  - model_name: chat
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY
      order: 2
  - model_name: other
    litellm_params:
      model: openai/{{openai_small}}
      api_key: os.environ/OPENAI_API_KEY
  - model_name: large-context
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY
router_settings:
  context_window_fallbacks:
    - other: [large-context]
```

If the first `chat` deployment returns a context window error, the router tries its `order: 2` deployment. Adding `- chat: [large-context]` under `context_window_fallbacks` instead sends that error directly to `large-context` after retry handling.

Sibling retries, order failover and cross-group fallbacks are all distinct operations. A sibling retry will pick another eligible deployment in the same group at the same order level, within the retry budget. `num_retries: 0` will disable sibling retries without disabling order or cross-group failover. A retry policy which sets `BadRequestErrorRetries` or `DefaultRetries` will take responsibility for the sibling retries (unless the request itself has `num_retries: 0`). Order failover will move to the next order. A context window fallback will change groups. `enable_weighted_failover` is still excluded for context window and content policy errors.

These rules apply to errors LiteLLM classifies as `ContextWindowExceededError`, including provider refusals. `enable_pre_call_checks` additionally checks declared input limits before contacting the provider. The existing `max_fallbacks` limit still bounds the chain. A fallback deployment must still accept the prompt and pass access, health, and other routing checks.

#### Retry the group before falling back

<SinceVersion v="1.113.0" />

With `enable_pre_call_checks: true` a context window error from the provider is retried on another deployment in the same group first. Those retries are counted against `num_retries` and happen before the later `order` levels and generic `fallbacks`. This is useful where a deployment's `max_input_tokens` is larger than the provider account will allow so the pre-call check will allow the prompt through and the provider will then reject it.

The retry will skip every deployment that serves the refused model (all of them refuse the same prompt). Later `order` levels are not filtered in this way so an `order: 2` deployment of the refused model will still get the prompt. A deployment of that model will still be attempted if its own `max_input_tokens` is greater than the refused deployment's. The router will read the model from `model_info.base_model`, otherwise from `model` and will read the Bedrock region profiles (e.g. `us.`) as their base model. Two Azure deployments of the same model will both need the same `base_model` in order to be skipped together. A matching `context_window_fallbacks` rule will still take precedence over the retry and a call to one deployment id will not be retried. If the retries all fail then the request will return the first context window error.

The group's `model_group_retry_policy` entry, else the router's `retry_policy`, takes over these rules for context window errors when it sets `BadRequestErrorRetries` or `DefaultRetries`. Its retries also run without `enable_pre_call_checks`, prior to a matching `context_window_fallbacks` rule and on a call to one deployment id and can land on another deployment of the refused model or on the same one. If they all fail then the router proceeds from the error of the last retry as it would on any other failure. A matching `context_window_fallbacks` rule will still serve a prompt whose last retry also hit the context window, whereas a 401 or 429 from the last retry will skip that rule and go to the group's later `order` levels and the generic `fallbacks`, or back to the caller if it has none. A count of 0 (`BadRequestErrorRetries: 0`, or `DefaultRetries: 0` with `BadRequestErrorRetries` unset) will turn off all of these retries (the retry onto another model included) and so will a request that sends `num_retries: 0`.

In this example the Bedrock deployment declares a 1M window but the account will accept fewer input tokens.

```yaml
model_list:
  - model_name: long-prompt
    litellm_params:
      model: bedrock/us.anthropic.{{anthropic}}
    model_info:
      max_input_tokens: 1000000
  - model_name: long-prompt
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY
router_settings:
  enable_pre_call_checks: true
  num_retries: 2
```

```bash
curl -i http://0.0.0.0:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d @long_prompt.json
```

When the router selects the Bedrock deployment for a prompt which is longer than the account will accept, Bedrock returns a 400 with "prompt is too long". The router then forwards the prompt to the OpenAI deployment and the proxy returns a 200 with `x-litellm-attempted-retries: 1`. Without `enable_pre_call_checks` the 400 goes back to the caller or to the group's generic `fallbacks` if they have that.

### Context Window Fallbacks (Pre-Call Checks + Fallbacks)

**Before call is made** check if a call is within model context window with  **`enable_pre_call_checks: true`**.

[**See Code**](https://github.com/BerriAI/litellm/blob/c9e6b05cfb20dfb17272218e2555d6b496c47f6f/litellm/router.py#L2163)

:::important
**`enable_pre_call_checks` is required** for context-window enforcement. Without it, requests are sent to the provider regardless of input token count. Set `enable_pre_call_checks: true` in `router_settings` in your config.
:::

#### Custom max_input_tokens per deployment

You can override the default context limit for a deployment by setting `max_input_tokens` in `model_info`. This is useful for testing, rate-limiting long prompts, or enforcing stricter limits than the provider's default.

**Both** of the following are required:

1. **`router_settings.enable_pre_call_checks: true`** — enables pre-call checks
2. **`model_info.max_input_tokens`** on the deployment, which overrides the limit for that model

```yaml
router_settings:
  enable_pre_call_checks: true  # Required for enforcement

model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY
    model_info:
      max_input_tokens: 10  # Override: reject prompts > 10 tokens
```

If a request exceeds the limit, LiteLLM raises `ContextWindowExceededError` with details like `Model={{openai_large}}, Max Input Tokens=10, Got=306`.

**1. Setup config**

For azure deployments, set the base model. Pick the base model from [this list](https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json), all the azure models start with azure/.


<Tabs>
<TabItem value="same-group" label="Same Group">

Filter instances of a model (e.g. gpt-5.4-mini) with smaller context windows

The model ids in this example are illustrative and kept for their context window sizes.

```yaml keep-model-ids
router_settings:
  enable_pre_call_checks: true # 1. Enable pre-call checks

model_list:
  - model_name: gpt-5.4-mini
    litellm_params:
      model: azure/chatgpt-v-2
      api_base: os.environ/AZURE_API_BASE
      api_key: os.environ/AZURE_API_KEY
      api_version: "2023-07-01-preview"
    model_info:
      base_model: azure/gpt-4.1 # 2. (azure-only) SET BASE MODEL

  - model_name: gpt-5.4-mini
    litellm_params:
      model: gpt-5.4-mini
      api_key: os.environ/OPENAI_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

**2. Start proxy**

```bash
export LITELLM_MASTER_KEY="sk-$(openssl rand -hex 32)"
printf 'Local proxy key: %s\n' "$LITELLM_MASTER_KEY"
litellm --config /path/to/config.yaml

# RUNNING on http://0.0.0.0:4000
```

**3. Test it!**

The test prompt is about 320,000 tokens, so the Azure deployment needs a tokens-per-minute quota above that. A deployment with a lower quota is rate limited, and the proxy then reports a context window error instead of the rate limit.

In another terminal, set `LITELLM_API_KEY` to the key printed above, then run:

```python keep-model-ids
import os
import openai
client = openai.OpenAI(
    api_key=os.environ["LITELLM_API_KEY"],
    base_url="http://0.0.0.0:4000"
)

text = "What is the meaning of 42?" * 40000

# request sent to model set on litellm proxy, `litellm --model`
response = client.chat.completions.create(
    model="gpt-5.4-mini",
    messages = [
      {"role": "system", "content": text},
      {"role": "user", "content": "Who was Alexander?"},
    ],
)

print(response)
```

</TabItem>

<TabItem value="different-group" label="Context Window Fallbacks (Different Groups)">

Fallback to larger models if current model is too small.

The model ids in this example are illustrative and kept for their context window sizes.

```yaml keep-model-ids
general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY

router_settings:
  enable_pre_call_checks: true # 1. Enable pre-call checks

model_list:
  - model_name: small-model
    litellm_params:
      model: azure/chatgpt-v-2
      api_base: os.environ/AZURE_API_BASE
      api_key: os.environ/AZURE_API_KEY
      api_version: "2023-07-01-preview"
    model_info:
      base_model: azure/gpt-4o # 2. (azure-only) SET BASE MODEL

  - model_name: large-model
    litellm_params:
      model: {{openai_large}}
      api_key: os.environ/OPENAI_API_KEY

  - model_name: claude-opus
    litellm_params:
      model: claude-opus-4-6
      api_key: os.environ/ANTHROPIC_API_KEY

litellm_settings:
  context_window_fallbacks: [{"small-model": ["large-model", "claude-opus"]}]
```

**2. Start proxy**

```bash
export LITELLM_MASTER_KEY="sk-$(openssl rand -hex 32)"
printf 'Local proxy key: %s\n' "$LITELLM_MASTER_KEY"
litellm --config /path/to/config.yaml

# RUNNING on http://0.0.0.0:4000
```

**3. Test it!**

In another terminal, set `LITELLM_API_KEY` to the key printed above, then run:

```python keep-model-ids
import os
import openai
client = openai.OpenAI(
    api_key=os.environ["LITELLM_API_KEY"],
    base_url="http://0.0.0.0:4000"
)

text = "What is the meaning of 42?" * 25000

# request sent to model set on litellm proxy, `litellm --model`
response = client.chat.completions.create(
    model="small-model",
    messages = [
      {"role": "system", "content": text},
      {"role": "user", "content": "Who was Alexander?"},
    ],
)

print(response)
```

</TabItem>
</Tabs>


### Content Policy Fallbacks

Fallback across providers (e.g. from Azure OpenAI to Anthropic) if you hit content policy violation errors. 

```yaml keep-model-ids
model_list:
    - model_name: small-model
      litellm_params:
        model: azure/chatgpt-v-2
        api_base: os.environ/AZURE_API_BASE
        api_key: os.environ/AZURE_API_KEY
        api_version: "2023-07-01-preview"

    - model_name: claude-opus
      litellm_params:
        model: {{anthropic_large}}
        api_key: os.environ/ANTHROPIC_API_KEY

litellm_settings:
  content_policy_fallbacks: [{"small-model": ["claude-opus"]}]
```



### Default Fallbacks 

[Try it in the router playground](/router-playground#case=default-fallbacks): a catch-all fallback, before and after.

You can also set default_fallbacks, in case a specific model group is misconfigured / bad.


```yaml keep-model-ids
model_list:
    - model_name: small-model
      litellm_params:
        model: azure/chatgpt-v-2
        api_base: os.environ/AZURE_API_BASE
        api_key: os.environ/AZURE_API_KEY
        api_version: "2023-07-01-preview"

    - model_name: claude-opus
      litellm_params:
        model: {{anthropic_large}}
        api_key: os.environ/ANTHROPIC_API_KEY

litellm_settings:
  default_fallbacks: ["claude-opus"]
```

This will default to claude-opus in case any model fails.

A model-specific fallbacks (e.g. `{"small-model": ["claude-opus"]}`) overrides default fallback.

### EU-Region Filtering (Pre-Call Checks)

**Before call is made** check if a call is within model context window with  **`enable_pre_call_checks: true`**.

Set 'region_name' of deployment. 

**Note:** LiteLLM can automatically infer region_name for Vertex AI, Bedrock, and IBM WatsonxAI based on your litellm params. For Azure, set `litellm.enable_preview = True`.

**1. Set Config**

```yaml keep-model-ids
router_settings:
  enable_pre_call_checks: true # 1. Enable pre-call checks

model_list:
- model_name: {{openai_small}}
  litellm_params:
    model: azure/chatgpt-v-2
    api_base: os.environ/AZURE_API_BASE
    api_key: os.environ/AZURE_API_KEY
    api_version: "2023-07-01-preview"
    region_name: "eu" # SET EU-REGION

- model_name: {{openai_small}}
  litellm_params:
    model: {{openai_small}}
    api_key: os.environ/OPENAI_API_KEY

- model_name: {{gemini_flash}}
  litellm_params:
    model: vertex_ai/{{gemini_flash}}
    vertex_project: adroit-crow-1234
    vertex_location: us-east1 # AUTOMATICALLY INFERS 'region_name'
```

**2. Start proxy**

```bash
litellm --config /path/to/config.yaml

# RUNNING on http://0.0.0.0:4000
```

**3. Test it!**

```python
import openai
client = openai.OpenAI(
    api_key="anything",
    base_url="http://0.0.0.0:4000"
)

# request sent to model set on litellm proxy, `litellm --model`
response = client.chat.completions.with_raw_response.create(
    model="{{openai_small}}",
    messages = [{"role": "user", "content": "Who was Alexander?"}]
)

print(response)

print(response.headers.get('x-litellm-model-api-base'))
```

### Vision Capability Filtering (Image Requests)

**Before call is made** LiteLLM removes deployments declared text-only from the candidates for a request that carries an image, meaning a `/v1/chat/completions` call with an `image_url` content part, a `/v1/responses` call with an `input_image` item, or a `/v1/messages` call with an `image` block. This runs on by default under every routing strategy and does not need `enable_pre_call_checks: true`.

A deployment is text-only when `model_info.supports_vision: false` is set, or when that key is unset and the model catalog says `supports_vision: false` for `model_info.base_model`, then `litellm_params.base_model`, then the model name. A deployment with no declaration and no catalog entry stays eligible, so declare `supports_vision: false` on custom text-only deployments. When every deployment in the group is text-only nothing is removed and the provider's own error is returned, which keeps the earlier behavior for groups that only ever served text. The `x-litellm-model-id` response header names the deployment that served, or failed, the request.

**1. Set Config**

The Bedrock gpt-oss deployment below needs no declaration because the model catalog already marks it text-only. The custom deployment does.

```yaml
model_list:
  - model_name: mixed
    litellm_params:
      model: openai/gpt-5.6
      api_key: os.environ/OPENAI_API_KEY
  - model_name: mixed
    litellm_params:
      model: bedrock/openai.gpt-oss-120b-1:0
      aws_region_name: us-east-1
  - model_name: mixed
    litellm_params:
      model: hosted_vllm/my-text-only-model
      api_base: os.environ/TEXT_API_BASE
    model_info:
      supports_vision: false

router_settings:
  routing_strategy: latency-based-routing
```

**2. Test it**

```bash
curl -i http://0.0.0.0:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "mixed",
    "messages": [{"role": "user", "content": [
      {"type": "text", "text": "What is in this image?"},
      {"type": "image_url", "image_url": {"url": "data:image/png;base64,iVBORw0KGgo="}}
    ]}]
  }'
```

The `x-litellm-model-id` header names the `openai/gpt-5.6` deployment every time, while a plain text request can still land on any of the three.

### Setting Fallbacks for Wildcard Models

You can set fallbacks for wildcard models (e.g. `azure/*`) in your config file.

1. Setup config
```yaml
model_list:
  - model_name: "{{openai_large}}"
    litellm_params:
      model: "openai/{{openai_large}}"
      api_key: os.environ/OPENAI_API_KEY
  - model_name: "azure/*"
    litellm_params:
      model: "azure/*"
      api_key: os.environ/AZURE_API_KEY
      api_base: os.environ/AZURE_API_BASE

litellm_settings:
  fallbacks: [{"{{openai_large}}": ["azure/{{openai_large}}"]}]
```

2. Start Proxy
```bash
litellm --config /path/to/config.yaml
```

3. Test it while the primary deployment is unavailable.

```bash
curl -L -X POST 'http://0.0.0.0:4000/v1/chat/completions' \
-H 'Content-Type: application/json' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-d '{
    "model": "{{openai_large}}",
    "messages": [
      {
        "role": "user",
        "content": [    
          {
            "type": "text",
            "text": "what color is red"
          }
        ]
      }
    ],
    "max_tokens": 300
}'
```

#### Provider-prefixed fallback keys for bare model names

A request for a bare model name such as `{{anthropic}}`, the form Claude Code sends, is served by the `anthropic/*` deployment, and the fallback lookup matches it against a key written the way that wildcard is, `anthropic/{{anthropic}}`. LiteLLM infers the provider the same way routing does and only tries this when some fallback key ends in `/<model name>`, so an alias that resolves to no provider still falls through to `*`. Precedence is the exact key first, then the sibling key (the `<provider>/<model>` spelling of a bare name, or the bare spelling of a prefixed name), then `*`, and the same lookup serves `fallbacks`, `context_window_fallbacks`, and `content_policy_fallbacks`. A matched chain is terminal: once the `anthropic/{{anthropic}}` chain is chosen, `*` is not tried after its targets fail, so list the `*` targets at the end of that chain when they should run too. Added in [PR #43062](https://github.com/BerriAI/litellm/pull/43062), coming to the next release candidate

```yaml
model_list:
  - model_name: "anthropic/*"
    litellm_params:
      model: "anthropic/*"
      api_key: os.environ/ANTHROPIC_API_KEY
  - model_name: "openai/{{openai_large}}"
    litellm_params:
      model: "openai/{{openai_large}}"
      api_key: os.environ/OPENAI_API_KEY
  - model_name: "{{openai_small}}"
    litellm_params:
      model: "openai/{{openai_small}}"
      api_key: os.environ/OPENAI_API_KEY

litellm_settings:
  fallbacks:
    - {"anthropic/{{anthropic}}": ["openai/{{openai_large}}", "{{openai_small}}"]}
    - {"*": ["{{openai_small}}"]}
```

A request for `{{anthropic}}` that fails on `anthropic/*` is retried on `openai/{{openai_large}}` and then on `{{openai_small}}`, while a request for any other bare name without a key of its own goes straight to `*`

### Enforce Key Model Access on Fallbacks

The proxy applies the calling key's, team's and project's model access checks to every fallback target before it is tried, so a fallback never serves a model the caller could not call directly. Targets the caller may not use are skipped. When no authorized target remains, the caller gets the primary model's own error. Keys that are allowed to call the fallback model keep falling back as before, and the check covers `fallbacks`, `context_window_fallbacks`, `content_policy_fallbacks` and `default_fallbacks`.

```yaml keep-model-ids
model_list:
  - model_name: gpt-5.6
    litellm_params:
      model: openai/gpt-5.6
      api_key: os.environ/OPENAI_API_KEY
    model_info:
      access_groups: ["openai-only"]
  - model_name: {{anthropic}}
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY

router_settings:
  fallbacks:
    - gpt-5.6: ["{{anthropic}}"]

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

A key created with `"models": ["openai-only"]` can call `gpt-5.6` but not `{{anthropic}}`. A failing `gpt-5.6` request from that key returns the OpenAI error instead of a `{{anthropic}}` completion, and the response carries no `x-litellm-attempted-fallbacks` header. A key created with `"models": ["openai-only", "{{anthropic}}"]` still falls back.

Requests that carry no virtual key, such as the proxy's own health checks, are never restricted. If the access lookup itself fails, the fallback is skipped rather than allowed.

Set `general_settings.enforce_fallback_model_access: false` to skip this check, so every configured fallback runs whatever the caller's model access. Fallbacks of a search request are still checked against the key's, team's and user's search tool grants.

```yaml
general_settings:
  enforce_fallback_model_access: false
```

:::warning

Earlier releases ran a fallback even when the caller could not call the fallback model. If your deployment relies on that, grant the callers access to the fallback models or set `enforce_fallback_model_access: false`. Otherwise those requests return the primary model's error after you upgrade.

:::

### Enforce Budget on Fallbacks

Budget is checked once, when the request is authenticated, against the model the caller asked for. The fallback target is picked afterwards, so on its own that check cannot see the model that actually bills. This matters most when the primary model is priced at zero: a zero-cost model is exempt from budget checks entirely, so without a second check a request for it is admitted, falls back to the paid model, and bills in full with no cap applied.

The proxy re-checks the calling key's and user's budget against every fallback target before it is tried, so this needs no configuration. Over-budget targets are skipped. When no affordable target remains, the caller gets the primary model's own error. The primary attempt itself is never blocked, so a zero-cost model keeps working at the cap, and a zero-cost fallback target is always allowed. The check covers `fallbacks`, `context_window_fallbacks`, `content_policy_fallbacks` and `default_fallbacks`.

This fallback check covers the key's overall `max_budget`, the user's overall `max_budget` where it covers the key, and team-member per-model caps, plus organization, project and tag per-model caps <SinceVersion v="1.114.0-rc.1" />. It does not re-check team or team-member overall budgets, end-user/org/global budgets, ordinary key/user/team `model_max_budget`, or the key's rolling `budget_limits`. It reads spend without reserving funds, so concurrent fallbacks can cross the cap. Do not treat an original model alias's budget as one enforced cap across all fallback groups; see [alias reporting and budgets](./cost_tracking.md#track-a-public-model-alias).

```yaml keep-model-ids
model_list:
  - model_name: free-model
    litellm_params:
      model: ollama/llama2
      api_base: http://localhost:11434
      input_cost_per_token: 0
      output_cost_per_token: 0
    model_info:
      input_cost_per_token: 0
      output_cost_per_token: 0
  - model_name: {{anthropic}}
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY

router_settings:
  fallbacks:
    - free-model: ["{{anthropic}}"]

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

A user whose spend has passed their `max_budget` can still call `free-model` and pay nothing. Once `free-model` fails, that user gets the `free-model` error instead of a billed `{{anthropic}}` completion, and the response carries no `x-litellm-attempted-fallbacks` header. A user still under budget keeps falling back to `{{anthropic}}` as before.

To turn this off and let fallbacks run whatever the caller's budget, set `enforce_fallback_budget: false`:

```yaml
general_settings:
  enforce_fallback_budget: false
```

A team key does not inherit the key owner's personal `max_budget` unless `general_settings.apply_user_budget_to_team_keys` is set, matching how personal budgets are enforced elsewhere. Requests that carry no virtual key, such as the proxy's own health checks, are never restricted. If the spend lookup itself fails, the fallback is skipped rather than allowed.

### Disable Fallbacks (Per Request/Key)


<Tabs>

<TabItem value="request" label="Per Request">

You can disable fallbacks per request by setting `disable_fallbacks: true` in your request body.

```bash
curl -L -X POST 'http://0.0.0.0:4000/v1/chat/completions' \
-H 'Content-Type: application/json' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-d '{
    "messages": [
        {
            "role": "user",
            "content": "List 5 important events in the XIX century"
        }
    ],
    "model": "{{openai_small}}",
    "disable_fallbacks": true
}'
```

</TabItem>

<TabItem value="key" label="Per Key">

You can disable fallbacks per key by setting `disable_fallbacks: true` in your key metadata.

```bash
curl -L -X POST 'http://0.0.0.0:4000/key/generate' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-H 'Content-Type: application/json' \
-d '{
    "metadata": {
        "disable_fallbacks": true
    }
}'
```

</TabItem>
</Tabs>

Both forms cover every fallback the proxy would otherwise make for that request, the mid-stream one included: when the chosen deployment's stream fails before its first chunk on `/chat/completions`, `/v1/messages`, or `/v1/responses`, the request returns that deployment's own error instead of a fallback deployment's response
