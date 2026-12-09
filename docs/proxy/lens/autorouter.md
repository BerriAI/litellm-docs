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

## Use the router

Set the `model` in your existing gateway request to the **Router name**, such as `lens-engineering`. The router classifies each new user message by work type and sends it to the matching model. Requests outside the listed work types use the fallback model.

To check a prompt's route in the LiteLLM dashboard, open **Models + Endpoints > Auto Router**, select the router, and use **Test Routing**. [Auto Router setup](/docs/auto_router/setup)
