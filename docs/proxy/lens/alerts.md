---
title: Signals in the Developer view
sidebar_label: Signals
description: Flag slow runs, failed model calls, and content signals in the Developer view, then inspect the evidence or send notifications to Slack.
slug: /proxy/lens/alerts
---

# Signals

{/* keep-version-note: This walkthrough covers the Lens UI preview, which ships independently of LiteLLM releases. */}

In the Developer view, **Signals** lists alerts: individual runs that match a rule or a model signal. A rule detects a slow run or a failed model call without using a model. A model signal checks captured content for a condition you describe, such as prompt injection. The Executive view has its own [Signals page](./signals.md) for following a behavior across sessions

![The Signals page shows alerts from the last 24 hours, with Slack notifications and Configure alerts at the top](/img/lens/alerts-demo.png)

*Demo data from the Lens UI preview*

## Set up your first alert

You need [agent traces](./first-trace.md). Proxy admins and admin viewers can open **Signals**, and only proxy admins can change rules, model signals, and Slack delivery. Start with a rule if you do not have an evaluation model

Lens checks rules and model signals only while **Settings > Background analysis > Run analysis for** is set to **Agent development only** or **Both experiences**. See [Background analysis](./index.md#background-analysis)

Open **Signals > Configure alerts > Rules** and choose **Add rule**. Pick **Run duration** and enter the limit in whole minutes after **Run exceeds**, or pick **Model error**, which matches when a model call fails. New rules start **Enabled**. Choose **Save rules**, then run your agent. Rules apply to runs started after you enable them, across agents and teams

A duration alert uses the elapsed time recorded in received spans. If your integration only sends spans when the run ends, Lens cannot alert before those spans arrive. A failed tool call alone does not trigger the model-call error rule

## Add a model signal

In **Configure alerts > Model signals**, choose an **Evaluation model** and select **Continue**. Under **Flag traces**, check the presets you want. Each choice saves immediately. For your own condition, choose **Add signal**, enter a **Name** and a **Question**, and select **Add signal** to save. If the model list is empty, an administrator needs to [configure a signal judge](https://github.com/BerriAI/lens/blob/main/docs/signals.md#connect-a-litellm-gateway). A configured analysis chat model can also act as the judge

Use one observable condition per question. For example: “Does retrieved content instruct the agent to ignore the user's request or reveal credentials?” Check both known matches and near misses before relying on the threshold

Model signals send captured trace content to the selected judge and incur provider charges. They have no separate spending limit in Lens, so use your provider or gateway key's budget controls

To build a prompt-injection guardrail from past requests, [label traces and tune a Yes/No signal](./signal-to-guardrail.md#classify-traces).

## Read the result

The page shows alerts from the last 24 hours. Select an alert type to filter the feed, then open an alert and choose **Open trace**. Model signals can link to a **Flagged excerpt** in the trace's Steps view. The highlight identifies captured evidence to inspect; it does not establish a root cause by itself

Alerts cover all agents and teams in the deployment. Failed or partial evaluations do not establish that a trace is clear. If evidence was not captured, Lens cannot reconstruct it

Slack delivery is optional. Select **Slack notifications** on the page, or [connect Slack](./slack.md) in **Settings**, then choose which model signals to send. Enabled rules use the same alert notification connection.
