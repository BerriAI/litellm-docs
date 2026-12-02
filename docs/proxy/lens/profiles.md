---
title: Profiles
description: See the tasks an agent handles, compare their usage and spend, follow tokens by work type, model and outcome, and discover categories from recorded runs.
slug: /proxy/lens/profiles
---

# Profiles

{/* keep-version-note: This walkthrough covers the Lens UI preview, which ships independently of LiteLLM releases. */}

Profiles group an agent's runs by the task it handles. Use them to see which tasks account for most runs or spend, then inspect the requests, cost, and latency for each model deployment

![Profiles for the support agent, with task categories ranked by run count](/img/lens/profiles-demo.png)

*Demo data from the Lens UI preview*

## See your agent's tasks

You need [recorded agent traces](./first-trace.md). Open **Profiles** and select an agent in the central dropdown or the sidebar. Choose a time range, then rank the breakdown by **Runs** or **Spend**

If your traces already record `task_category` or `scenario`, Lens uses those values without model setup. Open a category to see its description, usage by model, and recent runs. Select a run to inspect its trace. **Investigate these runs** prepares an investigation with the agent, profile, and lookback selected; it does not start analysis

Cost requires matching gateway billing records. Missing cost is shown as unavailable or partial, rather than zero

## See where tokens go

**Token flow** shows an agent's usage as a left to right diagram: the total, the work type each request belongs to, the model deployment that served it, and whether the request completed or errored. Each column lists its largest entry first, and hovering a node or a band highlights every path that runs through it. **Measure** switches the diagram between tokens, which is input plus output, and cost, which is the spend the gateway recorded; requests without a billing record add nothing to cost. **Harness** narrows the diagram to one harness, such as a single coding agent, when your traces record it. Select a work type or one of its bands to open the matching runs with the captured input preview and tool names Lens classified them from, and open a run to follow its trace. The table under the diagram lists each work type's share, input tokens, output tokens, requests, and errored share

![Token flow for the support agent, with the total flowing into eight work types, then three models, then completed or errored outcomes](/img/lens/token-flow-demo.png)

*Demo data from the Lens UI preview*

Open **Profiles**, select an agent, and choose the **Token flow** tab. If the agent has no categories yet, the tab offers **Enable with defaults**. One click creates eight work types and starts classifying new runs: coding and feature work, troubleshooting, bug fixes, incident remediation, Slack responses, data analysis, presentations and documentation, and admin work. Choose **Customize** first to rename, remove, or add work types and to pick the classification model

![The Token flow tab before setup, with Enable with defaults and Customize](/img/lens/token-flow-setup.png)

Enabling needs a proxy administrator and one chat model on the connected LiteLLM gateway for classification. It does not need a discovery or embedding model, and it does not run discovery. Lens classifies each new run from the first 1,500 characters of its first request, which sends that text to the classification model and incurs provider charges. Runs from before you enabled stay **Unclassified**, and runs waiting for classification are counted as pending

After enabling, **Customize work types** edits the names and descriptions. If the agent already has recorded or discovered categories, Token flow uses them and needs no setup

Token flow counts each gateway request once, even when it was exported more than once, and leaves out requests that belong to another agent or are shared with one. A request is **Errored** when any of its calls ended with an error status; the outcome does not say whether the work was merged, closed, or accepted. Long ranges can be partial, and the tab says so when they are. The **Export** tab previews the same usage as one event per request in OTLP log, webhook JSON, and S3 JSON Lines form. It is a preview on demo data; Lens does not deliver these events to a destination yet. See the [Token flow reference](https://github.com/BerriAI/lens/blob/main/docs/task-profiles.md#token-flow) for the API routes and counting rules

## Discover categories from traces

Task discovery is optional. A proxy administrator needs a connected LiteLLM gateway with three available models: a chat model for discovery, an embedding model, and a Decisions model for classification. See [Profile model setup](https://github.com/BerriAI/lens/blob/main/docs/task-profiles.md#enhanced-discovery) for the server connection requirements

In **Profiles > Task discovery**, choose and save the models. Select a date range containing at least 20 eligible runs without a recorded category. Set a sample size between 20 and 500, then choose **Discover categories**. Counting runs or saving models does not call a model; starting discovery does

Review the resulting categories, then choose **Start classifying new runs**. You can also classify the discovery range. Otherwise older runs remain **Unclassified**. Discovery and classification send captured content to the configured models and incur provider charges

## Understand the views

**Breakdown** includes every counted run. **Token flow** covers the same runs, measured in tokens. **Similarity map** plots only the discovery samples with saved embedding positions. Recorded categories and later classifications can have runs without map positions

The deployment heatmap compares requests, average cost, and p95 latency. It does not judge answer quality. Use [Model optimizations](./model-optimizations.md) for that comparison

**Not configured** means discovery is not active. **Unclassified** means a run has no saved category assignment. **Unknown** means it did not fit an active category, or lacked a request to classify. If discovery cannot start, widen the time range or send more uncategorized runs, then choose **Refresh count**
