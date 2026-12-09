---
title: Work breakdown
description: Compare work types and models by spend, tokens, or sessions. Open a category to see the sessions behind it.
---

import {ReportScreenshot as LensScreenshot} from '@site/src/components/LensReports';

# Work breakdown

{/* keep-version-note: Lens ships independently of the LiteLLM gateway. */}

In the Executive view, open **Work**. Choose **Work type** and **Spend** to see which activities cost the most for the selected user or team. Switch to **Sessions** to see which activities people do most often

<LensScreenshot src="/img/lens/company-work-demo.png" alt="In the Work breakdown with Demo data on, code review accounts for 31.4% of spend across 32 sessions. Debugging has more sessions and a smaller share." maxWidth="min(100%, 960px)" />

Select a work type to open its [traces](./traces.md#inspect-a-run). The date range and user or team selection carry over. To compare models, choose **Model** and rank them by **Spend**, **Tokens**, or **Sessions**

To route future requests using these work types, [build an autorouter from your traffic](./autorouter.md).

## Choose work categories

**Work** stays locked until the analysis models are set. A workspace admin can open **Settings > Analysis models > Configure models**, choose the four model roles, and save. Lens uses the **Decision model** to classify sessions by work type

A workspace admin can select **Edit categories** in **Work**, turn a category on or off, or enter a **New category** and select **Add**. Select **Save categories**. Lens uses **Other** for work that falls outside the enabled categories
