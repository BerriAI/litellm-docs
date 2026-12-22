---
title: Track and cap GitHub Copilot spend alongside LiteLLM
sidebar_label: GitHub Copilot Spend
description: Report GitHub Copilot seat costs and metered charges alongside LiteLLM Gateway spend, and set a per-user AI credit cap in GitHub.
---

{/* keep-version-note */}

GitHub Copilot Business and Enterprise traffic can stay off the LiteLLM Gateway. Use GitHub's billing data to report Copilot costs alongside gateway spend. LiteLLM does not ship a connector for off-gateway Copilot billing or enforce these caps.

## Import Copilot spend

List assigned seats with [`GET /orgs/{org}/copilot/billing/seats`](https://docs.github.com/en/rest/copilot/copilot-user-management#list-all-copilot-seat-assignments-for-an-organization). Paginate through the results and use `assignee.login` to identify each seat holder. Use an organization owner account with a token authorized to read seats. For a classic personal access token, GitHub documents `read:org` or `manage_billing:copilot`.

Pull [enhanced billing usage](https://docs.github.com/en/rest/billing/usage?apiVersion=2026-03-10#get-billing-usage-report-for-an-organization) with `GET /organizations/{org}/settings/billing/usage` for the same billing period. Keep subscription fees from your bill separate from metered charges. For Copilot metered usage, use the reported net charges after discounts and included usage. For example, use `netAmount` from the [AI credit usage report](https://docs.github.com/en/rest/billing/usage?apiVersion=2026-03-10#get-billing-ai-credit-usage-report-for-an-organization) or the [premium request usage report](https://docs.github.com/en/rest/billing/usage?apiVersion=2026-03-10#get-billing-premium-request-usage-report-for-an-organization) for the applicable billing period. Do not add the same charge from both the general and product-specific reports.

## Set and verify a per-user cap in GitHub

As an enterprise owner or billing manager, open [Budgets and alerts](https://docs.github.com/en/billing/how-tos/set-up-budgets#managing-budgets-for-your-organization-or-enterprise), choose **Bundled AI credits budget** with **Users** scope, select a specific GitHub user, and set the amount in USD. Reopen the saved budget to confirm the user and amount.

For automation, use the [GitHub Budgets API](https://docs.github.com/en/enterprise-cloud@latest/rest/billing/budgets?apiVersion=2026-03-10#creating-a-user-scoped-budget) with an enterprise owner or billing manager token authorized to write and read enterprise billing budgets. Send `POST /enterprises/{enterprise}/settings/billing/budgets` with the header `X-GitHub-Api-Version: 2026-03-10` and the user-scoped payload below. If the user already has an individual budget, use the documented update endpoint instead.

```json
{
  "budget_amount": 0,
  "prevent_further_usage": true,
  "budget_scope": "user",
  "budget_entity_name": "",
  "budget_type": "BundlePricing",
  "budget_product_sku": "ai_credits",
  "budget_alerting": {
    "will_alert": false,
    "alert_recipients": []
  },
  "user": "TEST_USERNAME"
}
```

Read the budget back with `GET /enterprises/{enterprise}/settings/billing/budgets/{budget_id}`. Confirm the username, scope, amount, and `prevent_further_usage`.

GitHub enforces this cap, including against usage covered by included credits. A `$0` cap blocks [credit-consuming features](https://docs.github.com/en/copilot/concepts/billing-and-usage/organizations-and-enterprises/billing#what-is-billed-in-ai-credits), while the seat stays assigned and inline completions still work. Removing a seat schedules cancellation for the end of the billing cycle, so it does not provide an immediate stop.

Test `$0` only on an isolated seat. Show Copilot Chat working before the change, blocked by the cap with the seat still assigned, and working again after you restore the previous budget or delete the temporary one. Label a test done in GitHub's UI as **UI proof**. A connector is verified only when it can write and read back the cap itself.

## Report Copilot and Gateway spend together

Pull Gateway spend for the same dates from the [LiteLLM spend report](./cost_tracking.md#-enterprise-generate-spend-reports), using `internal_user_id` with `GET /global/spend/report` for spend by key owner. Map each GitHub login to a verified work email and then to the corresponding LiteLLM user ID. Keep any charges that GitHub only reports in aggregate at the organization level. Report Copilot seat fees, Copilot metered charges, and Gateway spend as separate columns before totaling them.
