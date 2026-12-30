# Outbound Requests and Offline Mode

LiteLLM makes the requests to your configured providers, callbacks, guardrails, secret managers and SSO servers. It also makes a few requests of its own to pull down the catalogs which are updated more frequently than LiteLLM itself is. This page details those requests and how you can turn them off in the case of air-gapped or egress-restricted deployments.

## Turn on offline mode

Set `LITELLM_OFFLINE_MODE=true` on the proxy to stop every request in the table below:

```shell
export LITELLM_OFFLINE_MODE=true
litellm --config config.yaml
```

Set it as an environment variable on every proxy instance. You can't set it in `config.yaml` as the model cost map loads prior to the config being read.

Only `true` will turn it on (in any letter case). Any other value (e.g. `1`, `yes`) will leave it off.

Offline mode freezes the model cost map at the point of the copy that came bundled with your version of LiteLLM so you'll be missing out on any newer models until you upgrade. The only exception to this is a `file://` `LITELLM_MODEL_COST_MAP_URL` <SinceVersion v="1.117.0" />. As reading from a local file requires no network at all, offline mode will still be able to load that. To keep the map up to date without having to open general egress see [Air-gapped and egress-restricted deployments](./keep_prices_up_to_date#air-gapped-and-egress-restricted-deployments).

## Requests offline mode stops

| What | Host | When | With offline mode on | Per-feature switch |
|---|---|---|---|---|
| Model cost map | `catalog.litellm.ai` (with fallback to `raw.githubusercontent.com`), or `LITELLM_MODEL_COST_MAP_URL` | Startup, `/reload/model_cost_map` and the scheduled cost map reload | Uses the copy that comes bundled with the package | `LITELLM_LOCAL_MODEL_COST_MAP=true` |
| Anthropic beta headers | `raw.githubusercontent.com`, or `LITELLM_ANTHROPIC_BETA_HEADERS_URL` | First Anthropic or Bedrock request that sends a beta header, `/reload/anthropic_beta_headers` and its scheduled reload | Uses the bundled copy | `LITELLM_LOCAL_ANTHROPIC_BETA_HEADERS=true` |
| Auto router presets | `raw.githubusercontent.com` or `LITELLM_AUTOROUTER_PRESETS_URL` | `/public/autorouter_presets` (called by the Admin UI auto router form) | use the bundled copy | `LITELLM_LOCAL_AUTOROUTER_PRESETS=true` |
| Policy templates | `raw.githubusercontent.com` | `/policy/templates` (these are the ones called by the Admin UI Policies page) | use the bundled copy | `LITELLM_LOCAL_POLICY_TEMPLATES=true` |
| Blog posts | `docs.litellm.ai`, or `LITELLM_BLOG_POSTS_URL` | `/public/litellm_blog_posts` (called by the Admin UI Home page and Blog menu) | use the bundled copy | `LITELLM_LOCAL_BLOG_POSTS=true` |
| Latest release | `docs.litellm.ai` and `api.github.com` | `/get/latest_release_info` (called by the Admin UI in the notifications bell) | Returns `null`, and so the upgrade notice doesn't appear | `LITELLM_DISABLE_LATEST_RELEASE_CHECK=true` |
| Codex catalog from OpenAI | `chatgpt.com` | A Codex `/v1/models` listing with a model whose deployments all send to `api.openai.com`, sent with that model's key and then hourly. | Uses the Codex release's own catalog. | `LITELLM_DISABLE_CODEX_OPENAI_CATALOG=true` |
| Breached password check | `api.pwnedpasswords.com` | Setting or changing a user password and password login | Skipped | `general_settings.password_policy_check_breached_passwords: false` |
| Hugging Face tokenizers | `huggingface.co` | Token counting for Llama 2 and Llama 3 models, including a deployment whose `base_model` is one of them | Counts using the OpenAI tokenizer instead | `litellm_settings.disable_hf_tokenizer_download: true` |
| Kimi K3 tokenizer | `huggingface.co` | Token counting for Bedrock Kimi K3 models | Reads the file from the local Hugging Face cache and will estimate the count if it's not already cached | `litellm_settings.disable_hf_tokenizer_download: true` |

