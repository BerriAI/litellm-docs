---
title: Budget by AI tools
description: Set per-member spend limits for coding tools, check spend against each limit, and open Usage for more detail.
---

Set a separate USD limit for each coding tool a member uses through a team. If a member reaches their Claude Code limit, LiteLLM blocks new Claude Code requests for that member on that team. The member can still use Cursor if it has budget available and the request passes the other proxy limits.

LiteLLM recognizes tools such as Claude Code, Cursor, GitHub Copilot, Codex, OpenCode, Antigravity, and Gemini CLI from the request's `User-Agent` header. You can also set limits for other client products once LiteLLM has recorded their spend.

## Set a limit in the dashboard

Open **Teams**, select a team, then go to **Members**. On the member's row, select **Budget by AI tools**. Choose **Set limit** next to a tool, enter an amount in USD, then select **Save**. If the tool has no spend or limit, expand **Tools with no spend or limit** to find it.

To change or remove a limit, choose **Edit limit**. Clear the amount and save to remove the limit without clearing spend. A limit of `0` blocks requests for that tool.

## Monitor spend

Check the member row for total tool spend and the number of tools at or near their limits. These are tool-specific totals, separate from the overall team member budget.

![Member row showing $0.51 in tool spend and one tool at its limit](/img/ai-tool-budgets-members.png)

Open **Budget by AI tools** to see recorded spend against each saved limit. For example, **$0.15 of $0.135** means the member has passed that tool's limit. The progress bar flags a tool as **Near limit** once it reaches 80% and **At limit** once it reaches or exceeds 100%.

![Budget dialog showing Claude Code at its limit, other tools' spend, and links to Usage](/img/ai-tool-budgets-dialog.png)

Choose **View team usage** for a time-based breakdown. If Claude Code or Claude Desktop has recorded spend, click its name to open its Usage panel scoped to that team member. Usage reports activity over the selected dates; the budget dialog shows cumulative spend.

## Set or read a limit through the API

Use a proxy admin key or credentials with team or organization admin access. Set `LITELLM_URL` to your proxy URL and `LITELLM_API_KEY` to your key. Replace `TEAM_ID` and `USER_ID` with the team's and member's IDs.

```bash
endpoint="${LITELLM_URL}/team/TEAM_ID/member/USER_ID/ai_tool_budgets"

curl -sS "$endpoint" \
  -H "Authorization: Bearer $LITELLM_API_KEY"

curl -sS -X PUT "$endpoint" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"tool_id":"claude-code","max_budget":25}'
```

Both calls return the member's recorded tool rows, with `tool_id`, `spend`, and `max_budget` for each row. For an observed custom client, copy the `tool_id` from the GET response, for example `user-agent:customclient`. Send `"max_budget": null` to remove a limit.

## Know what the limit covers

Clients supply their own `User-Agent`, so they can spoof it. Treat tool budgets as cost controls for clients you manage, not as proof of a client's identity.

Tool spend does not reset, even if the team budget resets. LiteLLM checks recorded spend before admitting a request and records the cost afterward. A request admitted below the limit can take spend over it, and the dashboard can briefly lag enforcement while spend updates flush.
