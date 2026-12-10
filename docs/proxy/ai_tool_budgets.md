---
title: Per AI tool limits
description: Set team and member spend limits for coding tools, check spend against each limit, and open Usage for more detail.
---

<SinceVersion v="1.114.0-dev.2" />

:::info Preview

Per AI tool limits are a preview, tested on v1.114.0-dev.2, and no stable release includes them yet. The dashboard section and the `/budget/scope` endpoints below are missing from earlier releases.

:::

Set a separate USD limit for each coding tool a team uses. A team limit pools spend from all requests billed to the team, including those made with a team key that has no member. A member limit caps one person's spend for the same tool. When you set both, LiteLLM checks both before it admits the request.

If a member reaches their Claude Code limit, LiteLLM blocks new Claude Code requests for that member on that team. If the team reaches its shared Claude Code limit, LiteLLM blocks new Claude Code requests for everyone on the team. Cursor can still work if the request passes its own limits and the other proxy limits.

LiteLLM recognizes tools such as Claude Code, Cursor, GitHub Copilot, Codex, OpenCode, Antigravity, and Gemini CLI from the request's `User-Agent` header. Any other client gets the ID `user-agent:<product>`, where `<product>` is the lowercased name at the start of the header. You can limit those clients through the API, and the dashboard then lists them with the other tools.

## Set a limit in the dashboard

Only proxy admins see these limits in the dashboard. Open **Teams** and select a team. To set a shared limit, open **Overview** and find **Per AI tool limits** in **Budget Status**.

![Team Overview showing Per AI tool limits inside Budget Status, with the shared Claude Code limit and default per member](/img/ai-tool-budgets-team.png)

To set an individual limit, open **Members** and click the member's cell in the **AI tools** column. You can also use the row's edit action. Both open **Edit Member**, where **Per AI tool limits** sits below the overall member budget and reset period.

![Edit Member showing Per AI tool limits below the overall budget and reset period, with Cursor at its limit](/img/ai-tool-budgets-dialog.png)

If the member has no limits, select **Set limits** in the **AI tools** column to open **Edit Member**. When a team or member has no limits, **Add limit** opens the list of tools you can configure.

Choose **Set limit** next to a tool, enter an amount in USD, then select **Save** next to that limit. If the tool has no limit yet, expand **Tools with no spend or limit** to find it.

To change or remove a limit, choose **Edit limit**. Clear the shared amount and save to remove the team limit. A limit must be more than $0.

In **Budget Status**, use **Default per member (USD)** to set an individual limit for each member without an override. In **Edit Member**, look for **Team default** or **Member override** next to the tool. Clear a member override and save to restore the team default. The shared team limit still applies.

Each limit counts spend in its current **Reset period**, which you can set to daily, weekly, or monthly. Periods follow the UTC calendar, so they reset at 00:00 UTC each day, each Monday, or on the first of each month. Check the tool's row for the next reset date. A period you set in **Budget Status** applies to both the shared limit and the default per member, and a member override keeps its own period.

## Monitor spend

On **Members**, the **AI tools** column shows the logo and spend of the tools that have a limit for that member. An amber dot marks a tool near its limit. A red dot marks a tool at or above its limit. Click the cell to see all the member's tools and limits.

![Members table with tool logos, spend, and a red dot next to Cursor in the AI tools column](/img/ai-tool-budgets-members.png)

Use **Per AI tool limits** in **Edit Member** for a member's spend, or in **Budget Status** for spend across the team. For example, **$0.18 of $0.16** means the tool has passed its limit. Look for **Near limit** at 80% and **At limit** at 100% or more. Amounts show two decimal places, and `<$0.01` means a nonzero amount below a cent.

Choose **View usage** on a tool's row to open Usage for that tool, or **View usage for all AI tools** to see them together. Usage starts with the same team and member scope as the link. Select **Clear filters** to return to unfiltered Usage. Usage covers the dates you select, while **Per AI tool limits** shows the spend counted toward each limit in its current period.

## Set or read a limit through the API

Only proxy admins can call the `/budget/scope` endpoints. The proxy runs at `$LITELLM_BASE_URL`, and `$LITELLM_MASTER_KEY` holds a proxy admin key. This example gives a team a shared Claude Code limit of $25 a week.

```bash
curl -sS -X POST "$LITELLM_BASE_URL/budget/scope/new" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"match": {"team_id": ["<team_id>"], "ai_tool": ["claude-code"]}, "max_budget": 25, "budget_duration": "7d"}'
```

The response is the new scope with its `scope_id`, the `spend` already counted in the current period, and `resets_at`, the UTC date the next period starts. `GET /budget/scope/list?team_id=<team_id>` and `GET /budget/scope/info?scope_id=<scope_id>` return the same fields, with each member's spend in `by_user` for a scope grouped by `user_id`. `POST /budget/scope/update` takes a `scope_id` and changes only the fields you send, and `POST /budget/scope/delete` deletes the scopes listed in `scope_ids`.

The example is what the dashboard saves as a team's shared limit. The default per member is the same body with `"group_by": ["user_id"]`, and a member override adds `"user_id": ["<user_id>"]` to the match.

| Field | What it sets |
| --- | --- |
| `match` | The requests the limit covers. `team_id` is required and takes one team ID. `ai_tool` takes tool IDs, which are `claude-code`, `claude-desktop`, `codex`, `cursor`, `copilot`, `opencode`, `antigravity`, `gemini-cli`, or `user-agent:<product>`. `user_id` takes member IDs, and `org_id` takes the team's organization ID. A request must match every key you send and one value in each |
| `group_by` | `[]`, the default, keeps one counter for the whole match. `["user_id"]` gives each member their own counter and cannot be combined with `match.user_id` |
| `max_budget` | The limit in USD, which must be more than 0 |
| `budget_duration` | The UTC calendar period. `1d` is a day, `7d` or `1w` a week from Monday, `30d` or `1mo` a calendar month, and `12mo` a calendar year. Other counts of days or weeks, such as `14d`, run in back-to-back windows from 1970-01-01 |
| `budget_id` | An existing budget to use instead of `max_budget` and `budget_duration`, which must follow the same rules. Scopes on one budget share its limit, so a limit change through any of them applies to all, and each scope counts its own spend |
| `scope_id` | The scope to change, on `/budget/scope/update` only. Changing `match` or `group_by` returns the scope under a new `scope_id` |

## Know what the limit covers

Clients supply their own `User-Agent`, so they can spoof it. Treat tool budgets as cost controls for clients you manage, not as proof of a client's identity.

Tool resets are independent of the team's overall budget. A limit counts the tool's spend from the start of its current period, including spend from before you set the limit. Spend recorded on releases without tool limits has no tool, so it does not count.

LiteLLM refuses a request once a matching limit is spent. A request under a tool limit also reserves its estimated cost [strictly](./fail_closed_budgets.md) against each of its budgets, so LiteLLM refuses it when that estimate does not fit what is left. The dashboard can briefly lag enforcement while spend updates flush.
