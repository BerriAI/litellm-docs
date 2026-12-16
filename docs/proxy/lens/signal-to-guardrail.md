---
title: Build a guardrail from a production trace
sidebar_label: Build a guardrail from a signal
description: Follow an internal expense assistant from its first email address in a trace to a tested gateway guardrail. Then use signals to find five other problems.
slug: /proxy/lens/signal-to-guardrail
---

import {ReportScreenshot as LensScreenshot} from '@site/src/components/LensReports';

# Build a guardrail from a production trace

<SinceVersion v="1.113.0" />

Your Finance team runs an internal expense assistant. Employees give it a report number and ask when they'll be reimbursed. One morning, you look through its conversations and notice someone used their email address instead. The employee got an answer. The model also received personally identifiable information (PII) it didn’t need. How often does that happen?

To export a signal as a guardrail, open Lens v0.8.0 or later from the dashboard of [LiteLLM v1.113.0](https://github.com/BerriAI/litellm/releases/tag/v1.113.0) or later as a gateway admin. Lens v0.13.0 and earlier name the **Internal** view **Executive**. {/* keep-version-note: Lens ships independently of the gateway, so this names the Lens release too. */}

## 1. Read the employee's request {#classify-traces}

In the LiteLLM dashboard, open **Lens**, select the **Internal** view, and open **Traces**. Each row is one run of your agent. Open a run and read the **Thread**. In this example, one employee asks about report EXP-1042. Another asks, “Has the reimbursement for jamie@example.com been paid?” Both want a payment update. Only one shared an email address.

<LensScreenshot src="/img/lens/expense-requests.png" alt="Three expense assistant requests. One employee uses a report number, another uses an email address, and a third asks for a receipt." caption="Sample traces from the internal expense assistant." maxWidth="min(96%, 810px)" />

## 2. Flag requests that contain an email address {#2-check-the-matches}

<span id="1-write-the-question" />

A **signal** is a check Lens runs on recorded traces. In **Signals**, select **Add signal > Custom signal**. Name it **Email address in request**, leave **Evaluate with** on **Decision model**, and enter this **Yes/No** question.

> Does the employee’s request include an email address?

Select **Save signal**. If Lens asks you to set up models, open **Settings > Analysis models > Configure models** as a gateway admin and choose all four model roles. For the **Decision model**, choose one that supports the [Decisions API](../../decisions.md#add-a-decision-model).

Lens evaluates decision signals only when all four model roles are configured and Internal view analysis is enabled. As a gateway admin, check **Settings > Background analysis > Run analysis for** before looking for matches. If it is set to **Agent development only**, select **Company usage only** or **Both experiences**, then select **Save changes**. A new workspace selects **Company usage only** when you configure its models.

<LensScreenshot src="/img/lens/expense-first-match.png" alt="The Email address in request signal has one match among twelve analyzed traces. View traces opens the list of matches." caption="Lens found an email address in 1 of 12 analyzed traces." maxWidth="min(96%, 725px)" />

Select **View traces** and open the match. The red signal label and the employee’s message appear together. Read the message to check the match. “Where do I update my email address?” mentions email without sharing one. If Lens flags a request like that, [tune the signal with examples](./signals.md#tune-from-traces) and check fresh traces.

<LensScreenshot src="/img/lens/expense-matched-trace.png" alt="The open expense trace shows the red Email address in request signal above the employee’s message containing jamie@example.com and the assistant’s payment confirmation." maxWidth="min(96%, 744px)" />

## 3. Test the guardrail on a new request {#3-create-and-test-the-guardrail}

Once the matches look right, open **Email address in request** by name. As a gateway admin, select **Export as guardrail**, then **Approve and create**. Copy the name Lens gives you.

<LensScreenshot src="/img/lens/expense-export.png" alt="The Create guardrail dialog uses the saved Email address in request signal and offers Approve and create." caption="Creating the guardrail leaves it off until you attach it to requests." maxWidth="min(94%, 448px)" />

In **Guardrails > Test Playground**, select the new guardrail and try both messages.

| Employee message | Expected result |
| --- | --- |
| Has the reimbursement for jamie@example.com been paid? | **Block** before the expense assistant’s model receives the request. |
| Has expense report EXP-1042 been paid? | **Pass** so the assistant can look up the report. |

When both behave as expected, [attach the guardrail to the expense assistant’s requests](../guardrails/decision_model.md#3-send-a-request) using the name you copied.

## 4. Find the next five things that go wrong

Keep reading traces. In one run, an employee gives the assistant **EXP-1042**, but the lookup uses **EXP-1402**. Add a **Wrong expense report** signal so you can find other runs with the same mistake.

Other traces give Finance four more things to watch. Sometimes a lookup fails twice or the assistant reports a payment without checking. In longer conversations, it asks for a report number the employee already gave or misses a request to speak to Finance.

<LensScreenshot src="/img/lens/expense-next-signals.png" alt="The Signals page shows the email check alongside five more signals for repeated lookup failures, wrong reports, unverified payments, repeated questions, and missed Finance handoffs." caption="Each signal opens its own set of matching traces." maxWidth="min(96%, 800px)" />

The email guardrail can act before a model call. To catch a wrong report number, Lens needs both the employee’s request and the subsequent tool call. Open those matches, fix the lookup, and check new traces to see whether the mistake keeps happening.
