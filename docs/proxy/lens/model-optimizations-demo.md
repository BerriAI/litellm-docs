---
title: Model optimizations demo
description: Explore Live, Shadow, and Offline model comparisons with sample traffic and results.
slug: /proxy/lens/model-optimizations-demo
---

# Model optimizations demo

{/* keep-version-note: This walkthrough uses Lens demo data, independent of a LiteLLM release. */}

Lens's **Demo data** mode provides synthetic traffic, comparisons, datasets, and runner connections for Model optimizations. Comparisons, connections, and scores are simulated in your browser

The demo starts with four completed optimizations, each for a different agent: support with live user feedback, sales with a live LLM judge, research with Shadow, and release reviews with Offline

## Start

Open Lens, turn on **Demo data** in the top bar, select **Developer** beside it, and open **Model optimizations**. To look around without signing in, select **Explore demo data** on the Lens sign-in page

## Rehearse

1. Open **Model optimizations** and inspect any completed example
2. Choose **New optimization > Live**. Set the agent, traffic percentage, and model preset. Choose **User feedback** or **LLM judge**, then start. Judge sampling is under **Advanced**. Try **Pause**, **Resume**, and **Finish test**
3. Choose **New optimization > Shadow**. Select models and start. Lens compares the final model call with the recorded trace context
4. Open **Datasets > Customer support > Optimize models**. Keep **Final model call** and run the comparison. The batch completes automatically. Open a case to compare answers or follow **Open source trace**
5. Create an Offline comparison and select **Full agent > Connect agent**. Keep the example runner URL and choose **Connect runner**. Run the comparison to show the full-agent path. The connection and execution are simulated; no request is sent to the runner URL
6. Use **Start live test** from a Shadow or Offline result to carry its recommended model into Live setup

Presets exclude models unavailable to the selected agent. Case results include successful answers, quality regressions, and existing tool limitations. Serving costs and scores are synthetic

## Reset and persistence

Use **Reset demo** on the Model optimizations list before presenting. It restores the four completed examples and clears demo comparisons, runner connections, dataset edits, and eval definitions

Comparisons, connections, dataset revisions, and eval definitions persist in the browser. Offline batches resume when Model optimizations is opened. Live and Shadow traffic advances while that section is open

Datasets support edits, revision history, adding trace cases, and JSONL export. The existing Evals section includes a sample eval and a simulated **Run eval** action. Signal settings can be changed within the demo session
