---
title: Traces
description: Trace a slow developer request through model and tool calls. Use the waterfall and gateway timings to find where the request spent time.
slug: /proxy/lens/traces
---

# Traces {#traces-and-agents}

{/* keep-version-note: This walkthrough covers the Lens UI preview, which ships independently of LiteLLM releases. */}

A trace records one agent run, including its input, response, model calls, and tool calls. The Developer and Executive views use the same trace viewer. In the Executive view, open a session from the [usage overview](./company-usage.md) or [Insights](./insights.md) to investigate spend. In the [Developer view](./agent-development.md), open **Traces** or browse by agent in **Agents**.

## Check request timings

1. Search **Traces** for the developer’s trace ID, or find the run by agent and time.
2. Select **Steps → Waterfall**. Follow the steps the response waited for. Select a bar to see its **Duration**. Overlapping bars ran in parallel. If a repository search took 8 seconds before the model could start, investigate the search tool.
3. For a slow model call through LiteLLM, select the model step. Under **Request → Spend log**, copy the matched `request_id` if one appears. In the gateway’s **Logs**, search for that ID and open the entry. Compare **Duration** with **LiteLLM Overhead** and check **Retries**. If overhead accounts for most of the wait, investigate the gateway. For a slow-starting stream, check **Time to First Token** when available.

If you have the gateway response, compare `x-litellm-response-duration-ms` with `x-litellm-overhead-duration-ms` in its [latency headers](../response_headers.md#latency-headers). For example, suppose an uncached, non-streaming call took 8,000 ms with 100 ms of gateway overhead. With a single provider attempt, the provider round trip took about 7.9 seconds, including network time.

If you have only the model step’s duration, the split between gateway, provider, and network is unknown. If the developer saw a longer wait than the trace shows, compare client-side timings for the same request.

## Connect an agent

In the Developer view, open **Agents > Connect agent**. Choose **Through the LiteLLM gateway** or **Standalone Lens**, then copy the instructions into your coding agent, or choose **Your own agent** and pick a framework. Run your agent once. The [first-trace guide](./first-trace.md) has copyable examples and explains which tracing key and endpoint to use

When no agents are connected, **Traces > Connect agent** opens the same setup. A tracing key sends telemetry; it does not grant permission to read traces

## Inspect a run

Open a run in **Traces**. **Thread** is the default view and puts the conversation first. Use **Steps** for the individual model and tool calls, their inputs and outputs, timing, and attributes

![A captured support conversation in Thread view, with Steps available for detailed inspection](/img/lens/traces-demo.png)

*Demo data from the Lens UI preview*

Opening a flag or cited span takes you directly to the relevant step. Earlier conversation turns appear only when the instrumentation recorded a shared session. Missing prompt text or cost is not reconstructed: content must be captured, and cost needs matched billing data

In the Developer view, open the menu next to **Copy for agent** and choose **Add run to dataset** to save a useful run as a [test case](./datasets.md). On a model or agent step, use **Add this turn to dataset**. Saving needs proxy admin access. The agent dropdown shows which agent the list is filtered to. Choose **All agents** to see every agent

If the list is empty, check your scope and date range, turn off **Demo data**, then follow [trace troubleshooting](./first-trace.md). Demo mode displays sample data and does not verify your tracing connection
