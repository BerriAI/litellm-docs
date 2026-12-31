---
slug: lens-prompt-management
title: "Prompt Management in LiteLLM Lens"
date: 2026-12-09T09:00:00
authors:
  - ishaan
description: "Save prompts and model settings in Lens, then promote or roll back the version your application uses."
image: /img/blog/lens-prompt-management/hero.png
tags: [lens, prompt-management]
hide_table_of_contents: true
---

With a connected LiteLLM Gateway, Prompt Management in Lens lets you save prompts and model settings together, then promote or roll back the version your application uses without redeploying it. Your application needs to resolve and use the settings at runtime.

Prompt Management has not shipped in a LiteLLM or Lens release. To try this preview, use a LiteLLM Gateway and Python SDK built from [LiteLLM PR #57389](https://github.com/BerriAI/litellm/pull/57389) with Lens built from [Lens PR #352](https://github.com/BerriAI/lens/pull/352).

{/* truncate */}

![Prompt Management in Lens. The editor shows the system prompt and model settings beside the assistant's before-and-after changes.](/img/blog/lens-prompt-management/hero.png)

## Start with a prompt or a trace

Open Lens in **Developer** view and create a named prompt in **Prompt Management**. Pick a gateway model, set its runtime parameters, and declare the variables your template uses. You can start from scratch. If you link a traced agent, you can import a captured system prompt from a recent run.

## Edit, review, and promote

Change the structured fields directly or ask the draft assistant to rewrite the template and adjust a setting. The assistant shows what changed in the draft without saving or promoting it. Save a version, review the diff against staging or production, and enter a reason before confirming deployment. If approval is enabled, request approval from another eligible proxy admin. To roll back, move the environment label to an earlier version. Lens records who moved the label, when, and between which versions.

## Use the active version from Python

The LiteLLM SDK resolves the production version by default and validates variables before rendering. Call it when your application starts a request or an agent run so it can pick up label changes.

```python
import litellm

config = litellm.get_agent_config(name="card-status")
system_prompt = config.prompt("system").render(customer_name="Sam", card_tier="gold")
```

Use the resolved model and rendered prompt in LangGraph or the Claude Agent SDK. For a LiteLLM completion, use `config.completion_kwargs("system", customer_name="Sam", card_tier="gold")` to include the saved completion settings. With Lens tracing configured, the configuration ID and version let you see which revision a model call used.

Follow the [Prompt Management guide](/docs/proxy/lens/prompt-management) to connect your gateway, create a prompt, and try staging and rollback.
