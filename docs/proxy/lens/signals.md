---
title: Signals in the Executive view
sidebar_label: Signals
description: Flag sessions by a recorded metric or a yes-or-no question, inspect matching traces, and turn a decision signal into a gateway guardrail.
---

# Signals

{/* keep-version-note: Lens ships independently of the LiteLLM gateway. */}

In the Executive view, open **Signals** to see which sessions match a rule. Select **View traces** beside a signal to inspect the matches for your date range and user or team. Select the signal name to see its definition. The Developer view has its own [Signals page](./alerts.md) for alerting on individual agent runs

## Add a signal

A workspace admin can select **Add signal** and pick a preset or **Custom signal**. Give it a name and choose under **Evaluate with** how Lens checks it

| Choose | Use it for | Example |
| --- | --- | --- |
| **Metadata rule** | A threshold on step errors, tool calls, input tokens, or output tokens. Lens checks the recorded value directly | To find sessions with repeated tool failures, choose **Step errors** and set **At least** to **2** |
| **Decision model** | A yes-or-no question about what happened during a session. This uses the **Decision model** set in **Settings > Analysis models** | “Did the user ask to share customer contact details externally?” |

Select **Save signal**. After Lens analyzes the sessions, open a few matches. To adjust the rule, select its name, edit it, and save again

## Tune a signal from examples {#tune-from-traces}

In the Executive view, open **Signals** and choose **Tune** beside an existing decision signal or **Tune from traces** to start a new one. In the Developer view, an admin can open **Signals > Configure alerts > Model signals** and select **Tune from traces**, or open an existing signal and select **Tune from traces** there. Tuning uses an analysis chat model to write the question.

For a **Yes/No** signal, choose at least one trace that should match and one that should pass. Label each **Yes** or **No**, then select **Tune signal**. Lens drafts a question, scores the examples, and picks a cutoff for a match. Review disagreements and use **Try fresh traces** to check examples you haven't labeled before you select **Save signal**. You can also tune Choice and Score signals. Guardrail export requires Yes/No.

## Use a signal as a guardrail

To screen new gateway requests, start with a behavior you can recognize in an incoming message. You can write a Yes/No question yourself or have Lens fit one to traces you label. [Build a guardrail from a signal](./signal-to-guardrail.md)
