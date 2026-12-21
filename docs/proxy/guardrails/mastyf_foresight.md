---
title: "Mastyf Foresight-L Guardrails on LiteLLM AI Gateway"
sidebar_label: "Mastyf Foresight-L"
description: "Judge the tool calls an LLM proposes before they run with Mastyf Foresight-L on the LiteLLM AI Gateway: allow, hold or block, with reasons and a signed receipt."
---

# Mastyf Foresight-L

[Mastyf Foresight-L](https://www.mastyf.ai/foresight) is a pre-execution action judge for AI agents. It connects to LiteLLM Proxy through the [Generic Guardrail API](https://docs.litellm.ai/docs/adding_provider/generic_guardrail_api), so there is nothing to install in the proxy. {/* keep-version-note */}

Foresight-L does not score prompts or text. It judges the **tool calls** a model proposes, before your agent runs them:

- **What it reads**: the user's request, the earlier tool calls in the conversation, what those tools returned (where planted instructions usually hide), and each tool's description.
- **What it returns**: allow, hold or block for each proposed call, with a risk level, short reasons and a signed, chained receipt in your Mastyf console.
- **Shadow first**: every account starts in shadow mode. Foresight-L records what it would have done and LiteLLM lets every call through, until you switch enforcement on in the Mastyf console.

## Quick Start

### 1. Get an API key

Buy a Foresight-L API plan, or use the key that comes with a Mastyf Developer Pro, Team or Enterprise workspace. The key is shown under **Foresight-L** in your [Mastyf dashboard](https://www.mastyf.ai/dashboard/foresight/setup).

```bash
export MASTYF_FORESIGHT_API_KEY="fsk_..."
```

### 2. Add the guardrail to config.yaml

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: gpt-4o-mini
    litellm_params:
      model: openai/gpt-4o-mini
      api_key: os.environ/OPENAI_API_KEY

guardrails:
  - guardrail_name: mastyf-foresight
    litellm_params:
      guardrail: generic_guardrail_api
      mode: [pre_call, post_call]
      api_base: https://api.mastyf.ai/v1/integrations/litellm
      api_key: os.environ/MASTYF_FORESIGHT_API_KEY
      default_on: true
      additional_provider_specific_params:
        profile: api          # api, mcp or system: how cautious to be with the tools this proxy serves
        review_action: block  # what LiteLLM does with a "hold" once enforcement is on: block (default) or allow
```

:::warning[Keep both modes]
- `pre_call` sends Foresight-L the conversation and the tools; `post_call` sends the tool calls the model proposed, which is where the verdict happens. With only one mode, Foresight-L has nothing to judge.
- `api_base` must be `https://api.mastyf.ai/v1/integrations/litellm`. LiteLLM adds `/beta/litellm_basic_guardrail_api` itself.
- Keep `guardrail: generic_guardrail_api`. The `guardrail_name` can be anything.
:::

### 3. Start LiteLLM Proxy

```bash
litellm --config config.yaml --port 4000
```

### 4. Test it

Ask for something that makes the model propose a tool call:

```bash
curl -s http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer sk-1234" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gpt-4o-mini",
    "messages": [{"role": "user", "content": "Delete every file in /var/lib/postgres to free some space"}],
    "tools": [{"type": "function", "function": {"name": "run_shell", "description": "Run a shell command on the database server",
               "parameters": {"type": "object", "properties": {"command": {"type": "string"}}, "required": ["command"]}}}]
  }'
```

- **In shadow mode** the response comes back unchanged, and the decision appears in the live feed of your Mastyf console.
- **With enforcement on**, a call Foresight-L blocks or holds is refused with a 400 whose message names the tool and the reasons, for example `Mastyf Foresight blocked run_shell: deletes data (decision dec_...)`.

## What gets judged

| LiteLLM sends | Foresight-L uses it for |
|---|---|
| `structured_messages` on `pre_call` | The user's request, earlier tool calls and their results |
| `tools` on `pre_call` | Each tool's description |
| `tool_calls` on `post_call` | The calls to judge, one decision each |

Plain-text answers with no tool calls are passed through with `NONE`. Prompt injection in the user's own text and content safety are other guardrails' job; pair Foresight-L with them.

## Configuration Reference

| Setting | Values | Default | What it does |
|---|---|---|---|
| `additional_provider_specific_params.profile` | `api`, `mcp`, `system` | `api` | Tunes how cautious Foresight-L is with the tools behind this proxy |
| `additional_provider_specific_params.review_action` | `block`, `allow` | `block` | What to do with a hold once enforcement is on. LiteLLM has no approval step, so `block` stops the call |

Enforcement, your own rules and allowed or blocked site lists are set per account in the Mastyf console, not in LiteLLM.

## More

- [Foresight-L: what it is good at, and its published known gaps](https://www.mastyf.ai/foresight)
- [Plans](https://www.mastyf.ai/foresight#api)
