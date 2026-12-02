---
slug: gemini-4-neon-claude-code-codex
title: "How to Use Gemini 4 Neon in Claude Code and Codex"
date: 2026-12-01T12:00:00
authors:
  - misbah
description: "Run Gemini 4 Neon in Claude Code and Codex with lite claude and lite codex through the LiteLLM AI Gateway, then switch between Gemini, Claude and GPT models with /model."
card_title: "Gemini 4 Neon in Claude Code and Codex"
card_summary: "Point Claude Code and Codex at LiteLLM to use Gemini 4 Neon, then switch to Claude or GPT with /model."
image: ./hero.png
tags: [gemini, gemini-4-neon, claude code, codex, tutorial]
hide_table_of_contents: false
---

import Head from '@docusaurus/Head';
import Image from '@theme/IdealImage';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import QuickStartBox from '@site/src/components/QuickStartBox';
import NeonClaudeCodexHero from './Hero';

<Head>
  <meta property="og:video" content="https://docs.litellm.ai/img/blog/gemini-4-neon-claude-code-codex/hero.mp4" />
  <meta property="og:video:secure_url" content="https://docs.litellm.ai/img/blog/gemini-4-neon-claude-code-codex/hero.mp4" />
  <meta property="og:video:type" content="video/mp4" />
  <meta property="og:video:width" content="1280" />
  <meta property="og:video:height" content="720" />
</Head>

export const Hero = NeonClaudeCodexHero;

Claude Code speaks the Anthropic Messages API and Codex speaks the OpenAI Responses API, so neither can call Gemini 4 Neon on its own. Put the LiteLLM AI Gateway in between and launch both tools with the `lite` CLI: LiteLLM takes each tool's request format, sends it to Gemini, and tracks spend per key. The same setup lets you switch back to Claude or GPT models in the middle of a session.

{/* truncate */}

:::tip TL;DR

You run LiteLLM on your machine and add Gemini 4 Neon to it (step 1). Then you launch Claude Code or Codex through LiteLLM with the `lite` CLI (steps 2 to 4). The tool sends requests the way it always does, and LiteLLM translates them for Gemini. Once that works, add Claude and GPT models to the same LiteLLM and switch between all of them with `/model` (step 5).

:::

## 1. Add Gemini 4 Neon to LiteLLM