The breached password check only sends the first 5 chars of the SHA-1 hash of the password, it never sends the password itself.

The model cost map is served from LiteLLM's dedicated CDN host (`catalog.litellm.ai`) so egress-restricted clusters can allowlist a single LiteLLM-owned domain instead of broad `raw.githubusercontent.com` access, with edge caching and ETag/304 support. During the transition period, LiteLLM automatically falls back to `raw.githubusercontent.com` if `catalog.litellm.ai` is unreachable and falls back to the bundled copy if both fail. The catalog endpoint records only coarse aggregate CDN metrics (LiteLLM surface and version from `User-Agent`, country, ASN, cache status, and request count) and does not log raw client IPs, persistent deployment identifiers, prompts, completions, API keys, or request payloads.

Offline mode overrides the per-feature settings. With offline mode on the breached password check is off regardless of whether `password_policy_check_breached_passwords` is `true` and the `*_URL` variables are ignored. To read a catalog from an internal mirror you need to have offline mode off, set that catalog's `*_URL` variable and turn off the other requests via their per-feature switches.

The bundled copies are as up to date as the installed version of LiteLLM. New model prices, new presets, new templates and the latest blog posts all come in when you upgrade.

## Requests offline mode doesn't stop

### Destinations you configure

Offline mode doesn't alter the requests to your destinations in your config (e.g. your LLM providers, your logging callbacks, your guardrail vendors, your secret managers, your SSO, your email and your alerting). It also doesn't alter any of the following:

- **Model info refresh.** For `openai`, `openai_like`, `text-completion-openai` and `hosted_vllm` deployments with an `api_base` the proxy will call `{api_base}/v1/models` every 5 minutes. Set `general_settings.disable_model_info_refresh: true` to stop it.
- **License check.** With `LITELLM_LICENSE` set the proxy will check the key against `license.litellm.ai` if it can't verify the key's signature locally.
- **Image URLs in requests.** When a request contains an image URL then token counting and a number of providers (e.g. Bedrock) will download it.

### Hugging Face model lookups

These model lookups can call `huggingface.co`, and no switch turns them off:

- **Model config.**: looking up the context window of an `huggingface/` model reads its `config.json`. If the host is unreachable the lookup returns nothing.
- For **Chat templates.** providers that construct a text prompt from the chat messages (e.g. SageMaker, vLLM, Replicate, Triton, watsonx and Bedrock invoke) the model's chat template is read. If the host is unreachable LiteLLM will fall back to a generic prompt format. Set a [custom prompt template](../completion/prompt_formatting) for the model to skip the lookup.
- For **Embedding task.** `huggingface/` embedding requests will look up the model's task and the request will fail if the host is unreachable. Send in `input_type` in the request to skip the lookup.

### Database tooling

The proxy runs migrations with the Prisma CLI:

- **Prisma CLI install.** On a pip install the very first start will download the Prisma CLI and its engines from `registry.npmjs.org` and `binaries.prisma.sh` and Node.js from `nodejs.org` if it's not already installed. The LiteLLM Docker images contain them and set `PRISMA_OFFLINE_MODE=true`.
- **Prisma version check.** The Prisma CLI checks `checkpoint.prisma.io` for updates. Set `CHECKPOINT_DISABLE=1` to stop it.

### Tokenizer files

LiteLLM bundles the `cl100k_base`, `o200k_base` and `p50k_base` tiktoken files. If you're doing token counting on a legacy model (e.g. `davinci`, `ada` or `gpt2`) it will download its tokenizer from `openaipublic.blob.core.windows.net`. To prevent this you can simply put the files in a folder and set `CUSTOM_TIKTOKEN_CACHE_DIR` to point at that folder.

### Callback packages

The `supabase`, `sentry` and `slack` callbacks will all run `pip install` if their package is missing. Install the package into the image instead.

### Browser requests

These are requests coming from the browser of the person using the Admin UI or the API docs, not from the proxy:

- **MCP server icons.** The MCP server catalog and the OpenAPI picker in the Admin UI pull their icons from `cdn.simpleicons.org` and `raw.githubusercontent.com`. If those are blocked the icons won't appear.

The Admin UI and the API reference at `/` both serve their own scripts. The API reference uses system fonts.
