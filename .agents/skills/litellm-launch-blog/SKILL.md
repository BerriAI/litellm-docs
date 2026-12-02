---
name: litellm-launch-blog
description: Create or revise a LiteLLM feature-launch blog with branded hero variants, authentic product screenshots, and a verified Docusaurus preview. Use for product onboarding and launch assets; keep engineering deep dives in the engineering-blog workflow.
---

# LiteLLM launch blog and images

Turn feature PRs or a product brief into a launch post that explains who needs the feature, how to start using it, and what happens after traffic runs. Deliver the post and its images in the actual blog site. Follow the user's requested scope; an invocation does not authorize unrelated product changes or social publishing.

## Establish the story and feature truth

- Read the supplied PRs, current implementation, related docs and repository instructions. LiteLLM documentation lives in BerriAI/litellm-docs; discover its current layout and scripts instead of using the old docs/my-website path.
- Write one sentence naming the audience, problem and central benefit. Make the intro, hero and worked example explain that benefit. Keep a short record of approved copy, chosen hero and other settled decisions; preserve them during later revisions.
- Verify the role, click path, exact field labels, save behavior and scope of each control. Distinguish team defaults, member overrides and overall limits when relevant. Explain where information actually appears; a requested screen is not evidence that it exists. Show related screens together when necessary rather than inventing a missing product surface.
- Check implementation and availability separately. A merged PR is not proof of a stable release. Name the first verified release, release candidate or upcoming version near the top. Recheck dates and release wording before delivery.

## Write a short getting-started post

Keep a concise audience section, then follow the user's requested sequence. A useful launch story is setup at the team level, configuration for a specific member or resource, observed usage, then enforcement or the resulting behavior. Use four numbered steps for that workflow, not as a mandatory structure for unrelated topics.

Use one coherent demo across the hero, controls, usage and outcome. For a spend feature, show consumption and the limit together, then what stops and what can continue when a limit is reached. Verify sums, percentages, remaining amounts, units, dates, identities, reset periods and scopes. Budget-period totals can differ from a selected Usage date range.

Apply Stop Slop before delivery. If that skill is unavailable in Devin, use this editing pass: address the reader, use active voice and specific nouns, cut filler and hype, remove em dashes and rhetorical setups, vary sentence lengths, and delete repeated conclusions. Do not force SEO slogans, FAQ, takeaways, a catalog tour or an Enterprise pitch into a simple onboarding story. End with a relevant setup link.

## Design the hero in LiteLLM's visual language

Use [Customer Management](https://docs.litellm.ai/blog/customer-management) and the [AI tool budgets source](https://github.com/BerriAI/litellm-docs/tree/main/blog/ai-tool-budgets) as quality references, then inspect recent posts and their actual hero assets before drawing. Use their current colors, typography, spacing and logo treatment. Treat references such as Vercel as guidance for restraint and polish, while retaining LiteLLM's identity.

Choose a composition suited to this feature instead of copying the previous launch. Prefer a readable product crop or a simple explanatory graphic when it tells the story. Make official provider or tool logos and names recognizable at social-feed size. Include meaningful consumption, totals or thresholds when they explain the benefit; avoid gratuitous color and decorative cards.

When the user asks for options, show three or four materially different compositions in LiteLLM's palette in one comparison view. Label variants, explain the difference briefly, and use the selected version consistently for the article and social export. Freeze it after approval unless the user changes direction. Export a crisp 16:9 hero and social image, with editable source where practical.

## Capture authentic product images

- Verify the canonical upstream revision against the capture checkout and inspect local UI customizations. Render existing product components without altering their layout or adding capabilities for the screenshot. Disclose any material freshness or verification gap.
- Capture actual UI states with safe demo data and label them as demo data. Keep member identity and scope clear. A synthetic dashboard illustration is not a product screenshot. AI image generation can support an illustrative hero, not fabricate product evidence.
- Retain clean originals and framed exports. Capture at sufficient pixel density instead of enlarging a small image and calling it high resolution. Inspect the published-size result for clipped controls, loading states, unreadable logos, focus rings and inconsistent data. Change the supported capture method or disclose a remaining rendering issue; do not silently repaint the UI.
- For requested Xnapper captures, use native Xnapper when available. The approved starting preset is charcoal #101012, padding 64, corner radius 20 and shadow 25; adapt it to the current brand reference or user direction. Watermarked exports with clean originals are acceptable. Preserve a watermark when present. If Xnapper is unavailable, provide originals and identify any alternative as Xnapper-style rather than claiming a native export.
- Write useful alt text and captions. Recheck the copy, screenshots and calculations together after revisions.

## Review and preview

For a full launch package, use four successive independent review rounds when agents are available: story and feature truth; brand references and hero options; product workflow and image/data agreement; final copy and rendered page. Give reviewers the actual source material, past posts and hero assets. Apply concrete findings before the next round. For a narrow edit, review the affected parts without reopening approved work. Honor any user-specified review count.

Preview in Docusaurus, not only a standalone gallery. Check the chosen hero, byline, release note, steps, figures, captions and setup links. Verify desktop and mobile layouts, image loading, horizontal overflow, console errors, and site navigation/footer in the relevant themes. Scope post-specific CSS to the post. Use a production preview to verify internal links that a focused preview may omit. Build into a separate output directory before replacing a live preview.

Run the repository's relevant build, typecheck, writing and structure checks. Check exported images after production optimization; report meaningful limitations. Do not introduce product behavior merely to make the blog true.

## Deliver and hand off

When implementation and PR publication are authorized, file or update a focused PR with the originating references, actual screenshots, validation and remaining limitations. Verify there are no target-branch conflicts. Reuse an open PR; make a follow-up if it has already merged. Distinguish filed, queued, merged and deployed states in updates.

Before every commit, push or upload, scan the exact outgoing files, metadata and history for secrets using a secret scanner and matching against available known credentials without printing them. Inspect screenshots and nested artifacts. Exclude private deployment instructions and internal operational details. Apply the same protection to delegated work.

Follow the user's current handoff authorization. Send PR handoffs only by DM to the configured PR Babysitter, deduplicate existing handoffs, verify delivery and return its link. Never post them in eng-pr-reviews or another channel. Draft LinkedIn or X copy when requested; publish it only with explicit authorization.

Return the blog preview, chosen hero and image exports, PR status and any material limitations. Keep reusable guidance free of task-specific IDs, local temporary paths and private routing details.
