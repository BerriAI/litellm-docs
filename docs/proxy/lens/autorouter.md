---
title: Build an autorouter from your traffic
sidebar_label: Build an autorouter
description: Use the work types in your Lens sessions to create a LiteLLM model that routes each new user message.
---

import {ReportScreenshot as LensScreenshot} from '@site/src/components/LensReports';

# Build an autorouter from your traffic

{/* keep-version-note: This workflow is available in Lens 0.13.0, which ships independently of the gateway. */}

If a team uses Claude Opus for both summaries and code reviews, Lens can suggest Haiku for the summaries and keep the reviews on Opus. You get one model name your team can call for both tasks.

## Create the router

1. Open **Lens** from your [LiteLLM gateway](./deployment/litellm.md). In the **Executive** view, open **Work** and select **Work type**. Choose the team and date range you want to use.
2. Select **Export as Autorouter**. The button appears when your selection includes sessions with difficulty ratings. If **Work** is locked, [configure the analysis models](./work.md#choose-work-categories) first.
3. Review the **Router name** and **Model family**. Lens suggests a model for each work type using its average difficulty. You can change any row to another model your gateway serves. **Expected savings** compares what the selected sessions cost with their estimated cost on the proposed models.
4. To let the team's keys call the router, leave **Add this model to team** selected for that team. With permission to add the model, select **Create autorouter**. Lens confirms **Autorouter created**. In **Demo data**, you can try the same steps without creating a gateway model.

<LensScreenshot src="/img/lens/work-autorouter-demo.png" alt="The Engineering team's export dialog maps code reviews to Claude Opus and summaries to Claude Haiku. Each row has a model selector." caption="Demo traffic for the Engineering team." maxWidth="min(96%, 810px)" />

## How Lens rates difficulty

When Lens analyzes a session for the [Work breakdown](./work.md), the **Decision model** answers two questions about it in the same call: which work type fits the session, and how hard that work is for an AI model to do correctly. The model rates the hardest part of the work itself, not how long the session ran, how many tools it called, or how well it went. It uses this five-level scale.

| Rating | Level | What it means |
| --- | --- | --- |
| 1 | Trivial | Any small model gets it right, such as a lookup, reformat, extraction, or one mechanical step. |
| 2 | Easy | A small model usually gets it right. One bounded task with a clear specification and a routine approach. |
| 3 | Moderate | Needs a capable general model. Several dependent steps or sources with a known approach and some judgment. |
| 4 | Hard | Needs a strong model. Open-ended diagnosis, design, or analysis where the approach must be worked out and weaker models go wrong. |
| 5 | Very hard | Only the strongest reasoning models do it reliably. Novel reasoning across many files, systems, or sources with subtle correctness constraints. |

The rating is the probability-weighted level, so a session the model splits evenly between Moderate and Hard rates 3.5. For each work type, the export dialog shows the average rating of the selected sessions as **Avg difficulty**, and that average picks one of four models from the chosen **Model family**.

| Avg difficulty | Tier | Anthropic | OpenAI | Gemini |
| --- | --- | --- | --- | --- |
| Below 2 | Low | `claude-haiku-latest` | `gpt-luna-latest` | `gemini-flash-lite-latest` |
| 2 to below 3 | Medium | `claude-sonnet-latest` | `gpt-terra-latest` | `gemini-flash-latest` |
| 3 to below 4 | High | `claude-opus-latest` | `gpt-sol-latest` | `gemini-pro-latest` |
| 4 and above | Very high | `claude-fable-latest` | `gpt-astra-latest` | `gemini-pro-latest` |

These are LiteLLM's `latest` aliases, so the gateway resolves each one to the newest model of that family. Keeping every tier in one family means a conversation changes model rarely. If your gateway does not serve a tier's model, pick one for that row yourself. The fallback model, used for requests outside the listed work types, is the tier for the session-weighted average difficulty across all rows.

The router itself does not rate difficulty at request time. It only classifies each new user message into one of the work types, so the difficulty Lens measured on past sessions decides where that message goes.

## Use the router

Set the `model` in your existing gateway request to the **Router name**, such as `lens-engineering`. The router classifies each new user message by work type and sends it to the matching model. Requests outside the listed work types use the fallback model.

To check a prompt's route in the LiteLLM dashboard, open **Models + Endpoints > Auto Router**, select the router, and use **Test Routing**. [Auto Router setup](/docs/auto_router/setup)
