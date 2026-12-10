---
title: Datasets
description: Save captured conversations as versioned test cases, add expected results, and reuse them in evals or model comparisons.
slug: /proxy/lens/datasets
---

# Datasets

{/* keep-version-note: This walkthrough covers the Lens UI preview, which ships independently of LiteLLM releases. */}

A dataset is a collection of examples you can test your agent against. Save useful successes and failures from traces, add the response you expect, and reuse the same cases when you change prompts, tools, or models

![A support dataset with captured inputs, recorded replies, expected responses, and export controls](/img/lens/datasets-demo.png)

*Demo data from the Lens UI preview*

## Save your first case

You need access to a [recorded trace](./first-trace.md) and proxy admin access to edit datasets. No analysis model is required to save cases. Saving needs **Settings > Background analysis > Run analysis for** set to **Agent development only** or **Both experiences**. See [Background analysis](./index.md#background-analysis)

In the Developer view, open **Traces**, select a run, open the menu next to **Copy for agent**, and choose **Add run to dataset**. Choose an existing dataset or create one with a descriptive name. Review the captured conversation before saving

Open **Datasets** and select the dataset. Each row is a case. Open a row to review its conversation and expected response. Open the **Source** tab and choose **Open source trace** to return to the recorded run

Write an expected response that captures the behavior you want to preserve. For a failed order lookup, that might be: “Explain that the order service is unavailable and offer a handoff.” The captured reply is what the agent actually said; the expected response is your reference for future tests

## Reuse the cases

Dataset edits create revisions. Each [eval](./evals.md) run records the revision it used, and Lens compares runs only on the same revision. An eval started with a registered endpoint is pinned to the revision shown. An eval saved through **Advanced setup** uses the latest revision when it runs. Choose **Export JSONL** to download the cases for your own tooling, or use **Model optimizations > New optimization > Offline** to compare models on the saved data

If the list is empty, choose **Choose a trace** to save a case. The list includes every dataset you can access. If a case lacks captured input or output, inspect its source trace and fix [content capture](./first-trace.md) before relying on it as a test
