---
keywords: [decisions api, decision api, decision models]
title: "/v1/decisions and /v1/systemone"
---

import Image from '@theme/IdealImage';
import GitHubSourceCard from '@site/src/components/GitHubSourceCard';

# /v1/decisions and /v1/systemone

Decision models answer typed questions about an input and return probabilities instead of text: a yes/no probability, a pick from a fixed list, a score on a scale, or, on models that support it, a box around something in an image. LiteLLM serves them on two routes that share one provider list, so any decision model in your `model_list` works on either route

| Route | Alias | Request format | Use it when |
|-------|-------|----------------|-------------|
| [`POST /v1/decisions`](#v1decisions) | `/decisions` | OpenAI Decisions: `input` plus a list of `predicate`, `choice`, `score` and `box` questions | You write against OpenAI's format |
| [`POST /v1/systemone`](#v1systemone) | `/systemone` | [System One](https://docs.typesafe.ai/api): `state` plus a map of `noul`, `choice`, `score` and `box` questions | You already have TypeSafe Jev request bodies |

The [Python SDK](#sdk-usage) calls the same models without the proxy, [TypeSafe images and box questions](#typesafe-images-box-questions-and-long-context) covers TypeSafe's opt-in headers, [the Admin UI](#try-it-in-the-admin-ui) adds decision models and tests them in a playground, and [the benchmarks](./decisions/benchmark.md) compare decision models as guardrails, Auto Router classifiers and Lens judges

Extraction models such as Cloudflare Clairic, which fill in typed fields like dates, numbers and lists instead of answering questions, are served on [/v1/extraction](./extraction.md).

<GitHubSourceCard
  title="Decisions API Implementation"
  path="litellm/decisions"
  description="Read the /v1/decisions and /v1/systemone translation layer and provider adapters in the LiteLLM repository."
  href="https://github.com/BerriAI/litellm/tree/main/litellm/decisions"
/>

## Use decision models with the LiteLLM proxy {#proxy-setup}

1. Add decision models to `config.yaml`

```yaml showLineNumbers keep-model-ids
model_list:
  - model_name: luna
    litellm_params:
      model: openai/gpt-6-luna
      api_key: os.environ/OPENAI_API_KEY
  - model_name: jev
    litellm_params:
      model: typesafe/jev-latest
      api_key: os.environ/TYPESAFE_API_KEY
```

2. Start the proxy

```bash showLineNumbers
litellm --config config.yaml

# RUNNING on http://0.0.0.0:4000
```

## Availability and supported features

Decision routes are available <SinceVersion v="1.104.2" />, except the `v1.105.0` dev builds, `v1.105.0-rc.1` and `v1.105.0-rc.2`. Some providers and features need a newer release, listed below. A dev build or release candidate can still miss a provider or feature that its release has, such as vLLM, Microsoft Foundry and OpenRouter spend from `usage.cost` in `v1.105.0-rc.3` and the `v1.106.0` dev builds

| Provider or feature | Release |
|---------------------|---------|
| [Gemini Decision 1 and Gemini Decision 2](./providers/gemini.md#decisions) | `v1.111.0-rc.1`, and `v1.108.16` on the 1.108.x LTS line |
| vLLM, Microsoft Foundry, OpenRouter spend from `usage.cost` | `v1.104.3` |
| Databricks serving endpoints, image input on Cloudflare Clef, [audio and video input](#audio-and-video-input) on Cloudflare Clef-omni, TypeSafe images and box questions | `v1.106.0` |
| Databricks `ai_decide`, Fireworks AI, Laya and Bespoke Nimble, including the Add Model form, and a deployment's own [`supports_box_questions`](#box-questions-on-other-deployments) value in the config and the SDK | `v1.107.0-rc.1` |
| [Nace Drex](./providers/nace.md) | `v1.109.0-rc.1` |
| A deployment's own [`supports_audio_input` and `supports_video_input`](#audio-and-video-on-other-deployments) values, and clip requests going only to the group deployments that take clips | `v1.110.0` |
| [Image input on Nace](./providers/nace.md#images), every model id except `drex-v2.0` | `v1.111.0-rc.1` |
| [JSON input](#json-input) on OpenAI | `v1.112.0-rc.1`, and `v1.108.14` on the 1.108.x LTS line |
| [Another LiteLLM proxy](#send-decision-calls-through-a-litellm-proxy) as a provider, with `litellm_proxy/` models | `v1.112.0-rc.1`, and `v1.108.15` on the 1.108.x LTS line |
| [Gemini Decision 2 on Vertex AI](#vertex-ai) | `v1.116.0-rc.1` |
| [Eevo](#eevo) | `v1.117.0-rc.1` |

| Feature | Supported | Notes |
|---------|-----------|-------|
| Cost tracking | Yes | Returned in the `x-litellm-response-cost` header and written to spend logs. Self-hosted vLLM models have no price, so vLLM calls return no cost header. Databricks OpenJev and `ai_decide` have a zero price in the cost map, so their calls record $0 even though Databricks still bills your workspace for them |
| Logging | Yes | Works across all integrations |
| Virtual keys, budgets, rate limits | Yes | Normal proxy key auth |
| Load balancing, fallbacks | Yes | Goes through the router like `/chat/completions` |
| Image input | OpenAI, Gemini, Vertex AI, Cloudflare Clef, Nace (every model id except `drex-v2.0`), Eevo (PNG and JPEG) and TypeSafe | TypeSafe needs the `TypeSafe-Danger-Zone-Images: true` header. Other providers return a 400, or drop the images under `drop_params` |
| JSON input | OpenAI | `azure/` deployments send the parts on as OpenAI does. Other providers, Microsoft Foundry included, return a 400 that names `input_json`, or drop the parts under `drop_params` |
| Audio and video input | Gemini Decision 1, Gemini Decision 2 and Cloudflare Clef-omni | Other models return a 400, or drop the clips under `drop_params`, unless a [deployment flag](#audio-and-video-on-other-deployments) turns clips on. `openai/` and `azure/` deployments refuse clips whatever the flag says |
| Streaming | No | |

## Supported providers

| Provider | Example model | Credentials | LiteLLM endpoint | Images |
|----------|---------------|-------------|------------------|--------|
| [OpenAI](https://developers.openai.com/api/docs/guides/decisions) | `openai/gpt-6-luna` | `OPENAI_API_KEY`, optional `OPENAI_BASE_URL` | `/v1/decisions` | Yes |
| [Gemini](./providers/gemini.md#decisions) | `gemini/gemini-decision-2` or `gemini/gemini-decision-1` | `GEMINI_API_KEY` | `/v1/decisions`, `/v1/systemone` | Yes |
| [Vertex AI](#vertex-ai) | `vertex_ai/gemini-decision-2` | `vertex_credentials`, `VERTEXAI_CREDENTIALS` or Google Application Default Credentials | `/v1/decisions`, `/v1/systemone` | Yes |
| [TypeSafe Jev](https://docs.typesafe.ai/api) | `typesafe/jev-latest` | `TYPESAFE_API_KEY`, optional `TYPESAFE_API_BASE` | `/v1/systemone` | With the [images header](#typesafe-images-box-questions-and-long-context) |
| [OpenRouter](./providers/openrouter.md#decisions-jev) | `openrouter/typesafe/jev-1.14` | `OPENROUTER_API_KEY`, optional `OPENROUTER_API_BASE` | `/v1/systemone` | No |
| [Fireworks AI](https://docs.fireworks.ai) (private preview) | `fireworks_ai/accounts/fireworks/routers/rune` | `FIREWORKS_AI_API_KEY` or `FIREWORKS_API_KEY`, optional `FIREWORKS_API_BASE` | `/v1/systemone` | No |
| [Perplexity](https://docs.perplexity.ai/docs/decisions/quickstart) | `perplexity/pplx-decider-v1-27b` | `PERPLEXITYAI_API_KEY` or `PERPLEXITY_API_KEY`, optional `PERPLEXITY_API_BASE` | `/v1/systemone` | No |
| [Cloudflare Clef](https://developers.cloudflare.com/workers-ai/models/clef/) | `cloudflare/clef`, `cloudflare/clef-flash` or `cloudflare/clef-omni` | `CLOUDFLARE_API_KEY` and `CLOUDFLARE_ACCOUNT_ID`, or `api_base` | `/v1/systemone` | Yes |
| [Databricks](https://docs.databricks.com/aws/en/sql/language-manual/functions/ai_decide) | `databricks/databricks-openjev-qwen35-4b` | `DATABRICKS_API_KEY` or `DATABRICKS_TOKEN`, `DATABRICKS_API_BASE` required | `/v1/systemone` | No |
| [Databricks `ai_decide`](./providers/databricks.md#decisions-ai_decide) | `databricks/ai_decide` | `DATABRICKS_API_KEY` or `DATABRICKS_TOKEN`, `DATABRICKS_API_BASE` required | `/v1/systemone` | No |
| [Microsoft Foundry](https://ai.azure.com/catalog/models/Microsoft-Decision-1) | `azure_ai/<deployment>` with `base_model: azure_ai/Microsoft-Decision-1` | `AZURE_AI_API_KEY`, `AZURE_AI_API_BASE` required | `/v1/systemone` | No |
| [Nace Drex](./providers/nace.md) | `nace/drex-max-v1.2`, `nace/drex-latest` | `NACE_API_KEY`, optional `NACE_API_BASE` | `/v1/systemone` | Every model id except `drex-v2.0`; see [availability](#availability-and-supported-features) |
| [Eevo](https://eevo.io/docs) | `eevo/eevo-1` (always the latest version) or `eevo/eevo-1.4` | `EEVO_API_KEY`, optional `EEVO_API_BASE` | `/v1/systemone` | Yes (PNG and JPEG) |
| [Strands Decider](./providers/strands_decider.md) (self-hosted) | `strands_decider/strands-decider-2B-hobson-v19` | `STRANDS_DECIDER_API_BASE` required, `STRANDS_DECIDER_API_KEY` optional | `/v1/systemone` | No |
| [vLLM](https://docs.vllm.ai/en/latest/serving/online_serving/structured_decisions.html) (self-hosted) | `hosted_vllm/Qwen/Qwen3-0.6B` | `HOSTED_VLLM_API_BASE` or `api_base` required, `HOSTED_VLLM_API_KEY` optional | `/v1/systemone` | No |
| [Laya](https://github.com/NandhaKishorM/laya) (self-hosted) | `laya/english`, `laya/multilingual` or `laya/typed-decisions` | `api_base` or `LAYA_API_BASE` required, `LAYA_API_KEY` optional | `/v1/systemone` | No |
| [Bespoke Nimble](https://github.com/bespokelabsai/nimble) (self-hosted) | `bespoke/nimble` on Ollama, else `bespoke/nimble-latest` or `bespoke/bespokelabs/Bespoke-Nimble-9B` | `api_base` or `BESPOKE_API_BASE` required, `BESPOKE_API_KEY` optional | `/v1/systemone` | No |
| [LiteLLM proxy](#send-decision-calls-through-a-litellm-proxy) | `litellm_proxy/<model on that proxy>` | `LITELLM_PROXY_API_BASE` or `api_base` required, `LITELLM_PROXY_API_KEY` optional | The route you called | When that proxy's model takes them |

Some of these providers need a newer LiteLLM release than the decision routes, as listed in [Availability and supported features](#availability-and-supported-features)

The host matters as well as the model. A decision model works only on a provider that LiteLLM has a Decisions integration for. GPT-6 Luna serves decisions on `openai/gpt-6-luna` and on Azure OpenAI as `azure/gpt-6-luna`. AWS Bedrock is not a Decisions provider, so `bedrock/` deployments, `bedrock/converse/` included, and `bedrock_mantle/` deployments of GPT-6 Luna answer chat requests but return `Unknown Decisions provider` on `/v1/decisions`, as an Auto Router decision classifier and in the Decision Model guardrail. Amazon's Decisions endpoint on Bedrock does not accept GPT-6 Luna yet. To classify Auto Router requests with a Bedrock-hosted GPT-6 Luna, use the [LLM classifier](./proxy/auto_routing.md) with `classifier_type: llm`, which calls the model over chat

LiteLLM does the translation between the two formats so the route you call doesn't constrain you in terms of which provider you can use. OpenAI gets OpenAI format bodies, Gemini and Vertex AI get Google's native Decisions format and the others get System One bodies. The responses come back in the format of the route you called. The text parts of an OpenAI `input` are concatenated into the System One `state` and System One questions are named by their key when they go to OpenAI.

Gemini Decision 1 and Gemini Decision 2 will answer yes/no, choice and rubric score questions with text, images and inline audio/video input. Each request will accept 20 MiB of decoded image data in total (including remote images downloaded by LiteLLM) and on the Gemini API up to 16 images. Message inputs will maintain the text and image order. Box questions return 400. PDFs and remote audio/video URLs are not mapped by LiteLLM's Decisions input schema. Per-request `api_base` or `base_url` overrides will require an explicit `api_key` in the same request or will return 400 even if the deployment has a key. You can configure custom deployment URLs with their own key. See the [Gemini setup](./providers/gemini.md#decisions).

Cloudflare model names without an `@cf/` prefix are expanded to `@cf/cloudflare/<model>`, and the `{"result": ...}` envelope Cloudflare returns is unwrapped so the response has the same shape as the other providers. On Databricks the model is the bare serving endpoint name and `DATABRICKS_API_BASE` points at `https://<workspace-host>/serving-endpoints`, so the request goes to that endpoint's `/invocations` route. `databricks/ai_decide` instead calls the `ai_decide` AI Function at `/api/2.0/ai-functions/ai-decide` on the same workspace, which needs the `ai_decide` preview turned on and reports no token usage. On Microsoft Foundry the model is your deployment name and `AZURE_AI_API_BASE` is the resource host, `https://<resource>.services.ai.azure.com`. A project-scoped base such as `https://<resource>.services.ai.azure.com/api/projects/<project>/openai/v1` is trimmed back to the host. Azure does not let you name a deployment `Microsoft-Decision-1`, so deploy it under another name and set `base_model` so cost tracking finds the price

```yaml showLineNumbers
model_list:
  - model_name: decision-1
    litellm_params:
      model: azure_ai/decision-1
      api_base: https://<resource>.services.ai.azure.com
      api_key: os.environ/AZURE_AI_API_KEY
    model_info:
      base_model: azure_ai/Microsoft-Decision-1
```

[Strands Decider](./providers/strands_decider.md) has no default host, so set `STRANDS_DECIDER_API_BASE` or pass `api_base`. vLLM needs v0.32.0 or later, which includes [vllm-project/vllm#59299](https://github.com/vllm-project/vllm/pull/59299), and answers `choice`, `noul` and `score` questions as described in vLLM's [Structured Decisions](https://github.com/vllm-project/vllm/blob/v0.32.0/docs/serving/online_serving/structured_decisions.md) docs. It serves the model architectures listed in its [`READ_STRATEGIES`](https://github.com/vllm-project/vllm/blob/v0.32.0/vllm/entrypoints/generate/structured_decisions/strategies.py#L812), Qwen3 and Qwen3.5 among them. To use vLLM as the Auto Router classifier, see [vLLM](./auto_router/decision_classifiers.md#vllm)

### Vertex AI {#vertex-ai}

Gemini Decision 2 also runs on Vertex AI as `vertex_ai/gemini-decision-2` <SinceVersion v="1.116.0" /> on both routes, with the same questions and inline audio/video input as on the Gemini API. LiteLLM does not apply the Gemini API's 16-image limit on Vertex AI, though the 20 MiB limit on decoded image data per request still stands. LiteLLM signs each request with Google Cloud OAuth as with other `vertex_ai/` models. Set `vertex_credentials` or the `VERTEXAI_CREDENTIALS` environment variable to a service account key file (the file itself), to the JSON of that key or to a Workload Identity Federation config, or just leave both of them out to use Application Default Credentials.

Vertex AI serves the model only in the `global`, `us` and `eu` locations. The location is taken from `vertex_location` on the deployment, then `litellm.vertex_location` in the SDK, then the `VERTEXAI_LOCATION` or `VERTEX_LOCATION` environment variable and falls back to `global`. LiteLLM will take any `us-` region to `us` and any `europe-` region to `eu` so that `us-central1` calls `us` and `europe-west4` calls `eu`. That covers `europe-west2` (London) and `europe-west6` (Zurich) but Google's `eu` location [covers only EU member states](https://docs.cloud.google.com/gemini/platform/resources/data-residency) so those deployments are in the EU rather than the UK or Switzerland. Any other location (e.g. `asia-northeast1`) will be moved to `global` with a warning in the proxy logs. Calls in `us` and `eu` are 10% more expensive than in `global` and that price uplift is included in spend tracking.

The project comes from `vertex_project` on the deployment, then `litellm.vertex_project` in the SDK, then `VERTEXAI_PROJECT`. If none of the above are set and `vertex_credentials` or `VERTEXAI_CREDENTIALS` is set then it comes from the `project_id` or `quota_project_id` of the credentials, then `GOOGLE_CLOUD_PROJECT`. If neither `vertex_credentials` nor `VERTEXAI_CREDENTIALS` is set then it comes from `GOOGLE_CLOUD_PROJECT`, then the key file that `GOOGLE_APPLICATION_CREDENTIALS` points to, then the project that Application Default Credentials finds via gcloud or the metadata server. A request with no project from any of the above returns 400. LiteLLM will send the same project in the `x-goog-user-project` header so quota and billing go to the project in the request URL. An `x-goog-user-project` header in `extra_headers` is replaced with it.

```yaml showLineNumbers
model_list:
  - model_name: gemini-decision-2
    litellm_params:
      model: vertex_ai/gemini-decision-2
      vertex_project: my-project
      vertex_location: us
      vertex_credentials: /path/to/service_account.json
```

`api_base` on the deployment points to either a Private Service Connect endpoint or a gateway in front of Vertex AI, using the deployment's credentials. LiteLLM will tack on `/v1` to the base unless it already ends in `/v1` or `/v1beta1`, and then it will append `/projects/<project>/locations/<location>/decisions`. The proxy will reject a request that sends its own `api_base` or `base_url` unless the admin [allows client-side credentials](./proxy/clientside_auth.md#pass-user-llm-api-keys--api-base). Even if the admin allows it, the request must also send its own Google access token as `api_key`, otherwise it will return a 400. So again the proxy's Google credentials are never sent to a host that the client has selected. An admin can of course [let requests send their own `vertex_location` or `vertex_project`](./proxy/clientside_auth.md#pass-provider-specific-params-eg-region-project-id-etc) either proxy-wide or by listing them on each deployment in the model group. The value of the request will then take the place of the deployment's and the call will be priced for the location it ends up in.

### Eevo

<SinceVersion v="1.117.0" />

Eevo's global API base is `https://eevo.io/api`. To keep requests in the EU region, set `EEVO_API_BASE=https://eu.eevo.io/api` on the proxy, or set `api_base` on the deployment. In the Admin UI's **Add Model** form, leave **API Base** empty to use the proxy's `EEVO_API_BASE`.

```yaml showLineNumbers
model_list:
  - model_name: eevo-1-eu
    litellm_params:
      model: eevo/eevo-1
      api_base: https://eu.eevo.io/api
      api_key: os.environ/EEVO_API_KEY
```

`eevo/eevo-1` and the pinned versions `eevo/eevo-1.1` to `eevo/eevo-1.4` are priced at Eevo's list price, which charges for input tokens only, so output is free. Eevo returns a 400 for `eevo-1.0`.

Eevo takes images as named assets. LiteLLM sends the images from `input_image` parts on `/v1/decisions` and from the `images` list on `/v1/systemone` as assets named `litellm_image_1`, `litellm_image_2` and so on by position, skipping any name that starts the name of an asset you send in `assets`. With 10 or more images, or when that skip leaves too few names, every number has the same width, from `litellm_image_01` to `litellm_image_10`. An image sent again reuses the name of its first appearance and is sent once, and the images after it keep the name of their position. An image that `drop_params` drops leaves its name unused, so the images after it keep theirs too. So a box question can name the image it searches, such as "the dent in litellm_image_2". Eevo reads a name written in a question as another use of that image, so it sends and bills the image again. Images you send in `assets` keep their own names. LiteLLM names the `input_image` parts it sends to TypeSafe the same way.

Eevo takes PNG and JPEG as standard base64 with padding. LiteLLM adds missing `=` padding and turns URL-safe base64 (`-` and `_`) into standard base64 before sending. An image of another type, or base64 with any other character such as a line break, gets a 400, or is dropped under `drop_params`.

A box answer carries Eevo's `found`, how likely the object is in the image at all. When Eevo finds nothing, `box` is null, and `/v1/systemone` leaves out `confidence` as Eevo does, while `/v1/decisions` returns it as null.

Eevo's preview multi-select choice questions work on `/v1/systemone`. Add `"multiple": true` to a choice question:

```json
{"type": "choice", "instructions": "Which actions should the agent take?", "multiple": true,
 "criteria": {"refuse": "Refuse", "refund": "Refund the duplicate", "escalate": "Escalate to billing"}}
```

The answer lists every option at 0.5 or above in `choices`, in the question's order, and each option's own probability, which need not add up to 1:

```json
{"type": "choice", "multiple": true, "choices": ["refund", "escalate"],
 "probabilities": {"refuse": 0.07, "refund": 0.81, "escalate": 0.64}}
```

`/v1/decisions` choice questions take no `multiple` field.

### Self-hosted Laya and Nimble

[Laya](https://github.com/NandhaKishorM/laya) and [Bespoke Nimble](https://github.com/bespokelabsai/nimble) are decision models that you host yourself. From a build containing [LiteLLM #45260](https://github.com/BerriAI/litellm/pull/45260) they are providers for `/v1/decisions` and `/v1/systemone`, and you can add them from the Admin UI under Models + Endpoints, Add Model, with Mode set to `Decisions - /v1/decisions`. Earlier builds serve them only on their own gateway routes

| Model | Gateway route | Server settings |
|-------|---------------|-----------------|
| Laya | `/laya/v1/systemone` | `LAYA_API_BASE`, optional `LAYA_API_KEY` |
| Bespoke Nimble | `/bespoke/v1/systemone` | `BESPOKE_API_BASE`, optional `BESPOKE_API_KEY` |

A `laya/*` or `bespoke/*` deployment takes only the model names in the provider table above, and any other name answers 400 before a request leaves the proxy. Ollama serves Nimble as `bespoke/nimble`. The API base must be an HTTP or HTTPS URL without credentials, a query, or a fragment. `LAYA_API_KEY` and `BESPOKE_API_KEY` go only to a deployment whose `api_base` is `LAYA_API_BASE` or `BESPOKE_API_BASE`, ignoring a trailing `/` or `/v1`, and an `api_key` set on the deployment always wins. Both are priced at $0 because you pay for the hardware, so set Custom Pricing on the deployment to track spend

Laya, Nimble and Jev can also pick the model tier for Auto Router. For request examples and the classifier setup, see [Call a native decision API](./auto_router/decision_classifiers.md#call-a-native-decision-api)

## Benchmarks

The [decision model benchmarks](./decisions/benchmark.md) compare every decision model that LiteLLM supports as a guardrail, as an Auto Router classifier and as an LLM judge for Lens Signals, with accuracy, cost and latency for each.

## /v1/decisions

Ask one question of each type in the OpenAI format

```bash showLineNumbers
curl -X POST 'http://0.0.0.0:4000/v1/decisions' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-H 'Content-Type: application/json' \
-d '{
  "model": "luna",
  "input": [
    {
      "type": "message",
      "role": "user",
      "content": [
        {"type": "input_text", "text": "Customer wrote: I was charged twice for my order #4411 and want one of the charges refunded today."}
      ]
    }
  ],
  "questions": [
    {"type": "predicate", "name": "is_refund_request", "instructions": "Is the customer asking for a refund?"},
    {
      "type": "choice",
      "name": "needs_human",
      "instructions": "Should a human agent take over?",
      "choices": [{"value": true, "description": "billing dispute that needs a person"}, {"value": false}]
    },
    {
      "type": "score",
      "name": "frustration",
      "instructions": "How frustrated is the customer?",
      "levels": [{"label": "calm"}, {"label": "mildly annoyed"}, {"label": "angry", "description": "uses hostile language"}]
    }
  ]
}'
```

Response

```json keep-model-ids
{
  "model": "gpt-6-luna",
  "answers": [
    {"type": "predicate", "name": "is_refund_request", "probability": 1.0},
    {
      "type": "choice",
      "name": "needs_human",
      "choice": true,
      "probabilities": [{"value": true, "probability": 0.99}, {"value": false, "probability": 0.01}],
      "confidence": 0.98
    },
    {
      "type": "score",
      "name": "frustration",
      "score": 0.74,
      "probabilities": [
        {"value": 0, "label": "calm", "probability": 0.26},
        {"value": 1, "label": "mildly annoyed", "probability": 0.74},
        {"value": 2, "label": "angry", "probability": 0.0}
      ],
      "confidence": 0.61
    }
  ],
  "usage": {
    "input_tokens": 401,
    "input_tokens_details": {"cached_tokens": 0, "cache_write_tokens": 0},
    "output_tokens": 0,
    "output_tokens_details": {"reasoning_tokens": 0},
    "total_tokens": 401
  }
}
```

Changing `"model"` to `"jev"` sends the same questions to TypeSafe and returns the same shape

| Field | Type | Description |
|-------|------|-------------|
| `model` | string | A proxy model name, or `<provider>/<model>` in the SDK |
| `input` | string or array | A string, or messages shaped like `{"type": "message", "role": "user", "content": ...}`. `content` is a string or a list of `input_text`, `input_image` and [`input_json`](#json-input) parts |
| `questions` | array | 1 to 128 questions. Answers come back in the same order |
| `safety_identifier` | string, optional | A stable ID for your end user. Sent to OpenAI. Other providers return a 400, or drop it under `drop_params` |
| `audio` | array, optional | Up to 4 audio clips, with the rules in [Audio and video input](#audio-and-video-input) |
| `videos` | array, optional | Up to 2 video clips, with the rules in [Audio and video input](#audio-and-video-input) |

Every question takes `instructions` and an optional `name` that is echoed in its answer

| `type` | Extra fields | Answer fields |
|--------|--------------|---------------|
| `predicate` | None | `probability` that the answer is yes |
| `choice` | `choices`: 2 to 255 entries of `{"value": string or boolean, "description": optional}` | `choice`, `probabilities` per value, `confidence` |
| `score` | `levels`: 2 to 10 entries of `{"label": ..., "description": optional}`, lowest first | `score` (the probability-weighted level index), `probabilities` per level, `confidence` |
| `box` | None. TypeSafe `jev-1.14.0` and `jev-preview` with the [images header](#typesafe-images-box-questions-and-long-context), Eevo, or a deployment with [`supports_box_questions: true`](#box-questions-on-other-deployments) and, on TypeSafe, the same header | `box` with `top`, `bottom`, `left` and `right`, `confidence`, and `found` on [Eevo](#eevo) |

A question the model will not answer comes back as `{"type": "refusal", "name": ...}`

### Image input

OpenAI, Gemini, Vertex AI, Cloudflare Clef, Nace, Eevo and TypeSafe all take `input_image` parts. TypeSafe only takes them with the [images header](#typesafe-images-box-questions-and-long-context). [Eevo](#eevo) only takes them as PNG or JPEG. [Nace](./providers/nace.md#images) only takes them as data URLs, on every model id except `drex-v2.0`. `image_url` is an image URL or a data URL. `detail` is optional and only used by OpenAI.

```bash showLineNumbers
curl -X POST 'http://0.0.0.0:4000/v1/decisions' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-H 'Content-Type: application/json' \
-d '{
  "model": "luna",
  "input": [
    {
      "type": "message",
      "role": "user",
      "content": [
        {"type": "input_text", "text": "Here is the swatch the customer uploaded."},
        {"type": "input_image", "image_url": "data:image/png;base64,<BASE64_PNG>", "detail": "low"}
      ]
    }
  ],
  "questions": [
    {"type": "predicate", "name": "is_red", "instructions": "Is the swatch mostly red?"},
    {
      "type": "choice",
      "name": "color",
      "instructions": "Which color dominates the swatch?",
      "choices": [{"value": "red"}, {"value": "green"}, {"value": "blue"}]
    }
  ],
  "safety_identifier": "user-1234"
}'
```

Response for a solid red square

```json keep-model-ids
{
  "model": "gpt-6-luna",
  "answers": [
    {"type": "predicate", "name": "is_red", "probability": 1.0},
    {
      "type": "choice",
      "name": "color",
      "choice": "red",
      "probabilities": [
        {"value": "red", "probability": 1.0},
        {"value": "green", "probability": 0.0},
        {"value": "blue", "probability": 0.0}
      ],
      "confidence": 1.0
    }
  ],
  "usage": {
    "input_tokens": 277,
    "input_tokens_details": {"cached_tokens": 0, "cache_write_tokens": 0},
    "output_tokens": 0,
    "output_tokens_details": {"reasoning_tokens": 0},
    "total_tokens": 277
  }
}
```

Changing `"model"` to `"clef"` sends the image to Cloudflare. Cloudflare does not take `safety_identifier`, so remove that field or turn on `drop_params`. The same swatch then returns

```json
{
  "model": "clef",
  "answers": [
    {"type": "predicate", "name": "is_red", "probability": 0.995},
    {
      "type": "choice",
      "name": "color",
      "choice": "red",
      "probabilities": [
        {"value": "red", "probability": 0.9908},
        {"value": "green", "probability": 0.0043},
        {"value": "blue", "probability": 0.0049}
      ],
      "confidence": 0.9727
    }
  ],
  "usage": {
    "input_tokens": 289,
    "input_tokens_details": {"cached_tokens": 0, "cache_write_tokens": 0},
    "output_tokens": 0,
    "output_tokens_details": {"reasoning_tokens": 0},
    "total_tokens": 289
  }
}
```

Before calling Cloudflare, LiteLLM downloads image URLs into data URLs and checks Clef's limits: at most 4 images per request, each a PNG, JPEG or WebP of at most 4 MiB, and 8 MiB in total. A request over a limit gets a 400 before Cloudflare is called. With `drop_params` on, images of another type are dropped instead, and the 4-image limit counts only the images that are left. Cloudflare receives the text parts joined into `state` and the images as a separate list, so the model does not see which text sat next to which image.

Other providers do not take images, and TypeSafe takes them only with the images header. So the same request with `"model": "jev"`, no `safety_identifier` and no images header is rejected before TypeSafe is called.

```json
{
  "error": {
    "message": "litellm.UnsupportedParamsError: typesafe does not support parameters: ['input_image'], for model=typesafe/jev-latest. To drop these, set `litellm.drop_params=True` or for proxy:\n\n`litellm_settings:\n drop_params: true`\n\n\nLiteLLM: model group 'jev' failed with the error above. No fallback was attempted.",
    "type": "invalid_request_error",
    "param": null,
    "code": "400"
  }
}
```

With `drop_params: true` in `litellm_settings` or on the deployment, LiteLLM drops the images and sends only the text. A request that has no text left after the drop still gets a 400.

### JSON input

OpenAI models take `input_json` parts in user messages. `data` is an object or an array of objects, and LiteLLM sends it to the provider as it is, next to the message's other parts. An `input_json` part in a developer or system message gets a 400, even with `drop_params` on.

```bash showLineNumbers
curl -X POST 'http://0.0.0.0:4000/v1/decisions' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-H 'Content-Type: application/json' \
-d '{
  "model": "luna",
  "input": [
    {
      "type": "message",
      "role": "user",
      "content": [
        {"type": "input_text", "text": "Evaluate the ticket using the order evidence."},
        {"type": "input_json", "data": {"ticket": {"body": "Please refund the duplicate charge."}, "order": {"charges": [49, 49]}}}
      ]
    }
  ],
  "questions": [
    {"type": "predicate", "name": "duplicate_charge", "instructions": "Does the ticket describe a duplicate charge supported by the order?"}
  ]
}'
```

The answer has the same shape as the answer to a text-only request. The [`hide-secrets`](./proxy/guardrails/secret_detection.md) guardrail also checks the keys and string values inside `data`, reading each value together with its key, and it replaces each secret it finds with `[REDACTED]` before the request goes to the provider. A redacted key that would clash with another key in the same object gets a number, such as `[REDACTED] (2)`, so no value is lost. The [LLM Shield Proxy](./proxy/guardrails/llm_shield_proxy.md) guardrail swaps personal data in the keys, string values, and numbers inside `data` for stand-in values, and a number it swaps is sent as a string. Other guardrails that read message text, such as banned keywords, OpenAI moderation and Azure Content Safety, read `data` as JSON text. Cisco AI Defense cannot rewrite `data`, so when it asks to redact a request that carries `input_json`, the gateway blocks the request with a 400, also in monitor mode.

Other providers return a 400 that names `input_json` before the provider is called. With `drop_params` on, LiteLLM drops the `input_json` parts and sends the rest. A request that has no input left after the drop still gets a 400. `data` that is not an object or an array of objects gets a 400 even with `drop_params` on.

In a load-balanced group, a request with `input_json` parts goes only to the deployments that take them, and requests without them still use every deployment. With `drop_params` on, a deployment that does not take JSON stays in the pick and drops the JSON parts, as long as it keeps some input. A deployment that would have no input left after it drops the JSON parts and any images or developer and system messages it does not take is skipped. So a request whose user message holds only `input_json` parts goes only to the deployments that take JSON. When no deployment in the group can take the request, it gets the 400 that names `input_json`, and then the group's [fallbacks](./proxy/reliability.md) run, if it has any. Without `drop_params`, when every deployment that takes JSON is cooling down, the request gets the same 400, and on the 1.108.x LTS line it gets the router's 429 cooldown error instead. With `drop_params` on, a deployment that does not take JSON can answer it then from the rest of the input. To keep JSON requests on deployments that read the JSON, put those deployments in a model group of their own and send JSON requests to that group.

## /v1/systemone

The same kind of request in the System One format

```bash showLineNumbers
curl -X POST 'http://0.0.0.0:4000/v1/systemone' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-H 'Content-Type: application/json' \
-d '{
  "model": "jev",
  "state": "Customer wrote: I was charged twice for my order #4411 and want one of the charges refunded today.",
  "questions": {
    "is_refund_request": {"type": "noul", "instructions": "Is the customer asking for a refund?"},
    "urgency": {
      "type": "choice",
      "instructions": "How urgent is this?",
      "criteria": {"low": "can wait a week", "high": "needs action today"}
    },
    "frustration": {
      "type": "score",
      "instructions": "How frustrated is the customer?",
      "criteria": ["calm", "mildly annoyed", "angry"]
    }
  }
}'
```

Response

```json
{
  "model": "jev-1.13.0",
  "answers": {
    "is_refund_request": {"type": "noul", "noul": 0.99},
    "urgency": {
      "type": "choice",
      "choice": "high",
      "confidence": 1.0,
      "probabilities": {"low": 0.0, "high": 1.0}
    },
    "frustration": {
      "type": "score",
      "score": 0.95,
      "confidence": 0.86,
      "legend": {"0": "calm", "1": "mildly annoyed", "2": "angry"},
      "probabilities": {"0": 0.07, "1": 0.91, "2": 0.02}
    }
  },
  "usage": {"input_tokens": 391, "output_tokens": 67}
}
```

Changing `"model"` to `"luna"` asks OpenAI instead and still returns System One answers keyed by question name

| Field | Type | Description |
|-------|------|-------------|
| `model` | string | A proxy model name, or `<provider>/<model>` in the SDK |
| `state` | string, object or array | The thing being judged, such as a support ticket, a document or a chat transcript |
| `questions` | object | 1 to 128 named questions. Each key becomes a key in `answers` |
| `images` | array, optional | Image URLs or data URLs, with provider support and rules in [Image input](#image-input) |
| `assets` | object, optional | Images keyed by a name you use in `state`, each `{"type": "image", "format": "png", "jpg" or "jpeg", "data_base64": ...}`. TypeSafe, with the [images header](#typesafe-images-box-questions-and-long-context), and [Eevo](#eevo) |
| `audio` | array, optional | Up to 4 audio clips, with the rules in [Audio and video input](#audio-and-video-input) |
| `videos` | array, optional | Up to 2 video clips, with the rules in [Audio and video input](#audio-and-video-input) |

Every question has a `type` and an optional `instructions` field. Extra fields on a question are forwarded to System One providers unchanged

| `type` | `criteria` | Answer fields |
|--------|------------|---------------|
| `noul` | Optional object with `true` and `false` descriptions. A noul question needs `instructions` or `criteria` | `noul`: probability that the answer is true |
| `choice` | Required object mapping 1 to 255 labels to descriptions | `choice`, `confidence`, `probabilities` per label, or on [Eevo](#eevo) with `"multiple": true`, `multiple`, `choices` and `probabilities` |
| `score` | Required array of 1 to 10 levels, lowest first | `score` (0 to levels - 1), `confidence`, `legend`, `probabilities` per level |
| `box` | None. TypeSafe `jev-1.14.0` and `jev-preview` with the [images header](#typesafe-images-box-questions-and-long-context), Eevo, or a deployment with [`supports_box_questions: true`](#box-questions-on-other-deployments) and, on TypeSafe, the same header | `box` with `top`, `bottom`, `left` and `right`, `confidence`, and `found` on [Eevo](#eevo) |

On both routes, requests that break these rules, such as no questions at all, duplicate choice values or a `score` question with 11 levels, are rejected by LiteLLM with a 400 before any provider is called

### Ask every question in one request

TypeSafe Jev answers all the questions in a request in parallel, so extra questions usually add little to the response time. That makes it faster to send every question your code might need in one call, including ones that only matter for some outcomes, than to ask a follow-up after you read the first answer. TypeSafe calls this pattern [speculative fan-out](https://docs.typesafe.ai/patterns/fan-out)

The example below triages a support ticket. `bug_severity` and `has_reproducible_steps` only matter when the ticket is a bug report, and `refund_requested` only matters for billing. The code reads `category` first and ignores the answers that do not apply

```python showLineNumbers title="Triage a ticket with one request"
import os
import litellm

os.environ["TYPESAFE_API_KEY"] = ""

response = litellm.systemone(
    model="typesafe/jev-latest",
    state=(
        "The export button crashes the app every time I click it on the invoices page. "
        "Steps: open Invoices, click Export CSV, app freezes. "
        "This is the third time this week and I'm losing patience."
    ),
    questions={
        "category": {
            "type": "choice",
            "instructions": "What kind of support ticket is this?",
            "criteria": {"bug_report": None, "billing": None, "feature_request": None},
        },
        "bug_severity": {
            "type": "score",
            "instructions": "How severe is the bug?",
            "criteria": ["cosmetic", "degraded but usable", "feature unusable"],
        },
        "has_reproducible_steps": {
            "type": "noul",
            "instructions": "Does the ticket give steps to reproduce the problem?",
        },
        "refund_requested": {"type": "noul", "instructions": "Is the customer asking for a refund?"},
        "frustration": {
            "type": "score",
            "instructions": "How frustrated is the customer?",
            "criteria": ["calm", "annoyed", "angry"],
        },
    },
)

answers = response.answers

if answers["category"].choice == "bug_report":
    if answers["bug_severity"].score > 1.5 and answers["has_reproducible_steps"].noul > 0.6:
        print("escalate to engineering")
    else:
        print("add to the bug backlog")
elif answers["category"].choice == "billing":
    if answers["refund_requested"].noul > 0.7:
        print("send to billing, refund likely")
    else:
        print("send to billing")
elif answers["category"].choice == "feature_request":
    print("log the feature request")

if answers["frustration"].score > 1.5:
    print("flag for a priority response")
```

For this ticket the model picks `bug_report` with a severity score of 2.0 and a 0.98 probability of reproducible steps, so the code prints `escalate to engineering` and `flag for a priority response`, and never looks at `refund_requested`. The same `questions` map works as the JSON body of `POST /v1/systemone` on the proxy. A request takes up to 128 questions, and you pay for the tokens of every question you send, used or not

## Audio and video input

Gemini Decision 1, Gemini Decision 2 and Cloudflare Clef-omni will take audio and video clips along with the text. You send the clips in the top level `audio` and `videos` fields (adjacent to `state` on `/v1/systemone` or adjacent to `input` on `/v1/decisions`). A request can contain up to 4 audio clips and up to 2 video clips. Each clip is a base64 data URL (e.g. `data:audio/wav;base64,...` or `data:video/mp4;base64,...`) with no media type parameters (e.g. `;codecs=` prior to `;base64`), or an object (e.g. `{"content_type": "audio/wav", "base64": "..."}`). `null` or an empty list indicates no clips of that type. A clip in any other form or a request with more clips than permitted will result in a 400 prior to the provider being called. LiteLLM will validate the number of clips, their form and that the audio clip's media type begins with `audio/` and the video clip's with `video/`. Any limits on clip length, size and exact format are the provider's.

```yaml showLineNumbers
model_list:
  - model_name: clef-omni
    litellm_params:
      model: cloudflare/clef-omni
      api_key: os.environ/CLOUDFLARE_API_KEY
```

The proxy also needs `CLOUDFLARE_ACCOUNT_ID`, or an `api_base` on the deployment, as for the other Clef models. Build the request with `jq`, so a long clip does not have to fit on the command line

```bash showLineNumbers
base64 < call.wav | tr -d '\n' > call.b64

jq -n --rawfile clip call.b64 '{
  model: "clef-omni",
  state: "Listen to the attached call recording.",
  audio: [{content_type: "audio/wav", base64: $clip}],
  questions: {
    asks_for_refund: {type: "noul", instructions: "Does the caller ask for a refund?"}
  }
}' > request.json

curl -X POST 'http://0.0.0.0:4000/v1/systemone' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-H 'Content-Type: application/json' \
-d @request.json
```

LiteLLM looks at the cost map to work out which models get the clips and in that scenario the cost map marks `gemini/gemini-decision-1`, `gemini/gemini-decision-2`, `vertex_ai/gemini-decision-2` and `cloudflare/clef-omni`, and marks `bivia/dec-1` and `bivia/bivia` for audio clips only. The cost map bundled in the versions prior to `v1.116.0-rc.1` doesn't have `gemini/gemini-decision-2` in it so a proxy using that map would require [the deployment flags on the Gemini page](./providers/gemini.md#decisions). Clips being sent to another model get a 400 which names either `audio` or `videos` prior to the provider even being called. With `drop_params` on, LiteLLM just drops the clips (whether they're malformed or not) and passes the rest of the request on. Deployments on `openai/` and `azure/` will just reject the clips regardless of what the flags say.

### Audio and video on other deployments

<SinceVersion v="1.110.0" />

To send clips to a deployment the cost map does not mark, set `supports_audio_input: true`, `supports_video_input: true` or both in the deployment's `model_info`. To stop one kind of clip on a deployment the cost map marks, set its flag to `false`. This deployment keeps video on `cloudflare/clef-omni` and turns audio off.

```yaml showLineNumbers
model_list:
  - model_name: clef-omni-video-only
    litellm_params:
      model: cloudflare/clef-omni
      api_key: os.environ/CLOUDFLARE_API_KEY
    model_info:
      supports_audio_input: false
```

Each flag wins over the cost map for its own kind of clip. `true` turns that kind on for the deployment, and `false` turns it off, even on `cloudflare/clef-omni`, so a clip to it gets the same 400, or the same drop with `drop_params` on, as a clip to a model without audio or video support. A deployment without a flag uses the cost map for that kind. The flags count only on a decision model. When the deployment sets `mode`, it must be `decisions` or `evaluation`. When it does not, the cost map's mode for the model must be one of those, or the cost map must not list the model. So a chat deployment's `supports_audio_input`, which describes chat input, does not turn clips on. The value must be a boolean. Any other value, such as the string `"true"`, does not turn clips on and can turn them off, on that deployment and on its unflagged siblings. The note on wildcard deployments under [Box questions on other deployments](#box-questions-on-other-deployments) applies to these flags too. A deployment without a flag can pick up the value set on another deployment of the same provider and model, so one `false` can turn clips off on its unflagged siblings too, and that value can stay after the deployment that set it is removed. When several deployments set different values, the value an unset one gets depends on their order in the config, so when one deployment of a model sets a flag, set it on every deployment of that model. In the SDK, pass `model_info={"supports_audio_input": True}`.

In a load-balanced group, a request with clips goes only to the deployments that take them, by their own flags or by the cost map, and requests without clips still use every deployment. A deployment with `drop_params` on stays in the pick and drops the clips it does not take. When no deployment in the group takes the clips, the request goes to the whole group and gets the 400 that names `audio` or `videos`. With `drop_params: true` in `litellm_settings` or in `router_settings.default_litellm_params`, every deployment counts as taking clips, so clip requests go to the whole group and the deployments that do not take them drop the clips and answer without them. To keep clip requests on deployments that read the clips, put those deployments in a model group of their own and send clip requests to that group.

The flags only control what LiteLLM sends. Check that the provider reads the clips before you set `true` on a deployment, since LiteLLM sends them whether the provider uses them or not. For example, as of October 2026 OpenRouter's `cloudflare/clef-omni` route takes the clips and answers as if none were sent, so send clips to Clef-omni through `cloudflare/clef-omni`.

Before `v1.110.0`, LiteLLM does not apply these flags per deployment. The SDK ignores them. On the proxy, a flag can change clips for every deployment of the same model, or do nothing, depending on how the model name is written. A request with clips to a load-balanced group can also go to a deployment that does not take them and get the 400 that names `audio` or `videos`.

## TypeSafe images, box questions and long context

TypeSafe Jev 1.14 reads images and answers `box` questions, and TypeSafe keeps both behind opt-in request headers. The proxy forwards any client header that starts with `TypeSafe-Danger-Zone-` to TypeSafe deployments and to no other provider.

| Header | What it turns on |
|--------|------------------|
| `TypeSafe-Danger-Zone-Images: true` | Images in `assets` on `/v1/systemone`, `input_image` parts on `/v1/decisions`, and `box` questions on both |
| `TypeSafe-Danger-Zone-Long-Context: true` | Requests over TypeSafe's default limit of 64k tokens per request and 32k per question |

Name each image in `assets` and use that name in `state`, since TypeSafe rejects an asset the state never mentions. This request asks whether a photo shows a red square and where it is

```bash showLineNumbers
curl -X POST 'http://0.0.0.0:4000/v1/systemone' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-H 'Content-Type: application/json' \
-H 'TypeSafe-Danger-Zone-Images: true' \
-d '{
  "model": "jev-1.14.0",
  "state": {"photo": "photo-7f3a9c"},
  "assets": {
    "photo-7f3a9c": {"type": "image", "format": "png", "data_base64": "<BASE64_PNG>"}
  },
  "questions": {
    "has_red_square": {"type": "noul", "instructions": "Is there a red square in `photo`?"},
    "red_square": {"type": "box", "instructions": "the red square in `photo`"}
  }
}'
```

The box edges are fractions of the image height and width, measured from the top left corner

```json
{
  "model": "jev-1.14.0",
  "answers": {
    "has_red_square": {"type": "noul", "noul": 0.99},
    "red_square": {"type": "box", "box": {"top": 0.11, "bottom": 0.51, "left": 0.49, "right": 0.83}, "confidence": 0.94}
  },
  "usage": {"input_tokens": 756, "output_tokens": 39}
}
```

On `/v1/decisions`, send the images as `input_image` parts with the same header. LiteLLM turns each PNG or JPEG into an asset named `litellm_image_1`, `litellm_image_2` and so on by position, puts that name where the image was in the text, and downloads image URLs first. With 10 or more images every number has the same width, from `litellm_image_01` to `litellm_image_10`, and a repeated image reuses its first name and is sent once. TypeSafe reads a name written in a question as another use of that image and bills it again. A `box` question comes back as `{"type": "box", "name": ..., "box": {...}, "confidence": ...}` in its place in `answers`.

Without a deployment flag, `box` works on `jev-1.14.0` and `jev-preview`, and only with the images header, even when the request has no image. A box question to another model, `jev-1.13.0` and `jev-latest` included, or without the header gets a 400 before the provider is called, or with `drop_params` on, LiteLLM drops the question. A deployment's [`supports_box_questions`](#box-questions-on-other-deployments) flag changes which models take box questions, but a TypeSafe deployment still needs the header. A dropped question comes back as `{"type": "refusal"}` on `/v1/decisions` and is left out of `answers` on `/v1/systemone`. Without the images header, `assets` and `input_image` parts get the same 400 or drop on TypeSafe that they get on providers without image input, and with `drop_params` on, LiteLLM also drops any `assets` entry it cannot read and keeps the rest.

In the SDK, pass the headers in `extra_headers`

```python showLineNumbers
import litellm

response = litellm.systemone(
    model="typesafe/jev-1.14.0",
    state={"photo": "photo-7f3a9c"},
    assets={"photo-7f3a9c": {"type": "image", "format": "png", "data_base64": "<BASE64_PNG>"}},
    questions={"red_square": {"type": "box", "instructions": "the red square in `photo`"}},
    extra_headers={"TypeSafe-Danger-Zone-Images": "true"},
)
print(response.answers["red_square"].box)
```

### Box questions on other deployments

LiteLLM reads the cost map to decide which models take `box` questions. The cost map marks the [Eevo](#eevo) models and several TypeSafe versions, among others, and `/v1/model/info` shows `supports_box_questions: true` on each model it marks. To send box questions to a deployment the cost map does not mark, set `supports_box_questions: true` in the deployment's `model_info`.

```yaml showLineNumbers
model_list:
  - model_name: jev
    litellm_params:
      model: typesafe/jev-latest
      api_key: os.environ/TYPESAFE_API_KEY
    model_info:
      supports_box_questions: true
```

TypeSafe still needs the [images header](#typesafe-images-box-questions-and-long-context) for box questions. Send it with each request as shown above, or set it in the deployment's `extra_headers`. A deployment on another route that calls TypeSafe's API must use `extra_headers`, since the proxy forwards the client's TypeSafe headers only to `typesafe/` deployments.

The deployment flag wins over the cost map. `true` turns box questions on for that deployment, and `false` turns them off, even on `jev-1.14.0` and `jev-preview`, so a box question to it gets the same 400, or the same drop with `drop_params` on, as one to a model without box support. A deployment without the flag uses the cost map. The value must be a boolean. Any other value, such as the string `"true"`, counts as no flag, so that deployment uses the cost map and other deployments are not affected. On a wildcard deployment such as `typesafe/*`, the flag applies to every model the deployment matches. In the SDK, pass `model_info={"supports_box_questions": True}`. The proxy ignores a `model_info` field at the top level of a request body.

The flag only controls what LiteLLM sends, and the provider still has to answer. With the flag on, LiteLLM sends box questions even when `drop_params` is on, so a model that refuses them fails the whole request with the provider's error. `typesafe/jev-latest` is an alias TypeSafe can move to another model, and it answers box questions while it serves `jev-1.14.0`, which each response names in its `model` field. OpenAI does not answer box questions, so a flagged OpenAI deployment still fails with the 400 OpenAI returns for a box question to `gpt-6-luna`. Check that a self-hosted server, or a hosted route to Jev such as OpenRouter's or Databricks', answers box questions before you set the flag on it.

A deployment that leaves the flag unset can pick up a `true` set on another deployment of the same provider and model, so one `true` turns box questions on for its unflagged siblings too. Only `true` reaches other deployments, so a `false` changes only the deployment that sets it, a non-boolean value changes no deployment, and the order of the deployments in the config does not matter. Once no deployment of that provider and model sets `true`, for example after you delete the last one or change its flag, its unflagged siblings use the cost map again as soon as the proxy loads the change. When one deployment of a model sets the flag, set it on every deployment of that model. Before `v1.111.0-rc.1`, every value reaches the unflagged siblings, so one `false` or non-boolean value can turn box questions off on them too, that value can stay after the deployment that set it is removed, and when several deployments set different values, the value an unset one gets depends on their order in the config. Before `v1.107.0-rc.1`, a deployment's own value does not win over the other deployments of the same provider and model, so `true` and `false` cannot be mixed on one provider and model.

## SDK usage

The SDK has one function per request format. `litellm.decisions` takes the OpenAI Decisions shape (`input`, a `questions` list and an optional `safety_identifier`) and returns the OpenAI response, with `answers` as a list. `litellm.systemone` takes the System One shape (`state` and a `questions` mapping keyed by question name) and returns the System One response, with `answers` keyed by question name. Both work with every supported provider, so you pick the function by the request shape you write, not by the provider you call.

```python showLineNumbers title="OpenAI Decisions format" keep-model-ids
import os
import litellm

os.environ["OPENAI_API_KEY"] = ""

response = litellm.decisions(
    model="openai/gpt-6-luna",
    input="Customer wrote: I was charged twice for my order #4411 and want one of the charges refunded today.",
    questions=[
        {"type": "predicate", "name": "is_refund_request", "instructions": "Is the customer asking for a refund?"},
    ],
)
print(response.answers[0].probability)
print(response.usage)
```

```python showLineNumbers title="System One format"
import os
import litellm

os.environ["TYPESAFE_API_KEY"] = ""

response = litellm.systemone(
    model="typesafe/jev-latest",
    state="Customer wrote: I was charged twice for my order #4411 and want one of the charges refunded today.",
    questions={
        "is_refund_request": {"type": "noul", "instructions": "Is the customer asking for a refund?"},
    },
)
print(response.answers["is_refund_request"].noul)
```

The async versions are `litellm.adecisions` and `litellm.asystemone` and take the same arguments.

```python showLineNumbers
import asyncio
import os
import litellm

os.environ["TYPESAFE_API_KEY"] = ""

async def main():
    response = await litellm.asystemone(
        model="typesafe/jev-latest",
        state="Customer wrote: I was charged twice for my order #4411 and want one of the charges refunded today.",
        questions={
            "is_refund_request": {"type": "noul", "instructions": "Is the customer asking for a refund?"},
        },
    )
    print(response.answers["is_refund_request"].noul)

asyncio.run(main())
```

All four functions also accept `safety_identifier`, `api_key`, `api_base`, `timeout`, `custom_llm_provider`, `extra_headers`, `model_info`, and the `audio` and `videos` clips described in [Audio and video input](#audio-and-video-input). `litellm.systemone` and `litellm.asystemone` also take `images`, a list of image URLs or data URLs, and `assets`, the TypeSafe image map described in [TypeSafe images, box questions and long context](#typesafe-images-box-questions-and-long-context). Passing `images` to `litellm.decisions` raises a `BadRequestError` unless `drop_params` is on, since the OpenAI format carries images as `input_image` parts. Passing `input` to `litellm.systemone` raises a `BadRequestError` that points at `litellm.decisions`. Passing `state` to `litellm.decisions` still works for existing callers, it sends the System One format and emits a `UserWarning` that points at `litellm.systemone`. A model whose prefix is not one of the supported providers fails with a `BadRequestError` that lists the supported ones.

Through the Router the same split applies: `router.decisions` and `router.adecisions` take the OpenAI shape, `router.systemone` and `router.asystemone` take the System One shape. On the proxy, `/v1/systemone` requests are logged with call type `asystemone` and `/v1/decisions` requests with `adecisions`.

:::info Upgrading from v1.104.x
In v1.104.2 through v1.104.x, `litellm.decisions` accepted both shapes and picked the format from whether you passed `input` or `state`. Those calls keep working unchanged, with a `UserWarning`. Rename `litellm.decisions(state=...)` to `litellm.systemone(state=...)` when convenient, the arguments stay the same.
:::

### Send decision calls through a LiteLLM proxy

Give a model the `litellm_proxy/` prefix to send the call to another LiteLLM proxy. `litellm.decisions` calls go to that proxy's `/v1/decisions` and `litellm.systemone` calls go to its `/v1/systemone`, so the proxy's virtual key needs access to the route you call. The answer has the fields a direct call to that model returns, and the call's cost is the proxy's `x-litellm-response-cost` header, else the cost map price of the model after the prefix.

```python showLineNumbers title="SDK through a LiteLLM proxy"
import os
import litellm

os.environ["LITELLM_PROXY_API_BASE"] = "https://litellm.example.com"
os.environ["LITELLM_PROXY_API_KEY"] = "sk-..."

response = litellm.systemone(
    model="litellm_proxy/jev",
    state="Customer wrote: I was charged twice for my order #4411 and want one of the charges refunded today.",
    questions={
        "is_refund_request": {"type": "noul", "instructions": "Is the customer asking for a refund?"},
    },
)
print(response.answers["is_refund_request"].noul)
```

`use_litellm_proxy=True` on the call, or `litellm.use_litellm_proxy = True`, sends a model without the prefix to the same proxy. A `drop_params` you pass on the call goes to the proxy too, while the global `litellm.drop_params` stays local.

On a proxy, a `litellm_proxy/` deployment forwards decision calls to the LiteLLM proxy its `api_base` names. The deployment's own `drop_params` goes to that proxy too, while `drop_params` in `litellm_settings` stays local.

```yaml showLineNumbers
model_list:
  - model_name: jev
    litellm_params:
      model: litellm_proxy/jev
      api_base: https://litellm.example.com
      api_key: os.environ/UPSTREAM_LITELLM_KEY
    model_info:
      mode: decisions
```

## Limits

OpenAI requires `instructions` on every question and at least 2 choices or score levels. When a System One question without `instructions` goes to an OpenAI model, LiteLLM fills in a generic one such as "Which choice best fits the input?", and a noul question's `criteria` are folded into the instructions OpenAI sees. A choice with one label or a score with one level has no OpenAI equivalent, so LiteLLM rejects it with a 400 before OpenAI is called

A choice question cannot have both a boolean value and a string with the same text, such as `true` and `"true"`, because System One providers key choices by their text. LiteLLM rejects that request with a 400

vLLM takes at most 64 questions per request, 26 options per `choice` and 10 levels per `score`, as listed in the Limits section of its [Structured Decisions](https://github.com/vllm-project/vllm/blob/v0.32.0/docs/serving/online_serving/structured_decisions.md#limits) docs

## Try it in the Admin UI

### Add a decision model

Go to **Models + Endpoints**, open the **Add Model** tab and pick the provider, for example OpenAI. Pick the decision model under **LiteLLM Model Name(s)**, for example `gpt-6-luna`, and a **Decision model** note confirms the pick and links to the Decisions playground. Enter the provider credentials as you would for any other model, then click **Add Model**. The model then answers on `/v1/decisions` and `/v1/systemone` under its public model name. Providers that need an endpoint URL, such as Databricks and Microsoft Foundry, take it in the **API Base** field, matching the `api_base` in the [proxy setup](#proxy-setup). The optional **Mode** dropdown has a **Decisions - /v1/decisions** entry from `v1.107.0-rc.1`, named **Evaluation - /v1/decisions** in `v1.106.0`, for health checking the model over `/v1/decisions`.

<Image img={require('../img/decisions_add_model.png')} alt="Add Model with OpenAI and gpt-6-luna picked, showing the Decision model note" />

### Decisions playground

The Playground **Decisions** tab (Beta) sends requests to both routes. Open it at `LITELLM_PROXY_BASE_URL/ui/?page=llm-playground&tab=system-one`, or go to **Playground** and pick **Decisions**. The **Endpoint** selector picks `/v1/decisions` (OpenAI Decisions format) or `/v1/systemone` (System One format). The **Model** selector lists the decision models in your `model_list`, such as `jev` from the [proxy setup](#proxy-setup), and a proxy with no decision models shows an **Add a decision model** link instead. An OpenAI decision model such as `luna` is listed once its `model_info` sets `mode: evaluation`.

```yaml showLineNumbers keep-model-ids
model_list:
  - model_name: luna
    litellm_params:
      model: openai/gpt-6-luna
      api_key: os.environ/OPENAI_API_KEY
    model_info:
      mode: evaluation
```

**API key** picks the key. **Current UI Session** uses your dashboard login, and **Virtual Key** attributes the call to a key you paste. **Load example** fills in one of four requests: **Triage a bug report**, **Route a support ticket**, **Moderate a forum comment** or **Score a sales lead**. The form starts empty, and the eraser button clears it. Type the text the model should read into **Input**, then give each question a **Name**, an **Answer type** and **Instructions**. The answer types are **Choice**, **Yes / no** and **Score** on `/v1/systemone`, and **Predicate**, **Choice** and **Score** on `/v1/decisions`, which also takes an optional **Safety identifier**. **Add question** adds a card, and the trash buttons remove questions, options and levels. The **cURL** tab shows the same request as a curl command that follows your edits, and **Copy cURL** copies it once the form has no issues. The form only takes text, so send image, audio and video input with curl or the SDK.

Problems the form can catch, such as an empty **Input**, are listed above **Send**, which stays disabled until they are fixed. Others come back from the provider when you send, such as a `/v1/systemone` yes / no question with no instructions and no **Yes means** or **No means**. Once the call returns, each question shows its answer and probabilities, and the **Response** header shows the latency, the model name from the response and the token usage. **Raw response** opens the JSON body. An error, such as a 401 for a bad key, shows **Decisions request failed** and the error message instead of the answers.

<Image img={require('../img/decisions_playground_systemone.png')} alt="Decisions playground with /v1/systemone and the jev model picked, the bug report triage example in the Form tab and its answers" />

<Image img={require('../img/decisions_playground_openai.png')} alt="Decisions playground with /v1/decisions and the luna model picked, the bug report triage example with choice, predicate and score questions and its answers" />

The tab is in `v1.106.0` and later, and not in `v1.104.2` or `v1.105.0`. `v1.106.0` starts with the first example filled in, picks others from a dropdown instead of **Load example**, and labels the eraser **Clear**.

## Use a decision model as a guardrail

The [Decision Model guardrail](./proxy/guardrails/decision_model.md) asks any [supported decision model](#supported-providers) yes/no questions you write about each request or response, and blocks or logs the call when a probability reaches its threshold

## Decision routes vs pass-through routes

The [OpenRouter pass-through](./providers/openrouter.md#through-the-openrouter-pass-through) at `/openrouter/alpha/decisions` forwards raw requests to OpenRouter only. `/v1/decisions` and `/v1/systemone` use the models in your `model_list`, so you can switch providers, load balance and set per-deployment keys without changing the request body

## Migrate from TypeSafe pass-through

The TypeSafe pass through is stripped in `v1.113.0`. Once you've upgraded to that version or later `/typesafe/...` will return a 404. Jev is available through `/v1/systemone` and `/v1/decisions`. You need to have a model deployment configured as the unified routes use `model_list` rather than just forwarding any old path through to TypeSafe.

Set `TYPESAFE_API_KEY` on the proxy and add this deployment to its config. Clients authenticate with a LiteLLM key in `LITELLM_API_KEY` (not the TypeSafe key).

```yaml showLineNumbers keep-model-ids
model_list:
  - model_name: jev
    litellm_params:
      model: typesafe/jev-1.14.0
      api_key: os.environ/TYPESAFE_API_KEY
```

For an existing System One request, change the path from `/typesafe/v1/systemone` to `/v1/systemone` and set `model` to the deployment name, `jev`. Leave `state` and the `questions` map as they are. For images, send the JSON rather than the multipart upload. PNG and JPEG images are base64 `assets` on `/v1/systemone` or `input_image` parts on `/v1/decisions`. Both of these require `TypeSafe-Danger-Zone-Images: true`.

Replace `<BASE64_PNG>` with the base64 bytes of a PNG (no data URL prefix). The asset name must be present in `state`.

```bash showLineNumbers
curl -X POST 'http://localhost:4000/v1/systemone' \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H 'Content-Type: application/json' \
  -H 'TypeSafe-Danger-Zone-Images: true' \
  -d '{
    "model": "jev",
    "state": {"photo": "photo-red"},
    "assets": {
      "photo-red": {"type": "image", "format": "png", "data_base64": "<BASE64_PNG>"}
    },
    "questions": {
      "red": {"type": "noul", "instructions": "Is the image mostly red?"}
    }
  }'
```

For OpenAI shaped requests use `/v1/decisions` with `input` and a questions array. In this case the PNG bytes require the `data:image/png;base64,` prefix. For JPEG use `format: "jpeg"` in assets or the `data:image/jpeg;base64,` prefix in an image URL.

```bash showLineNumbers
curl -X POST 'http://localhost:4000/v1/decisions' \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H 'Content-Type: application/json' \
  -H 'TypeSafe-Danger-Zone-Images: true' \
  -d '{
    "model": "jev",
    "input": [{
      "type": "message",
      "role": "user",
      "content": [
        {"type": "input_text", "text": "Inspect this photo."},
        {"type": "input_image", "image_url": "data:image/png;base64,<BASE64_PNG>"}
      ]
    }],
    "questions": [
      {"name": "red", "type": "predicate", "instructions": "Is the image mostly red?"}
    ]
  }'
```

These request shapes were tested via a 512x512 PNG through a live proxy and TypeSafe Jev 1.14.0. Both of the unified routes returned 200 on removal, the old pass-through route returned 404. See [TypeSafe images, box questions and long context](#typesafe-images-box-questions-and-long-context) for other image questions and opt-in headers. EU Jev, Laya, Bespoke and the OpenRouter pass-through are separate integrations and are not affected by this change.
