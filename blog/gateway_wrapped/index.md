---
slug: gateway-wrapped
title: "LiteLLM Wrapped: your AI Gateway's year in one card"
date: 2026-12-04T09:00:00
authors:
  - ishaan
description: "LiteLLM Wrapped gives proxy admins a shareable recap of their AI Gateway's year: requests, tokens, top models, top agents, and top clients."
tags: [admin-ui, usage, ai-gateway]
image: ./hero.png
hide_table_of_contents: true
---

![LiteLLM Wrapped hero showing a 2026 recap card with requests, tokens, top models, and top agents.](./hero.png)

LiteLLM Wrapped is a recap of your AI Gateway's year. Proxy admins open it from the Admin UI and get one card with the year's requests, tokens, top models, top agents, and top clients, ready to download as a PNG and share.

Wrapped is merged and has not shipped in a stable release yet. It will be in the next LiteLLM release after v1.113.0. Upgrade to that release or later to see it.

{/* truncate */}

## What's on the card

The card covers the whole gateway for the calendar year. It shows total requests and tokens, your top model and provider mix, your busiest day, a daily activity heatmap, and cache savings. Top agents and top clients, such as Claude Code or Cursor, appear when your gateway has data for them. Spend is hidden until you turn it on, so the card is safe to share by default.

![LiteLLM Wrapped opened in the Admin UI, with the recap card next to the Download PNG button and the Hide spend toggle.](./wrapped_open.png)

This is Wrapped opened in the Admin UI for a demo gateway, with spend turned on.

## Where to find it

After you upgrade, the Usage page shows a "See your 2026 Wrapped" banner, and the Notifications bell has a matching entry. Click either one to open your recap. Nothing opens by itself, and you can dismiss the banner.

![Usage page banner that reads "See your 2026 Wrapped" with Open Wrapped and Dismiss buttons.](./usage_banner.png)

![Notifications panel with a "See your 2026 Wrapped" announcement.](./bell.png)

## Built to stay off your AI Gateway's hot path

Wrapped loads only when an admin clicks it. The recap is built by one background job that reads the daily usage rollups, never the raw spend logs, in small chunks with a two second limit per query. The result is cached for 24 hours and shared across workers through Redis.

We tested it on a database shaped like a large production gateway, with 1 million daily user rows and 2.1 million daily tag rows, while 250 spend writes per second ran against the same tables. The recap finished in about 5 seconds, proxy memory stayed flat, and write latency did not change. On a much larger synthetic gateway with 37 million rollup rows, the job stops at its four minute limit and the card shows a partial recap with a notice.

See the change in [PR #56107](https://github.com/BerriAI/litellm/pull/56107).
