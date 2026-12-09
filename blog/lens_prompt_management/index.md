---
slug: lens-prompt-management
title: "Prompt Management in LiteLLM Lens"
date: 2026-12-09T09:00:00
authors:
  - ishaan
description: "Version prompts, models, and runtime settings together in Lens. Review draft edits and promote or roll back without redeploying your application."
image: /img/blog/lens-prompt-management/hero.png
tags: [lens, prompt-management]
hide_table_of_contents: true
---

![Prompt Management in Lens. The editor shows the system prompt and model settings beside the assistant's before-and-after changes.](/img/blog/lens-prompt-management/hero.png)

Changing a system prompt can mean opening a code review and waiting for a deploy. If the change makes responses worse, you have to do it again. With **Prompt Management in Lens**, you can version prompts, models, and runtime settings together, then promote or roll back a version without redeploying your application.

Prompt Management is planned for the upcoming **LiteLLM 1.114.0** release.

{/* truncate */}

## Start with a prompt or a trace

Open **Lens → Prompt Management** and create a named prompt. Pick a gateway model, set its runtime parameters, and declare the variables your template uses. You can start from scratch for any application that calls a model. If you link a traced agent, you can import a system prompt from a recent run.

## Edit, review, and promote

Change the structured fields directly or ask the draft assistant to rewrite the template and adjust a setting. Its tool calls show a before-and-after diff for each change. The assistant edits the draft only. Save an immutable version when it is ready, compare it with the version active in staging or production, then confirm the promotion. To roll back, move the environment label to an earlier version. Lens records who moved the label, when, and between which versions.

## Use the active version from Python

The LiteLLM SDK resolves the production version by default and validates variables before rendering. Call it when your application starts a request or an agent run so it can pick up label changes.

```python
import litellm

config = litellm.get_agent_config(name="card-status")
system_prompt = config.prompt("system").render(card_tier="gold")
```

Use the rendered prompt in LangGraph or Claude Agent SDK, or use `config.completion_kwargs()` for a LiteLLM completion. With Lens tracing configured, the configuration ID and version let you see which revision a model call used.

Follow the [Prompt Management guide](/docs/proxy/lens/prompt-management) to connect your gateway, create a prompt, and try staging and rollback.
