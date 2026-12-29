# EcoLogits
:::caution
This EcoLogits observability integration is currently in beta, as is the
underlying EcoLogits SDK, which remains under active development.
Interfaces, schema mappings, and configuration options may change as we iterate based on user feedback.
Please treat this integration as a preview and report any issues or suggestions to help us stabilize and improve the workflow.
:::
[EcoLogits](https://ecologits.ai/) estimates the environmental impacts of LLM
inference: electrical energy, greenhouse gas emissions, abiotic resource
depletion, primary energy, and water consumption. The LiteLLM `ecologits`
callback computes these impacts locally, on every successful LLM call, with the
bundled `ecologits` SDK, enriches the logging payload with the results, and
exposes the same numbers as Prometheus counters. The enrichment is visible to
every downstream observability tool you already run (Langfuse, Datadog,
SpendLogs, OTEL, and others), so you can track the footprint of your traffic
next to latency, cost, and token counts.

## Quick start

### Step 1: install the ecologits extra

```shell
pip install "litellm[ecologits]"
# or with uv
uv add "litellm[ecologits]"
```

The impacts are computed from the JSON repositories shipped inside the
`ecologits` package. Without it the callback logs a warning and calls are
logged without enrichment.

### Step 2: enable the callback

Register `ecologits` in `litellm_settings.callbacks`. The callback rewrites
the call metadata in a first pass over the registered callbacks, before any
downstream logger (Langfuse, Prometheus, Datadog, SpendLogs) reads it in its
success handler, so the order of the callbacks list does not matter:

```yaml
model_list:
  - model_name: gpt-4o
    litellm_params:
      model: openai/gpt-4o

litellm_settings:
  callbacks: ["ecologits", "prometheus", "langfuse"]
```

### Step 3 (optional): set the electricity-mix zone
EcoLogits weights energy impacts by the electricity mix of the region where the
model physically runs. This is a property of the deployment rather than of the
caller, so set it per model in `model_info.ecologits_electricity_mix_zone` using
an [EcoLogits zone code](https://ecologits.ai/) (for example `FRA` for France,
`USA` for the United States, `WOR` for the world average).

```yaml
model_list:
  - model_name: gpt-4o
    litellm_params:
      model: openai/gpt-4o
    model_info:
      ecologits_electricity_mix_zone: "USA"
  - model_name: mistral-large
    litellm_params:
      model: mistral/mistral-large-latest
    model_info:
      ecologits_electricity_mix_zone: "FRA"
```

Place the zone under `model_info`, not directly under `litellm_params`.
Custom keys placed directly under `litellm_params` are forwarded to the
provider and rejected by providers that do not accept unknown body fields.

### Step 4 (optional): set a global default zone via env var

```shell
ECOLOGITS_ELECTRICITY_MIX_ZONE="FRA"  # default zone for models without a per-model zone
```

The resolution order for the zone on each call is: the per-model
`model_info.ecologits_electricity_mix_zone`, then the
`ECOLOGITS_ELECTRICITY_MIX_ZONE` env var, then the SDK's own estimate with the
provider's datacenter zone, and `WOR` (world average) as a last resort. The
zone used is recorded on the Prometheus counters, so you can always see which
one applied.

## How it works

:::warning
The current EcoLogits methodology scales estimates with output tokens only.
The SDK accepts `input_tokens`, `cache_read_tokens`, and
`cache_write_tokens`, and the callback collects and records them in the
`ecologits_payload`, but they do not affect the estimated impacts yet. Prompt
caching therefore shows no energy or emissions savings in the numbers, even
when your traffic is heavily cached. The EcoLogits team is working on the
methodology integration, and the same inputs will drive the estimates once it
lands.
:::

After each successful LLM call, the callback reads the model, provider, input
and output token counts, cache read and write tokens, and the measured request
latency from the call, and passes them to the SDK's `text_impacts` function,
which computes the impacts in memory from its bundled repositories. There are
no network calls, and no prompts, completions, or user content are ever read
beyond the token counts.

It then attaches the results under the `ecologits` key in two metadata
locations, because downstream loggers read from different places. Langfuse
reads `litellm_params["metadata"]`, while Datadog, SpendLogs, and the other
StandardLoggingPayload consumers read `standard_logging_object["metadata"]`.
The attached object carries the exact inputs the estimation used, under
`ecologits_payload` (model, provider, token counts, cache tokens, latency,
zone), so you can see what produced a given estimate, plus the `energy`, `gwp`,
`adpe`, `pe`, and `wcf` impacts and the `usage` and `embodied` breakdowns when
the SDK returns them. When `prometheus-client` is installed, it also
increments a Prometheus counter per impact so you can graph cumulative energy
and emissions in Grafana the same way you graph token usage. Prometheus is
optional: without `prometheus-client` the metadata enrichment still works and
the metrics are simply skipped.

The model name is matched against the SDK's registry of published model
architectures, so the callback tries the name namespaced with the hosting
provider, for example `openai/gpt-4o`, after stripping one leading LiteLLM
provider prefix. The provider name is mapped to the SDK's hosting-service
names where it differs from LiteLLM's, for example LiteLLM's `mistral` is
passed as `mistralai`. Do not hesitate to report any problem with that
conversion, or to submit a PR to enrich the table directly in the EcoLogits
integration file:
[litellm/integrations/ecologits.py](https://github.com/BerriAI/litellm/tree/litellm_internal_staging/litellm/integrations/ecologits.py)

### Supported providers

Only first-party vendors are estimated, because the SDK registry carries
vendor-published architectures and the model name alone cannot guarantee which
weights a marketplace deployment serves. The supported LiteLLM providers are
`openai`, `anthropic`, `mistral`, `codestral`, `cohere`, `cohere_chat`,
`vertex_ai`, `vertex_ai_beta`, and `gemini`. Marketplace providers such as
`azure_ai`, `groq`, `together_ai`, `openrouter`, `bedrock`, `ollama`, or Azure
OpenAI itself are skipped rather than estimated with another vendor's factors,
and so are models absent from the SDK registry. Skipped calls are logged
without enrichment at debug level.

### Prometheus metrics

Each impact is exported as a cumulative counter:

| Metric | Unit | Impact |
|--------|------|--------|
| `litellm_ecologits_energy_kwh_total` | kWh | electrical energy consumed |
| `litellm_ecologits_gwp_kgco2eq_total` | kgCO2eq | global warming potential |
| `litellm_ecologits_adpe_kgsbeq_total` | kgSbeq | abiotic depletion potential (elements) |
| `litellm_ecologits_pe_mj_total` | MJ | primary energy consumed |
| `litellm_ecologits_wcf_l_total` | L | water consumption footprint |

Every counter carries the labels `model`, `custom_llm_provider`,
`electricity_mix_zone`, and `bound`. The SDK returns a single `value` for
models with deterministic impact factors and a `min`/`max` range for models
whose parameters are uncertain; the `bound` label is `value` in the first case
and one series each for `min` and `max` in the second, so a query summing over
`bound` would double count. Pick the bound you want, for example:

```promql
sum by (model) (rate(litellm_ecologits_gwp_kgco2eq_total{bound="max"}[5m]))
```

## Privacy

Nothing leaves the process. There is no EcoLogits API call, and the only
request data the callback reads are the model name, provider, token counts
from the response usage, request latency, and the configured zone. No prompts,
completions, or user content are used. `no-log` requests are respected: when a
request is marked `no-log`, the callback returns early and computes no
impacts for it.

## Failure handling

EcoLogits enrichment never breaks an LLM call. A missing SDK package, a
provider or model outside the supported set, or an estimation or serialization
error is caught and logged, and the call proceeds and is logged without the
`ecologits` enrichment. Since everything is computed in memory, a failure
cannot delay the response.

## Scope and roadmap

This first version is observe-only. It measures the environmental footprint of
your traffic and surfaces it through the logging payload and Prometheus metrics
so you can monitor, analyse, and report on green-cost; it never alters the
behaviour of a call. EcoLogits sits purely on the success-logging path: requests
are estimated after they complete, and no request is ever blocked, throttled, or
rejected on the basis of its impact.

Future iterations could make the footprint actionable rather than informational.
Because LiteLLM already enforces per-key, per-team, and per-model budgets and
rate limits on spend, the same machinery could be extended to environmental
impact: a "green budget" expressed in kWh or kgCO2eq per team, a soft alert when
a team approaches its allowance, or a hard limit that rejects further calls once
the budget is exhausted, the same way a monetary budget does today. Tracking
cumulative impact per key or per team and exposing it on the spend and usage
dashboards would be a natural step toward that. These are directions, not
commitments for now; if a green-budget control would help your deployment,
please open an issue or a PR so we can prioritise it.
