---
title: Opportunities
description: See where a team or user could spend less, how Lens estimates the savings, and which recorded sessions support each suggestion.
---

import {ReportScreenshot as LensScreenshot} from '@site/src/components/LensReports';

# Opportunities

{/* keep-version-note: Lens ships independently of the LiteLLM gateway. */}

Open **Opportunities**. Lens ranks suggestions by estimated dollars saved for the selected people and date range. Expand a suggestion to see how Lens priced it and which teams account for the estimate

<LensScreenshot src="/img/lens/company-opportunities-demo.png" alt="A cheaper-model trial in Demo data has an estimated saving of $11,957.64 across 527 sessions, with a breakdown by team and a button to view supporting traces." maxWidth="min(100%, 960px)" />

## Check whether a change is worth making

In this example, the biggest opportunity is a cheaper model trial. Lens estimates about $11,958 in savings by repricing the tokens from 527 sessions. Select **View supporting traces**, pick a few representative tasks, and try them on the suggested model. Check whether the answers still meet your requirements before changing the agent’s model

**Potential savings** accounts for overlap. When the same spend qualifies for several suggestions, Lens counts the largest estimate for that spend once

## Which suggestions appear?

Lens can flag billed failures, repeated uncached instructions, and large tool results from recorded traffic when it has the usage and pricing each estimate needs. A configured analysis model also identifies offline work that could run in batches and routine work worth trying on a cheaper model

For **Fetch large tool results in smaller pages**, look at how much of the tool response the agent used. If the first page would answer the question, try fetching the next page only when needed. Fetching every page reduces the estimated saving
