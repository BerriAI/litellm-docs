---
slug: december-townhall-updates
title: "December Townhall Updates: the 1.108 LTS Line, Messages End to End on Rust, and Per-Tool Budgets"
date: 2026-12-03T12:00:00
authors:
  - misbah
description: "A recap of the December LiteLLM town hall: 15 of 25 security commitments complete, the 1.108 LTS line, models.litellm.ai, budgets per AI tool, customer budgets, Lens, Moyai, and /v1/messages running end to end in Rust."
tags: [townhall, security, reliability, product]
hide_table_of_contents: false
---

Thank you to everyone who joined our December town hall. We covered security, stability, and the product updates from the past six weeks.

{/* truncate */}

| Since the October town hall | 22 October to 3 December                |
| --------------------------- | --------------------------------------- |
| New stable lines            | 1.108 (LTS), 1.109, 1.110, 1.111, 1.112 |
| New model entries           | 3,000+ across 69 providers              |

## Security

**Speaker:** Oliver Jensen, Director of Security

We completed 15 of the 25 commitments from the [30 October post](https://docs.litellm.ai/blog/security-incident-oct-21-2026-attack-chain). Releases now use keyless signing, and administrative accounts are separate from general-purpose ones. Secret scanning runs on every repository, and we moved to Okta with phishing-resistant MFA. Internal deployments sit behind an identity-aware proxy, and our disclosure program moved to HackerOne.

The first batch of Patch the Planet fixes with Trail of Bits ships now, so expect more advisories over the next few weeks. Watch the advisories rather than the CVEs, because a CVE can take weeks to arrive. Our [security announcements list](https://security.litellm.ai/mailinglist) is reserved for severe or urgent matters.

The private registry is permanent now and went live on 12 November. Every vulnerability fix still ships in a public release, and we still disclose all of them. Fixes for critical vulnerabilities go there first, under a two-week embargo. Access needs a signed confidentiality agreement, and non-customers can apply. Email support@berri.ai for access.

## Stability

**Speaker:** Kerry Lu, Member of Technical Staff

The LTS pilot runs to the end of the year at least. 1.108 is the LTS line, for teams that stay on one version and still want fixes. It gets security fixes plus the model changes you need for new frontier models. Pin it with `docker.litellm.ai/berriai/litellm:lts`, or with an exact `:1.108.x` tag. Release days also moved. Monday is code freeze and QA, and each Tuesday we cut a candidate and promote last week's to stable.

**Update (December 22):** LTS is now official, with at least three months of support for each LTS line. See [the announcement](/blog/lts-official).

[models.litellm.ai](https://models.litellm.ai) is our public model catalog, built from the open source price file rather than scraped. New since October: an Ask AI chat, deprecation archives that link the provider notice to the replacement model, and RSS feeds. Filter a feed by provider, model, or cloud, then send it to Slack. You hear about price changes on the models you actually run.

## Product

**Speaker:** Ishaan Jaffer, CTO

### Internal AI

![One budget across your AI tools: a team budget of $500 with $266 used, and separate per-tool limits showing Claude Code at $120, GitHub Copilot at $90 and Antigravity at $56](./tool-budgets.jpg)

You can now set one team budget with a separate cap for each AI tool. A limit on Copilot does not stop Claude Code, and budgets apply by team, by member, and by tool. This one is still a preview and targets 1.113.0. See the [AI tool budgets post](https://docs.litellm.ai/blog/ai-tool-budgets).

![Model deprecation management: the LiteLLM UI now raises alerts when a provider retires a model, moving from provider notice to UI alert to migration to resolved](./model-deprecation.jpg)

Model deprecation management closes the loop between the catalog and the gateway. When a provider retires a model, you get an alert that names the date, the replacement, and the keys that still call it. Daily requests break down by key, so you can watch traffic fall and resolve the alert at zero. It does not reroute anything for you, and a deprecation date is a field you set. See the [model deprecation post](https://docs.litellm.ai/blog/model-deprecation-alerts).

![A skill submission pending review in the LiteLLM UI, comparing the currently published skill with the proposed version field by field, with Reject and Approve and publish buttons](./skills-review.jpg)

Skills Gateway v2 lets you upload a skill as a ZIP and review a submission against the published version before it goes out. Version history and download counts are new too. Anyone can propose a skill and an admin approves it, which keeps the gateway your source of truth. Private skills can go to specific keys or teams. It shipped in the [1.110.x release](/release_notes/v1.110.0/v1-110-0). See the [Skills Gateway post](https://docs.litellm.ai/blog/skills-gateway).

Bill reconciliation compares LiteLLM spend with your OpenAI, Bedrock, Azure, and Vertex AI bill (on main). LDAP team sync creates teams from LDAP groups, and one request can create and email a key to every team member. Budget rollover is in, along with Cursor CLI, Claude, and ChatGPT subscriptions through the gateway, and [FIPS mode](https://docs.litellm.ai/docs/proxy/fips_mode). Every model also has a `-latest` alias now, and OpenCode Go, Morph, Abliteration, and Refuseless are new providers.

### External AI

![LiteLLM customer organizations view: one customer with app budgets, where the search app shows budget exhausted and the chat app has $1,000 remaining](./customer-budgets.jpg)

Budgets now work at every level of your customer hierarchy. Before, you had only a single end user field, which was too blunt for real agent traffic. You can now set limits by organization, by team, by member, and by app, and new tables track the spend at each level. A customer who runs both Search and Chat can give each app its own cap. Search can then hit its limit without taking Chat down with it. See the [customer management post](https://docs.litellm.ai/blog/customer-management).

![Prompt caching dashboard flagging three models below a 20 percent hit rate, with an overall hit rate of 46.2 percent, 46.8M uncached prompt tokens, and a daily hit rate trend showing one model dropping off a cliff](./prompt-caching.jpg)

Prompt caching can stop working the moment you onboard a new model, and the first sign is usually the bill. One user told us their hit rate dropped to zero without any warning. The dashboard now watches the hit rate for every model and flags the ones below a threshold you choose. It also estimates what the missed cache hits cost you, though that figure is an estimate rather than a measured loss. Available from source on main. See the [prompt caching alerts post](https://docs.litellm.ai/blog/prompt-caching-alerts).

![A LiteLLM performance alert showing spend on the Research owner rising to six times its baseline, $1,200 against a usual $200, with the daily spend chart and the affected resource](./performance-alerts.jpg)

Performance alerts flag unusual spend, traffic, errors, and latency against a saved baseline. A key at a $200 daily average that jumps to $1,200 now raises an alert. Each alert names the model, team, user, or key behind it, and goes out as a webhook. See the [performance alerts post](https://docs.litellm.ai/blog/performance-alerts).

A few more landed in stable releases between v1.110.0 and v1.112.0. Priority queues handle bursty traffic, and shared capacity lets a team borrow another team's idle TPM and RPM. Realtime voice covers GPT-Live over WebRTC, fal.ai has first-class support, and you can turn off prompt storage in spend logs.

### Lens

![Lens token flow: 99.9M tokens traced from work type through model to outcome, with coding and feature work at 50 percent, troubleshooting at 13 percent, and 95 percent of requests completed](./lens-token-flow.jpg)

Lens is our tracing and observability product, in beta and open to design partners. Token Flow traces tokens from work type, through model, to outcome, so a hundred million tokens resolve into feature work, troubleshooting, and bug fixes. You can open a single agent run and step through its calls, or read Findings and Reports, where Lens proposes a change. Someone asked how this compares with Langfuse or MLflow. The answer is that traces and cost now sit in one place, under one set of access controls. See the [Lens docs](https://docs.litellm.ai/docs/proxy/lens).

### Moyai

![A pull request opened by a Moyai agent, fixing streaming retries on rate limits, with three changed files, 18 of 18 checks passed and the diff ready for review](./moyai-workspace.jpg)

Moyai is our cloud agent platform, also in beta and open to design partners. It runs agents on infrastructure you own, so a run continues after you close your laptop. Start one from Slack or the browser, and Moyai leaves a draft pull request. It uses gateway models, approved MCP tools, and your team's skills. You can also give each bot one job, so one of our engineers runs a QA bot, a developer bot, and a release bot. See the [Moyai docs](https://docs.litellm.ai/docs/self_hosted_coding_agents/moyai).

### Coding agents and Decisions

**Speaker:** Mateo Wang, AI Engineer

In Codex, the `/model` picker now lists your gateway's chat models with names from your provider and our cost map. It needs Codex CLI 0.161 or newer. In Claude Code, a developer on several teams can pick which team pays at `/login`. That shipped in v1.109.0.

The Decisions API keeps growing:

- v1.109.0 added Nace Drex, Microsoft-Decision-1 on Azure AI, LM Studio, Ollama, and Baseten models.
- v1.110.0 added Parallel AI web-grounded decisions and EmpirioLabs aplomb-1.
- v1.111.0 adds Gemini Decision 1 at $0.10 per million input tokens, Nace drex-max, and Vercel AI Gateway.

### Rust

**Speaker:** Nate Armstrong, Lead Rust Engineer

In October we changed the plan and went depth-first on the busiest path. `/v1/messages` now runs end to end in Rust for Anthropic, Azure, Bedrock, and Vertex. Rust checks virtual keys, teams, and budgets, settles spend, and sends logs to S3 and metrics to Prometheus. No Python runs in the request loop. Set `LITELLM_RUST_FIRST=1` to turn it on. This is a thin path, not the whole gateway, so Rust hands a request back to Python when it cannot handle every setting.

| Overhead at 50 rps | Rust   | Python   |
| ------------------ | ------ | -------- |
| Median             | 0.9 ms | 79.3 ms  |
| p99                | 1.8 ms | 1,588 ms |
| CPU cores          | 0.15   | 2.92     |

Those numbers come from a test branch, and the [benchmarks post](https://docs.litellm.ai/blog/better-benchmarks) has the method. The fast path that ships today measures about 6 ms p50 and 8.5 ms p99 under a heavier load. We close that gap quickly, and chat completions come next. Progress is public at [docs.litellm.ai/rust-migration](https://docs.litellm.ai/rust-migration), with weekly updates in [discussion #48869](https://github.com/BerriAI/litellm/discussions/48869).

## Open source

Kenneth ([kenneth-berri](https://github.com/kenneth-berri)) is our dedicated open source engineer, so add him when your pull request needs a review. We still hire for security, and HackerOne now triages our reports. Lens and Moyai both take design partners, and we will follow up with a form.

Thank you for using LiteLLM. **The LiteLLM Team**
