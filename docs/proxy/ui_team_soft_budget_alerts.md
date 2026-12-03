---
title: Team soft budget alerts
description: Email chosen recipients when a team's spend crosses a fixed-dollar soft budget, without blocking requests. Set it in the Admin UI or with /team/update.
---

import Image from '@theme/IdealImage';

# Team soft budget alerts

<SinceVersion v="1.81.9" />
<EnterpriseFeature feature="Team soft budget email alerts" />

A team soft budget is a dollar amount that triggers an email once the team's spend crosses it, without blocking any request. Set `soft_budget` on the team and list the recipients in `metadata.soft_budget_alerting_emails`, such as team leads or finance rather than every member. A hard budget, `max_budget`, rejects requests once it is reached, and you can set both on the same team to get an early warning and a hard stop.

:::note Legacy fixed-dollar alerts

This fixed-dollar email configuration is deprecated. For new alerts, use [team budget percentage thresholds](./email.md#team-budget-thresholds-and-recipients), which share the key alert format. Existing dollar alerts remain supported and editable. No automatic migration occurs, and configuring both types sends both alerts independently.

:::

<Image img={require('../../img/ui_team_soft_budget_alerts.png')} />

Alerts are sent by email through the proxy's email integration (SendGrid, Resend or SMTP), and they work without `email` in `general_settings.alerting` or any Slack setup. They take effect as soon as the team has a soft budget and at least one recipient, with no proxy restart. See [Email notifications](./email.md) to set up the integration.

## How it works {#how-it-works}

```mermaid
flowchart TD
  accTitle: How LiteLLM decides to send a team soft budget alert
  accDescr: On each request from a key in the team, LiteLLM checks whether the team's spend has reached its soft budget and whether alert emails are configured. If both hold and no alert went out for the team in the last 24 hours, it emails the configured recipients. The request is served either way.
  R["Request with<br/>a team key"] --> Q1{"Team spend at or<br/>above soft_budget?"}
  Q1 -->|no| S["Request served"]
  Q1 -->|yes| Q2{"soft_budget_alerting_emails<br/>has an address?"}
  Q2 -->|no| S
  Q2 -->|yes| Q3{"Alert already sent<br/>in the last 24 hours?"}
  Q3 -->|yes| S
  Q3 -->|no| E["Email the recipients"] --> S
  classDef default fill:#ffffff,stroke:#9ca3af,color:#111827;
```

LiteLLM checks the team's recorded spend on every request made with one of its keys. Once spend is at or above `soft_budget` and the team lists at least one recipient, it emails them, then holds back the next alert for that team for `EMAIL_BUDGET_ALERT_TTL` seconds, 24 hours by default. If Slack or webhook alerting is also configured, those destinations get the same alert.

## When to use it

Use a team soft budget to warn named people, such as a team lead or a finance contact, when a team passes a dollar amount, especially on a team that has no `max_budget` for percentage alerts to follow. Keep it on existing teams that already rely on it, since nothing migrates them automatically.

For a team with a `max_budget`, prefer [team budget percentage thresholds](./email.md#team-budget-thresholds-and-recipients), which alert at several percentages with their own recipients and follow the budget when it changes. To warn each member about their own allowance, use team member thresholds, and for alerts on keys, users, projects or the whole proxy, see [Soft budgets and budget alerts](./budget_alerts.md).

## Supported scopes

| Scope | Supported | How to set it |
| --- | --- | --- |
| Whole proxy | No | The proxy budget sends Slack and webhook alerts instead. See [Soft budgets and budget alerts](./budget_alerts.md). |
| Organization | No | An organization's `soft_budget` sends no alert. |
| Team | Yes | `soft_budget` and `metadata.soft_budget_alerting_emails` on `/team/new` or `/team/update`, or **Soft Budget (USD)** and **Soft Budget Alerting Emails** in the team's settings. |
| Team member | No | Use `metadata.team_member_max_budget_alert_emails` on the team. See [Soft budgets and budget alerts](./budget_alerts.md#email-alerts-at-percentages-of-max_budget). |
| Project | No | A project's `soft_budget` alerts through `general_settings.alerting`. See [Soft budgets and budget alerts](./budget_alerts.md#set-a-soft-budget). |
| Virtual key | No | A key's `soft_budget` alerts through `general_settings.alerting` and the key owner's email. See [Soft budgets and budget alerts](./budget_alerts.md#set-a-soft-budget). |
| Internal user | No | Users have no soft budget. |
| Customer | No | Customer Management sends its own [budget webhooks](./customer_management/track-customer-spend.md#1-set-up-budget-webhooks). |
| Tag | No | A tag's `soft_budget` sends no alert. |
| Model access group | No | A group's `soft_budget` sends no alert. |
| AI tool | No | AI tool budgets send their own alerts. See [AI tool budgets](./ai_tool_budgets.md). |
| Agent session | No | - |

## How to use it

### Admin UI {#how-to-set-up-team-soft-budget-alerts}

#### 1. Go to the Admin UI

Open the Admin UI at `http://0.0.0.0:4000/ui`, or `PROXY_BASE_URL/ui` on your deployment.

![](https://colony-recorder.s3.amazonaws.com/files/2026-02-07/f06d75ad-25ef-4ee8-90c3-9604f8e46a1c/ascreenshot_1a6defaed1494d6da0001459511ecfd5_text_export.jpeg)

#### 2. Go to Teams

Click **Teams** in the sidebar.

![](https://colony-recorder.s3.amazonaws.com/files/2026-02-07/f06d75ad-25ef-4ee8-90c3-9604f8e46a1c/ascreenshot_2d258fa280f6463b966bf7a05bb102d5_text_export.jpeg)

#### 3. Select a team

Click the team you want to configure soft budget alerts for.

![](https://colony-recorder.s3.amazonaws.com/files/2026-02-07/490f09fb-6bf5-45a8-a384-676889f34c88/ascreenshot_15cceb22abe64df0bf7d7c742ecb5b2f_text_export.jpeg)

#### 4. Open the team's settings

Click the **Settings** tab to view the team's configuration.

![](https://colony-recorder.s3.amazonaws.com/files/2026-02-07/28dd1bc5-7d07-462f-b277-33f885bdc07e/ascreenshot_12f2b762b5d24686801d93ad5b067e06_text_export.jpeg)

#### 5. Edit the settings

Click **Edit Settings** to change the team's budget configuration.

![](https://colony-recorder.s3.amazonaws.com/files/2026-02-07/30a483ea-7e01-4fdc-ac5f-a5572388d138/ascreenshot_0915eadd9e754a798489853b82de3cb5_text_export.jpeg)

#### 6. Set the soft budget

Under **Legacy dollar alerts (deprecated)**, click the **Soft Budget (USD)** field and enter the threshold, for example `0.01` for testing or `500` for production. If the team has a **Max Budget (USD)**, the soft budget must be lower.

![](https://colony-recorder.s3.amazonaws.com/files/2026-02-07/8b306d80-4943-4ad0-a51a-94b5ebdd6680/ascreenshot_5bb6e65c6428473fac2607f6a7f4b98a_text_export.jpeg)

#### 7. Add alerting emails

Click the **Soft Budget Alerting Emails** field and enter one or more comma-separated email addresses that should receive the alert.

![](https://colony-recorder.s3.amazonaws.com/files/2026-02-07/a97c6efa-cc93-45d7-979e-d2a533f423b9/ascreenshot_2d8223ce8e934aa1bfadfb2f78aee5fc_text_export.jpeg)

#### 8. Save the changes

Click **Save Changes**. The soft budget alert is active right away, with no proxy restart.

![](https://colony-recorder.s3.amazonaws.com/files/2026-02-07/865ba6f1-3fc6-4c19-8e08-433561d6c3f7/ascreenshot_b2f0503ada3a479a83dc8b7d01c1f8da_text_export.jpeg)

#### 9. Check that the email arrives

Once the team's spend crosses the soft budget, the next request with one of the team's keys sends the alert to the configured recipients. The email looks like this.

<Image img={require('../../img/ui_team_soft_budget_email_example.png')} />

### Settings reference {#settings-reference}

| Setting | Description |
| --- | --- |
| **Soft Budget (USD)**, `soft_budget` | The spend that triggers an email alert. Requests are not blocked when the team goes past it. |
| **Soft Budget Alerting Emails**, `metadata.soft_budget_alerting_emails` | Email addresses that receive the alert, as a list or a comma-separated string. Without at least one address, no alert is sent. |

### API {#api-configuration}

Set the same fields with `/team/new` or `/team/update`. The `metadata` you send on `/team/update` replaces the team's metadata, so include any other keys you want to keep.

```bash
curl -X POST 'http://0.0.0.0:4000/team/update' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "team_id": "your-team-id",
    "soft_budget": 500.00,
    "metadata": {
      "soft_budget_alerting_emails": ["lead@example.com", "finance@example.com"]
    }
  }'
```

## Limits

A soft budget without recipients sends nothing, not even to Slack or webhooks. The 24-hour window does not restart when the team's budget resets, so an alert can repeat a day later while spend stays above the soft budget. Delivery needs a working email integration, and with no SendGrid, Resend or SMTP settings the alert is silently dropped.

## Related

See [Soft budgets and budget alerts](./budget_alerts.md) for every alert LiteLLM sends, [Email notifications](./email.md) for email setup and percentage thresholds, [Alerting](./alerting.md) for Slack and webhook channels, and [Spend tracking](./cost_tracking.md) for following spend across teams, keys and users.
