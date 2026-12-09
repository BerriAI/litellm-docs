---
title: Insights
description: See where a team or user could spend less, how Lens estimates the savings, and which recorded sessions support each suggestion.
---

import {ReportScreenshot as LensScreenshot} from '@site/src/components/LensReports';

# Insights

{/* keep-version-note: Lens ships independently of the LiteLLM gateway. */}

In the Executive view, open **Insights**. Lens ranks suggestions by estimated dollars saved for the selected people and date range. Expand a suggestion to see how Lens priced it and which teams account for the estimate.

<LensScreenshot src="/img/lens/company-insights-demo.png" alt="Insights ranks potential savings in demo data. An expanded suggestion shows the estimate by team and a link to supporting traces." maxWidth="min(94%, 960px)" />

## Check whether a change is worth making

In this example, Lens estimates that a cheaper model could save $2,670 across 92 traces. Select **View supporting traces**, pick a few representative tasks, and try them on the suggested model. Check whether the answers still meet your requirements before changing the agent’s model.

**Estimated savings** accounts for overlap. When the same spend qualifies for several suggestions, Lens counts the largest estimate for that spend once.

## Which suggestions appear?

**Insights** stays locked until a workspace admin sets the four analysis models in **Settings > Analysis models**. Lens flags billed failures, repeated uncached instructions, and large tool results from recorded traffic when it has the usage and pricing each estimate needs. The analysis models also identify offline work that could run in batches and routine work worth trying on a cheaper model

For **Fetch large tool results in smaller pages**, look at how much of the tool response the agent used. If the first page would answer the question, try fetching the next page only when needed. Fetching every page reduces the estimated saving
