---
slug: lts-official
title: "LTS is now official: three months of support for every LiteLLM LTS line"
date: 2026-12-22
authors:
  - yuneng
description: "Long-term support (LTS) is now an official part of how we release LiteLLM. We plan to support each LTS line for three months, and 1.108 until around mid-February 2027."
tags: [release, support]
hide_table_of_contents: false
---

We're thrilled to share that long-term support (LTS) is now an official part of how we release LiteLLM, with three months of planned support for each LTS line! LTS gives your team one version to rely on for months at a time, while you keep getting security fixes and fixes to the core product.

When a new LTS line comes out, we plan to keep supporting the previous one for about two weeks to give teams time to upgrade.

| LTS line | First released | Planned support until |
| --- | --- | --- |
| [1.108](/release_notes/v1.108.0/v1-108-0) | November 4, 2026 | Around mid-February 2027 |
| Next LTS line (estimated to be 1.120) | Around late January 2027 | Around late April 2027 |

The future dates are estimates.

{/* truncate */}

## Why we're making it official

The feedback on LTS has been very positive! We started in November 2026 with a one-month pilot on 1.108, then extended it through December 31, 2026.

Teams also told us they wanted to stay on one version for longer. Based on that feedback, we're making LTS official with three months of support.

## What you get on LTS

LTS focuses on security fixes, major LLM translation fixes, and major cost tracking fixes, including support for selected new models and endpoints. Our goal is for you to use the core product and track your costs without needing to upgrade off LTS.

Other new features, refactors, and performance improvements go into our weekly releases. We review other changes on a per-request basis. Reach out in your support channel if there's something you need on LTS.

## What's next

The next LTS line is planned for around late January 2027, and we currently estimate it will be 1.120. We'll confirm the version and the 1.108 end date here on our blog.

## What this means for you

If you're already on the 1.108 LTS line, there's nothing you need to do right now. If you want to stay on 1.108 while you plan your upgrade to the next LTS line, pin a 1.108.x image, because the `lts` image tag moves to the new LTS line when it comes out.

If you're not on LTS yet, you can get started with the newest release marked (LTS) on our [releases page](https://github.com/BerriAI/litellm/releases?q=LTS&expanded=true).

Thank you to everyone who ran the pilot and told us what you needed. If you have feedback on LTS, we'd love to hear it in your support channel or at [support@berri.ai](mailto:support@berri.ai).
