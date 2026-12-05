---
title: Work breakdown
description: Compare work types and models by spend, tokens, or sessions. Open a category to see the sessions behind it.
---

import {ReportScreenshot as LensScreenshot} from '@site/src/components/LensReports';

# Work breakdown

{/* keep-version-note: Lens ships independently of the LiteLLM gateway. */}

Open **Work**. Choose **Work type** and **Spend** to see which activities cost the most for the selected user or team. Switch to **Sessions** to see which activities people do most often

<LensScreenshot src="/img/lens/company-work-demo.png" alt="Technical documentation accounts for 38.1% of spend in the sample team. Classification and tagging has more sessions." maxWidth="min(100%, 960px)" />

Select a work type to open its [traces](./traces.md#inspect-a-run). The date range and user or team selection carry over. To compare models, choose **Model** and rank them by **Spend**, **Tokens**, or **Sessions**

## Choose work categories

A workspace admin can open **Configure models**, choose a lightweight analysis model, and select **Save model**. Lens uses it to classify sessions by work type. The **Model** breakdown uses recorded usage and works before you configure an analysis model

In **Work > Edit categories**, turn a category on or off, or enter a **New category** and select **Add**. Select **Save categories**. Lens uses **Other** for work that falls outside the enabled categories
