---
title: Soft budgets and budget alerts
description: Send Slack, Teams, webhook and email alerts when a key, team, project, user, tag or proxy budget nears or crosses its cap, with soft budgets that never block.
---

# Soft budgets and budget alerts

<SinceVersion v="1.28.11" />

A soft budget is a USD amount that sends an alert once a scope's spend reaches it and never blocks a request. Budget alerts also warn as a `max_budget` runs low and when it runs out. `soft_budget` and alert recipients are set on the same endpoints as the scope's budget, and a proxy admin chooses the destinations in `general_settings.alerting`.

## How it works

LiteLLM records spend after each response and checks budgets when the next request arrives, so an alert goes out with the first request after spend crosses a threshold. That request is still served unless spend has reached `max_budget`, in which case it gets a [`budget_exceeded` error](./budget_exceeded_errors.md).

Slack, Microsoft Teams and webhook destinations receive an event whose `event_group` names the scope, such as `key`, `team`, `team_member`, `user`, `project`, `organization`, `proxy`, `tag` or `model_access_group`. The `event` is `soft_budget_crossed` once spend reaches `soft_budget`, `threshold_crossed` once 15% or less of `max_budget` is left, and `budget_crossed` once it is spent. A key with a soft budget also sends `projected_limit_exceeded` when its spending rate projects past the soft budget before the budget resets, or before the end of the month when the key has no `budget_duration`. That alert arrives as `threshold_crossed` or `budget_crossed` instead once 15% or less of the soft budget is left. [API spec for webhook event](./alerting.md#api-spec-for-webhook-event) lists the webhook fields.

<EnterpriseFeature feature="Emailing budget alerts" />

Email alerts need `email` in `general_settings.alerting` and an [email integration](./email.md#1-configure-email-integration). They go out at whole-number percentages of `max_budget`, each with its own recipients, and [Email notifications](./email.md#3-configure-budget-alerts-optional) lists who gets them for each scope.

Each Slack, Teams, webhook or SMTP alert sends once per scope, event and destination within `alerting_args.budget_alert_ttl`, so the 5% left alert, also a `threshold_crossed`, waits until the 15% alert's window ends. Each percentage or soft budget email sends once per scope and threshold within `EMAIL_BUDGET_ALERT_TTL`. Both windows default to 24 hours, and a budget reset does not clear them, so an alert can repeat a day later while spend stays above its threshold. With several workers or pods, configure [Redis](./redis_requirements.md) so they share these windows. Without it, each process keeps its own and can send the same alert again.

## Supported scopes

| Scope | What alerts |
| --- | --- |
| Whole proxy | `litellm_settings.max_budget` when 15% is left and once spent, by Slack, Teams and webhook |
| Organization | [Emails at percentages of `max_budget`](./email.md#organization-budget-thresholds-and-recipients) <SinceVersion v="1.115.0" />, and Slack, Teams, and webhook when a request is refused over `max_budget`. An organization's `soft_budget` sends nothing |
| Team | Emails at percentages of `max_budget` <SinceVersion v="1.112.0" />, the legacy [team soft budget](#team-soft-budget-alerts), which also sends `threshold_crossed` once 15% is left, and Slack, Teams and webhook when a request is refused over `max_budget` |
| Team member | Emails at percentages of the member's budget <SinceVersion v="1.105.0" />. Once spend reaches the lowest percentage, also Slack, Teams and webhook when 15% is left and once spent |
| Project | `soft_budget` by Slack, Teams, webhook and email, and Slack, Teams and webhook when a request is refused over `max_budget` |
| Virtual key | `soft_budget`, `projected_limit_exceeded`, and `max_budget` when 15% is left and once spent, by Slack, Teams and webhook. Emails at `soft_budget`, and at 80% of `max_budget` or at configured percentages <SinceVersion v="1.83.10" /> |
| Internal user | `max_budget` when 15% is left and once spent, by Slack, Teams and webhook, on requests the personal budget applies to |
| Customer | Customer Management sends its own [budget webhooks](./customer_management/track-customer-spend.md#1-set-up-budget-webhooks) |
| Tag, model access group | `soft_budget` by Slack, Teams and webhook <SinceVersion v="1.114.0-rc.1" /> |

No other scope sends budget alerts.

## Settings

| Field | Where it is set | What it does |
| --- | --- | --- |
| `alerting` | `general_settings` | Turns on destinations. `slack` posts to `SLACK_WEBHOOK_URL`, `ms_teams` to `MS_TEAMS_WEBHOOK_URL`, `webhook` to `WEBHOOK_URL`, and `email` uses the email integration |
| `alert_types` | `general_settings` | If you set it, it must include `budget_alerts` for Slack, Teams, webhook and SMTP alerts, as the default list does. Percentage and soft budget emails ignore it |
| `alert_to_webhook_url` | `general_settings` | Maps `budget_alerts` to its own Slack channel. See [Alerting](./alerting.md#map-slack-channels-to-alert-type) |
| `alerting_args.budget_alert_ttl` | `general_settings` | Seconds before the same Slack, Teams, webhook or SMTP alert can repeat, 86400 by default |
| `soft_budget` | `/key/generate`, `/key/update`, `/project/new`, `/project/update`, `/tag/new`, `/tag/update`, `PUT /access_group/{access_group}/budget`, and `/team/new` or `/team/update` for a [team soft budget](#team-soft-budget-alerts) | The spend in USD that sends a soft budget alert |
| `metadata.max_budget_alert_emails` | Key, team, or organization. In the Admin UI, **Budget Alert Thresholds** in the key form and **Team Budget Alerts** in the team's settings | Maps whole-number percentages of `max_budget` to recipients |
| `metadata.team_member_max_budget_alert_emails` | Team | Maps percentages of each member's budget in the team to extra recipients |
| `default_key_max_budget_alert_emails` | `litellm_settings` | A percentage map every key inherits |
| `EMAIL_BUDGET_ALERT_MAX_SPEND_ALERT_PERCENTAGE` | Environment | The one email threshold of a key that no percentage map covers, 0.8 by default |
| `EMAIL_BUDGET_ALERT_TTL` | Environment | Seconds before the same percentage or soft budget email can repeat, 86400 by default |

## Example

With `slack` and `email` in `general_settings.alerting`, this key alerts Slack and emails its owner, the user it is created for, once it has spent $80. It also emails its owner and a team lead at $50, and its owner and finance at $90, of its $100 each calendar month.

```bash
curl -X POST "$LITELLM_BASE_URL/key/generate" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "user_id": "<owner-user-id>",
    "max_budget": 100,
    "budget_duration": "1mo",
    "soft_budget": 80,
    "metadata": {
      "max_budget_alert_emails": {"50": ["<team-lead-email>"], "90": ["<finance-email>"]}
    }
  }'
```

## Team soft budget alerts {#team-soft-budget-alerts}

<SinceVersion v="1.81.9" />

<EnterpriseFeature feature="The team soft budget email" />

A team's `soft_budget` emails the addresses in the team's `metadata.soft_budget_alerting_emails`, a list or a comma-separated string, once the team's spend reaches it. It works without `email` in `general_settings.alerting` and without a restart, but it needs an [email integration](./email.md#1-configure-email-integration). Slack, Teams and webhook destinations in `general_settings.alerting` get the alert too. A soft budget without recipients sends nothing anywhere. When the team has a `max_budget`, the soft budget must be lower than it, and a team without one can still use this alert. The email goes out at most once per team within `EMAIL_BUDGET_ALERT_TTL`.

### Set up a team soft budget {#team-soft-budget-setup}

This fixed-dollar alert is deprecated in favor of percentages in `metadata.max_budget_alert_emails`, which follow `max_budget` when it changes. Existing alerts keep working and stay editable, nothing migrates them, and a team with both sends both. In the Admin UI, open **Teams**, select the team, then **Settings** and **Edit Settings**, and use the fields under **Legacy dollar alerts (deprecated)**. With the API, send `{"soft_budget": 500, "metadata": {"soft_budget_alerting_emails": ["<lead-email>"]}}` to `PATCH /team/{team_id}` <SinceVersion v="1.93.0" />, which merges `metadata` instead of replacing it.

### Check the alert {#team-soft-budget-check}

To check the setup, let the team's spend cross a low test soft budget, then confirm that one of the listed recipients got the email.

## Limits

A key's, team's or project's soft budget alert reads the spend on the worker's cached copy of it, which reloads from the database when it expires, 60 seconds by default (`general_settings.user_api_key_cache_ttl`). Spend reaches the database in batches every `proxy_batch_write_at` seconds, 10 by default. So a soft budget alert can go out about a minute after spend crosses the soft budget.

With `email` in `general_settings.alerting`, `budget_crossed` alerts are also emailed over SMTP, using only the `SMTP_*` settings, except for a key or team member whose percentages include 100. So are `threshold_crossed` alerts from a budget check with no email of its own, such as an internal user's `max_budget`. Each copy goes to the key owner or user the alert names, or to every member of a team who has an email, and organization, project and proxy alerts have no recipient.
