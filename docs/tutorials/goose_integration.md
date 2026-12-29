---
title: Goose + LiteLLM Integration
description: Connect Goose CLI or Goose Desktop to LiteLLM Proxy using Goose's built-in LiteLLM provider for unified model access, prompt caching, and spend tracking.
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# Goose + LiteLLM Integration

[Goose](https://github.com/aaif-goose/goose) is an open-source AI agent (CLI and Desktop) under the Linux Foundation's Agentic AI Foundation (AAIF), originally built at Block. Goose ships a built-in `LiteLLM` provider that connects directly to LiteLLM Proxy, discovers models and context limits from `/model/info`, and enables automatic prompt caching for supported models.

Routing Goose through LiteLLM Proxy gives developers access to 100+ LLM providers from one endpoint while giving admins centralized virtual keys, budgets, rate limits, guardrails, and spend logs.

```
Goose (CLI / Desktop) -> LiteLLM Proxy -> LLM Providers (Anthropic, OpenAI, Bedrock, Vertex AI, etc.)
```

## Prerequisites

| Requirement | Notes |
| --- | --- |
| **Python {{python_min_version}}+** | Required if you are running LiteLLM Proxy locally (`python --version`) |
| **LiteLLM Proxy** | Running locally (e.g., `http://localhost:4000`) or at a hosted URL |
| **Upstream LLM API key** | At least one provider key (Anthropic, OpenAI, Gemini, Bedrock, etc.) |

## Step 1: Start LiteLLM Proxy

Install LiteLLM Proxy if you do not already have a running instance:

```bash
uv tool install 'litellm[proxy]'
```

Create a `litellm_config.yaml` file with the models you want to expose to Goose:

```yaml title="litellm_config.yaml"
model_list:
  - model_name: {{anthropic}}
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY

  - model_name: {{openai_large}}
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY

general_settings:
  master_key: sk-your-key
```

Export your upstream provider keys and start the proxy:

```bash
export ANTHROPIC_API_KEY="<your-anthropic-key>"
export OPENAI_API_KEY="<your-openai-key>"
litellm --config litellm_config.yaml --port 4000
```

Verify that the proxy and `/model/info` endpoint are reachable (Goose calls `/model/info` to discover models, context limits, vision support, and prompt caching metadata):

```bash
curl http://localhost:4000/model/info \
  -H "Authorization: Bearer sk-your-key"
```

## Step 2: Install Goose

Install either Goose CLI or Goose Desktop.

<Tabs>
<TabItem value="cli-unix" label="CLI (macOS / Linux)">

```bash
curl -fsSL https://github.com/aaif-goose/goose/releases/download/stable/download_cli.sh | bash
```

To install without launching the interactive setup immediately, pass `CONFIGURE=false`:

```bash
curl -fsSL https://github.com/aaif-goose/goose/releases/download/stable/download_cli.sh | CONFIGURE=false bash
```

On macOS you can also install the CLI with Homebrew:

```bash
brew install block-goose-cli
```

</TabItem>
<TabItem value="desktop" label="Desktop (macOS / Linux / Windows)">

On macOS, install Goose Desktop with Homebrew:

```bash
brew install --cask block-goose
```

For macOS, Linux (`.deb` / `.rpm`), or Windows installers, download the latest release from the [Goose installation guide](https://goose-docs.ai/docs/getting-started/installation/).

</TabItem>
<TabItem value="cli-windows" label="CLI (Windows PowerShell)">

```powershell
Invoke-WebRequest -Uri "https://raw.githubusercontent.com/aaif-goose/goose/main/download_cli.ps1" -OutFile "download_cli.ps1"
.\download_cli.ps1
```

</TabItem>
</Tabs>

## Step 3: Connect Goose to LiteLLM

Configure Goose using the CLI wizard, Goose Desktop, or environment variables.

<Tabs>
<TabItem value="cli" label="CLI (goose configure)">

Run the interactive configuration wizard:

```bash
goose configure
```

Select **Configure Providers**, choose **LiteLLM**, and enter your gateway details when prompted:

1. **LITELLM_API_KEY**: Your LiteLLM virtual key or `master_key` (e.g., `sk-your-key`).
2. **LITELLM_HOST**: Your LiteLLM Proxy root URL with no trailing path (e.g., `http://localhost:4000`).
3. **Model**: Pick one of the models returned from your proxy's `/model/info` endpoint (e.g., `{{anthropic}}`).

</TabItem>
<TabItem value="desktop" label="Goose Desktop">

Open Goose Desktop and go to **Settings** -> **Models** (or click **Connect to a Provider** on the welcome screen). Select **LiteLLM**, enter your **Host URL** (`http://localhost:4000`) and **API Key** (`sk-your-key`), and pick a model from your proxy.

</TabItem>
<TabItem value="env" label="Environment variables (headless / CI)">

You can override the provider and model per process with environment variables without running the interactive wizard:

```bash
export GOOSE_PROVIDER="litellm"
export GOOSE_MODEL="{{anthropic}}"
export LITELLM_HOST="http://localhost:4000"
export LITELLM_API_KEY="sk-your-key"
```

</TabItem>
</Tabs>

:::tip[Using a LiteLLM Virtual Key]
For team rollouts, generate a scoped [virtual key](../proxy/virtual_keys.md) in the LiteLLM Admin UI with per-user budgets, RPM/TPM limits, and allowed models instead of sharing `master_key`.
:::

## Step 4: Verify the Integration

Run a one-shot task from the CLI to confirm requests route through LiteLLM Proxy:

```bash
goose run -t "Reply with OK and confirm you are working."
```

Or launch an interactive coding session:

```bash
goose session
```

You should see the request logged in your LiteLLM Proxy terminal output and recorded under **Logs** in the LiteLLM Admin UI.

## Configuration Reference

Goose's built-in `LiteLLM` provider reads the following parameters from `goose configure`, your secrets store, or environment variables:

| Parameter | Required | Default | Description |
| --- | --- | --- | --- |
| `LITELLM_HOST` | Yes | `http://localhost:4000` | Base URL of your LiteLLM Proxy (root URL, no trailing path) |
| `LITELLM_API_KEY` | No | None | LiteLLM virtual key or master key, sent as `Authorization: Bearer <key>` |
| `LITELLM_BASE_PATH` | No | `v1/chat/completions` | Chat completions path appended to `LITELLM_HOST` |
| `LITELLM_CUSTOM_HEADERS` | No | None | Extra HTTP headers sent on every request (for example, `x-litellm-tags`) |
| `LITELLM_TIMEOUT` | No | `600` | Request timeout in seconds |
| `LITELLM_SUPPORTS_STREAMING` | No | `true` | Enable or disable streaming responses |

Goose stores non-secret provider settings in `~/.config/goose/config.yaml` (macOS/Linux) or `%APPDATA%\Block\goose\config\config.yaml` (Windows):

```yaml title="~/.config/goose/config.yaml (excerpt)"
active_provider: litellm
providers:
  litellm:
    enabled: true
    model: {{anthropic}}
    configured: true
```

### Model Discovery, Vision, and Prompt Caching

When connected through the `LiteLLM` provider, Goose queries `GET /model/info` on your proxy (with a 5-second timeout and 60-second failure cache) to read:

- `max_input_tokens` for the model's context limit. If a custom model does not report `max_input_tokens`, override it with `export GOOSE_CONTEXT_LIMIT=200000`.
- `supports_vision` for image input support.
- `supports_prompt_caching` for automatic Anthropic-style `cache_control` breakpoints. If `/model/info` does not return a value, Goose still enables prompt caching when the model name contains `claude`.

Goose skips wildcard model entries containing `/*` during `/model/info` discovery.

### Forwarding Tags or Metadata Headers

Pass LiteLLM tracking headers through `LITELLM_CUSTOM_HEADERS` to attribute Goose spend to specific tags or teams:

```bash
export LITELLM_CUSTOM_HEADERS='x-litellm-tags="goose,team-eng"'
```

See [Passing Request Headers](../proxy/request_headers.md) for all headers LiteLLM Proxy recognizes.

## Troubleshooting

**`401 Unauthorized` or `No api key passed in`**

Verify that `LITELLM_API_KEY` is set in your environment or saved via `goose configure` (Goose ignores API keys placed directly in `config.yaml`). Confirm the key works against your proxy:

```bash
curl http://localhost:4000/health/readiness \
  -H "Authorization: Bearer sk-your-key"
```

**`404 Not Found` on requests**

Make sure `LITELLM_HOST` points to the proxy root (for example `http://localhost:4000`) without `/v1` or `/chat/completions`, and leave `LITELLM_BASE_PATH` at its default `v1/chat/completions`. Do not mix `OPENAI_*` and `LITELLM_*` provider settings.

**Models missing from `goose configure`**

Goose fetches available models from `GET /model/info` and skips wildcard `/*` entries. Make sure your models are listed explicitly in `model_list` and that your key can read `/model/info`, or set `GOOSE_MODEL` directly to a `model_name` from your `litellm_config.yaml`.

**Request timeouts during long agent turns**

Raise `LITELLM_TIMEOUT` (in seconds) in Goose and set a matching `request_timeout` under `litellm_settings` in `litellm_config.yaml`.

## References

- [Goose documentation](https://goose-docs.ai/)
- [Goose Supported LLM Providers](https://goose-docs.ai/docs/getting-started/providers/)
- [LiteLLM Proxy configuration](../proxy/configs.md)
- [LiteLLM Virtual Keys](../proxy/virtual_keys.md)