Gemini 4 Neon costs $3 per 1M input tokens and $15 per 1M output tokens on Google AI Studio ([pricing](https://models.litellm.ai/models/gemini-4-neon)). Add it with a config file or from the Admin UI.

<Tabs>
<TabItem value="config" label="Config file">

:::info New to LiteLLM?

You need [Docker](https://docs.docker.com/get-started/get-docker/) installed. LiteLLM reads its models from a `config.yaml` file. Make a new folder for it and create the file inside:

```bash
mkdir litellm && cd litellm
touch config.yaml
```

Start the proxy from this folder too, so Docker can find the file.

:::

Paste this into `config.yaml`. It tells LiteLLM to serve Gemini 4 Neon under the name `gemini-4-neon`:

```yaml title="litellm/config.yaml"
model_list:
  - model_name: gemini-4-neon
    litellm_params:
      model: gemini/gemini-4-neon
      api_key: os.environ/GEMINI_API_KEY
```

Then, from the same `litellm` folder, export your Gemini API key, generate a master key for the proxy, and start it. The `-v` flag hands your `config.yaml` to the container:

```bash
export GEMINI_API_KEY="<your-gemini-api-key>"
export LITELLM_MASTER_KEY="sk-$(openssl rand -hex 24)"

docker run -d \
  -p 4000:4000 \
  -e GEMINI_API_KEY \
  -e LITELLM_MASTER_KEY \
  -v $(pwd)/config.yaml:/app/config.yaml \
  ghcr.io/berriai/litellm:v1.109.1 \
  --config /app/config.yaml
```

Check that it's up with `curl http://localhost:4000/health/liveliness`. If it isn't, find the container with `docker ps -a` and run `docker logs <container-id>` to see why. Keep this terminal open: step 2 reads `LITELLM_MASTER_KEY` from it.

</TabItem>
<TabItem value="ui" label="Admin UI">

:::info New to LiteLLM?

The Admin UI needs the LiteLLM gateway and a database. This one command starts both on your machine with Docker:

<QuickStartBox variant="gateway" showTitle={false} source="blog-gemini-4-neon-claude-code-codex" />

It asks where to keep the files, then offers to copy the admin password and open the Admin UI for you. See the [Quickstart](/docs/proxy/docker_quick_start) for more.

:::

In the Admin UI at `http://localhost:4000/ui`, go to **Models + Endpoints → Add Model**, pick **Google AI Studio** as the provider and `gemini/gemini-4-neon` as the model. Set the public model name to `gemini-4-neon`, paste your Gemini API key further down the form, and click **Add Model**. The model is live without a restart.

<Image img={require('./ui-add_model.png')} dark={require('./ui-add_model_dark.png')} alt="The Add Model form with Google AI Studio as the provider and gemini/gemini-4-neon mapped to the public name gemini-4-neon" />

Then create a key for your coding tools under **Virtual Keys → Create New Key**. Name it, pick the models it can use, and copy the `sk-...` key it returns.

<Image img={require('./ui-create_key.png')} dark={require('./ui-create_key_dark.png')} alt="The Create New Key dialog with the key name claude-code-and-codex and the models gemini-4-neon and claude-opus-5-5 selected" />

</TabItem>
</Tabs>

## 2. Install the lite CLI

`lite` launches Claude Code and Codex with their traffic routed through your proxy. It sets the base URL and key each tool reads, so you don't have to edit `~/.claude/settings.json` or `~/.codex/config.toml` by hand.

```bash
uv tool install 'litellm[cli]==1.109.1'
lite config set base_url http://localhost:4000
```

Then give `lite` your key. If you used the config file, run this in the same terminal as step 1:

```bash
export LITELLM_PROXY_API_KEY="$LITELLM_MASTER_KEY"
```

If you used the Admin UI, use the virtual key you created:

```bash
export LITELLM_PROXY_API_KEY="sk-<your-virtual-key>"
```

If your gateway has [CLI sign-in](/docs/proxy/cli_sso) turned on, run `lite login` instead of exporting a key.

## 3. Use Gemini 4 Neon in Claude Code

```bash
lite claude --model gemini-4-neon
```

`lite claude` checks your key against the proxy, exports `ANTHROPIC_BASE_URL` and `ANTHROPIC_AUTH_TOKEN`, and starts Claude Code. Claude Code's own flags still work after `lite claude`, for example `lite claude --resume` to pick up your last session.

![Sketch: Claude Code and Codex send requests to the LiteLLM proxy, which sends Gemini-format requests to Gemini 4 Neon, in three steps](./claude-code-sketch.png)

## 4. Use Gemini 4 Neon in Codex

```bash
lite codex -m gemini-4-neon
```

`lite codex` points Codex at the proxy's `/v1/responses` endpoint with a custom provider, so you don't add one to `~/.codex/config.toml`. LiteLLM forwards each Responses API request to Gemini. See [Connect Codex CLI to LiteLLM](/docs/proxy/client_setup/codex_cli#lite-codex) for how it lists models.

## 5. Switch between Gemini, Claude and GPT

Add every model you want to the same proxy, for example `claude-opus-5-5` with `anthropic/claude-opus-5-5` and `gpt-6.2-astra` with `openai/gpt-6.2-astra`. Then run `/model` inside either tool.

**Claude Code:** `lite claude` turns on gateway model discovery, so `/model` lists every model your key can use, labeled **From gateway**. This needs Claude Code v2.1.129 or later.

**Codex:** `lite codex` writes the gateway's chat models to `~/.codex/litellm-models.json` on every launch, so `/model` lists them too.

![Sketch: switching between Claude Opus 5.5 and Gemini 4 Neon with /model after launching through lite, in three steps](./switch-sketch.png)

Spend for every model lands on the same key, so the **Usage** page shows what each switch cost.

## FAQ

### Do I need a Gemini API key?

Yes. Create one in [Google AI Studio](https://aistudio.google.com) and give it to LiteLLM, either as `GEMINI_API_KEY` or in the Admin UI form. Claude Code and Codex never see it; they only get your LiteLLM key.

### Can I use Claude, GPT and Gemini models together?

Yes. Add each model to the same LiteLLM proxy with its provider's API key, then switch between them with `/model` in Claude Code or Codex. You don't need a Claude or ChatGPT subscription for this.

### Is spend tracked when I switch models?

Yes. Every request goes through the proxy, so the **Logs** and **Usage** pages show the model and the key for each one.

### Can I limit which models a key can use?

Yes. Select the models when you create the virtual key. A key limited to `gemini-4-neon` and `claude-opus-5-5` only shows those two in `/model`.

## References

- [Use Claude Code with non-Anthropic models](/docs/tutorials/claude_non_anthropic_models)
- [Connect Codex CLI to LiteLLM](/docs/proxy/client_setup/codex_cli)
- [Run coding agents through the proxy with lite](/docs/proxy/management_cli#run-coding-agents-through-the-proxy)
- [Gemini 4 Neon pricing on models.litellm.ai](https://models.litellm.ai/models/gemini-4-neon)
