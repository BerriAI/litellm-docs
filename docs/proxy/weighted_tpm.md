# [Beta] Weighted TPM Budget (Bedrock Token Burndown)

<SinceVersion v="1.117.0" />

Enforce one combined **tokens per minute** budget on a router deployment, where output tokens count at a weight you set. The budget counts `input + cache writes + weight x output`. Cache reads are left out.

Use this for Claude and other models on the Amazon Bedrock `bedrock-runtime` endpoint, where AWS counts one TPM quota per model and charges output tokens at a [burndown rate](https://docs.aws.amazon.com/bedrock/latest/userguide/quotas-token-burndown.html). For models with separate input and output quotas, such as the Bedrock Mantle endpoint, use [ITPM / OTPM](./io_token_rate_limits) instead.

:::info
This uses the same `enforce_model_rate_limits` pre-call check as [TPM/RPM enforcement](./load_balancing#enforce-model-rate-limits). A deployment that does not set `weighted_tpm` keeps its current `tpm`, `itpm`, and `otpm` behavior.
:::

## Quick Start

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: claude-sonnet
    litellm_params:
      model: bedrock/us.anthropic.claude-sonnet-5-6
      aws_region_name: us-east-1
      weighted_tpm: 10000000     # the model's TPM quota
      output_token_weight: 10    # the model's burndown rate for output tokens

router_settings:
  optional_pre_call_checks:
    - enforce_model_rate_limits
```

Start the proxy:

```bash
litellm --config /path/to/config.yaml
```

Set `weighted_tpm` to the model's TPM quota from the Service Quotas console, or a little below it. Copy `output_token_weight` from the burndown rate under **Quotas and Limits** on the model's AWS model card. LiteLLM keeps no table of AWS rates, and `output_token_weight` defaults to `1`.

`weighted_tpm` is a whole number of tokens. `output_token_weight` is a number above `0`. Both keys also work under `model_info`. Use numbers without quotes there. A quoted budget can cause model group lookups to fail. When `output_token_weight` is `0` or negative, LiteLLM logs one warning for that deployment and counts output tokens at `1`.

## How It Works

LiteLLM follows the stages AWS describes for a `bedrock-runtime` request. It reserves tokens before the upstream call and corrects the count after the response.

| Phase | What counts against `weighted_tpm` |
| --- | --- |
| **Pre-call** | Reserves the estimated input tokens plus the output reservation, both at 1x |
| **Post-call** | Replaces the reservation with `input + cache writes + output_token_weight x output` |
| **Failure** | Refunds the reservation |

LiteLLM multiplies the actual output by the weight and rounds up once per response. For example, 50 output tokens at a weight of 0.25 count as 13 tokens. The `max_tokens` reservation is never weighted, so a large `max_tokens` holds the same capacity here as it does on Bedrock while the request runs.

The output reservation is the request's `max_tokens`, `max_completion_tokens`, or `max_output_tokens`. A request without one reserves the deployment's own cap from `litellm_params` in full, since LiteLLM sends that cap to the provider. The deployment keys read are `max_tokens` and `max_completion_tokens` for chat and messages requests, and `max_output_tokens` for `/v1/responses` requests, the same keys `otpm` reads. With neither, it reserves the default described in [ITPM / OTPM pre-call admission](./io_token_rate_limits#pre-call-admission), with `weighted_tpm` in place of `otpm`. A deployment cap above `weighted_tpm` refuses every request that sends no cap of its own.

The post-call input is `prompt_tokens - cached_tokens`, which is the input tokens plus cache writes. A refund goes back to the minute that held the reservation, and usage above the reservation is charged to the minute the response finished in. A response that reports no usage keeps its reservation until the minute ends.

### Worked example

A request with `max_tokens: 32000` on a deployment with `output_token_weight: 5`, using the numbers from the AWS guide:

| Step | Tokens | Counted against `weighted_tpm` |
| --- | --- | --- |
| Pre-call reserve | `8000` estimated input, `32000` max output | `40000` |
| Response | `3000` input, `4000` cache read, `1000` cache write, `1000` output | |
| Post-call reconcile | `3000 + 1000 + 5 x 1000` | `9000` |

LiteLLM cannot know before the call which input tokens will be read from the cache, so its reservation includes them and is larger than the `36000` AWS deducts at the start. The count after the response matches AWS.

## Response Headers

When a model group has `weighted_tpm` configured, LiteLLM returns:

| Header | Description |
| --- | --- |
| `x-ratelimit-limit-weighted-tokens` | Weighted TPM budget for the model group |
| `x-ratelimit-remaining-weighted-tokens` | Remaining budget this minute |
| `x-ratelimit-reset-weighted-tokens` | Seconds until the minute window resets |

## Error Response

When the budget is exceeded before the upstream call:

```json
{
  "error": {
    "message": "Model rate limit exceeded. Weighted TPM limit=10000000, current usage=10000120",
    "type": "rate_limit_error",
    "code": 429
  }
}
```

The `current usage` in the message includes the reservation of the request that was rejected.

When a model group has several deployments, a deployment that is over its budget is handled the same way as one that is over its `itpm` or `otpm`. With [`order`](./load_balancing#deployment-ordering-priority) set on the deployments, the request moves to the next deployment. With the default shuffle, a request that lands on the full deployment gets the 429, and later requests avoid that deployment while it cools down.

## Supported Endpoints

The budget applies to `/v1/chat/completions`, `/v1/messages`, and `/v1/responses`, streaming and non-streaming.

## Using It With Other Limits

A deployment can set `weighted_tpm` together with `rpm`, `tpm`, `itpm`, or `otpm`. LiteLLM enforces every limit the deployment sets, and a request must fit all of them.

## Limitations

LiteLLM corrects the count when the response ends. Bedrock also adjusts its own count while a response is still being generated, so during a long stream LiteLLM holds the full `max_tokens` reservation for longer than Bedrock does. Set `max_tokens` close to your expected completion size to keep the reservation small.

The pre-call reservation always counts the output reservation at 1x. With an `output_token_weight` below `1`, a request can be refused for a `max_tokens` that its weighted output would have fit.

The input estimate is the same one `itpm` uses. It counts the request's messages, and it can miss the `system` prompt on `/v1/messages`, tool definitions, and a list-form `input` on `/v1/responses`, so the reservation for such a request is smaller than the input Bedrock deducts. The count after the response is exact.

With several proxy workers, `x-ratelimit-remaining-weighted-tokens` can differ between workers for a short time, the same as the input and output token headers. Enforcement uses the shared count.

On the Responses API WebSocket mode, a turn holds nothing while it runs. It is refused when its input does not fit in what is left of the budget, and its tokens are counted when the turn ends.

## Multi-Instance Deployment

The counters live with the rest of the router's load-balancing state. Share them across proxy replicas with the router's Redis, as described in [ITPM / OTPM multi-instance deployment](./io_token_rate_limits#multi-instance-deployment).

## SDK Usage

Pass the model group name to the router. Calling `router.completion()` with a deployment ID skips the pre-call check.

```python showLineNumbers title="example.py"
from litellm import Router

router = Router(
    model_list=[
        {
            "model_name": "claude-sonnet",
            "litellm_params": {
                "model": "bedrock/us.anthropic.claude-sonnet-5-6",
                "weighted_tpm": 10_000_000,
                "output_token_weight": 10,
            },
        }
    ],
    optional_pre_call_checks=["enforce_model_rate_limits"],
)

response = await router.acompletion(
    model="claude-sonnet",
    messages=[{"role": "user", "content": "Hello"}],
    max_tokens=1024,
)
```

## Related

- [Separate ITPM / OTPM Rate Limits](./io_token_rate_limits)
- [Load Balancing + TPM/RPM enforcement](./load_balancing#enforce-model-rate-limits)
- [How tokens are counted in Amazon Bedrock (AWS)](https://docs.aws.amazon.com/bedrock/latest/userguide/quotas-token-burndown.html)
