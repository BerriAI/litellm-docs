---
title: Slack notifications
description: Connect a Slack channel once, then choose recurring findings, individual alerts, or both.
slug: /proxy/lens/slack
---

# Slack notifications

{/* keep-version-note: This walkthrough covers the Lens UI preview, which ships independently of LiteLLM releases. */}

Connect one Slack channel, then choose which Lens notifications it receives. **Findings** report issues found by investigations across runs. **Alerts** report individual runs that match a rule or model signal, such as prompt injection

![Slack connected in Settings, with separate Configure findings and Configure alerts buttons](/img/lens/slack-demo.png)

*Demo data from the Lens UI preview. No Slack messages are sent in demo mode*

## Connect your channel

You need Lens administrator access and permission to add an incoming webhook in the destination Slack workspace. The Lens deployment needs its public UI address configured so notification links open the correct page

Create an incoming webhook using [Slack's setup guide](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks/) and select the destination channel. In Lens, open **Settings > Integrations > Connect Slack**, paste the webhook URL, and choose **Save connection**

Lens stores the webhook encrypted. Connecting it does not turn on notifications. After saving, you should see **Slack connected** and two configuration buttons

## Choose what to send

**Configure findings** opens the switch for new findings. It covers open issue findings from all agents and teams in this Lens deployment. Use a channel authorized for that scope. Messages include the issue title, agent, supporting-run count, and a link to Lens; captured prompts and responses stay in Lens. Existing findings are not sent when you enable it. Lens 0.13.0 still sends new findings from existing investigations, but no longer shows the Findings page. If the link does not open the relevant traces, open **Traces** and search for the agent named in the message.

**Configure alerts** opens **Signals** with the **Slack notifications** panel. Choose which model signals to send and enable notifications. Enabled rules use the same connection. Configure the rules and model signals in [Signals](./alerts.md) under **Configure alerts**

Each choice is independent. Changing alert delivery does not turn findings on or off. Lens delivers both only while **Settings > Background analysis > Run analysis for** is set to **Agent development only** or **Both experiences**. To change the destination channel, choose **Change connection** and save a replacement webhook

## Check delivery

Use **Send test alert** in the alert Slack settings to check the connection. Then verify a new qualifying finding or alert reaches the selected channel. Saving a connection alone does not prove Slack accepted a message

If Lens reports deployment-managed findings settings, those notifications use the existing server configuration until you save findings settings here. See [server-side Slack configuration](https://github.com/BerriAI/lens/blob/main/docs/slack.md) for scoped delivery and retry behavior
