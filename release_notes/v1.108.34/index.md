---
title: "LiteLLM v1.108.34 (LTS) tightens SSO email matching and fixes guardrails"
description: "First SSO and JWT sign-ins link by exact email only to an unlinked user, and guardrails on /v1/messages keep Claude Code system prompts intact."
slug: "v1-108-34"
date: 2026-12-23T04:55:09
authors:
  - name: Krrish Dholakia
    title: CEO, LiteLLM
    url: https://www.linkedin.com/in/krish-d/
    image_url: https://pbs.twimg.com/profile_images/1298587542745358340/DZv3Oj-h_400x400.jpg
  - name: Ishaan Jaff
    title: CTO, LiteLLM
    url: https://www.linkedin.com/in/reffajnaahsi/
    image_url: https://pbs.twimg.com/profile_images/1613813310264340481/lz54oEiB_400x400.jpg
  - name: Yuneng Jiang
    title: Senior Full Stack Engineer, LiteLLM
    url: https://www.linkedin.com/in/yuneng-david-jiang-455676139/
    image_url: https://avatars.githubusercontent.com/u/171294688?v=4
hide_table_of_contents: false
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

:::tip

`v1.108.34` is a patch release on the 1.108 LTS line. The `lts` image tag always points to the latest LTS release, so pull `docker.litellm.ai/berriai/litellm:lts` to stay on the newest LTS patch. See the [LTS pilot](/docs/enterprise/lts_pilot).

:::

## Deploy this version

<Tabs>
<TabItem value="docker" label="Docker">

```bash
docker run \
-e LITELLM_MASTER_KEY="sk-<paste-a-long-random-key>" \
-e DATABASE_URL="postgresql://<user>:<password>@<host>:5432/<dbname>" \
-e STORE_MODEL_IN_DB=True \
-p 4000:4000 \
docker.litellm.ai/berriai/litellm:1.108.34
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install 'litellm[proxy]==1.108.34'
```

</TabItem>
</Tabs>

This release is published as [`ghcr.io/berriai/litellm:v1.108.34`](https://github.com/BerriAI/litellm/pkgs/container/litellm). See the [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.108.34) and the full [releases page](https://github.com/BerriAI/litellm/releases).

:::danger Breaking Changes

Changes from [`v1.108.33`](/release_notes/v1.108.33/v1-108-33) that need action when upgrading.

**A first SSO or JWT sign-in links by email only to an unlinked user with that exact email.** When a sign-in ID is new, LiteLLM looks for a user with the same email. It no longer links to that user when your identity provider sends `email_verified: false`, or when the user is already linked to another sign-in ID. The person gets a new user instead, without the email if another user already has it. With JWT auth, a new user is created only when `user_id_upsert` is on, and otherwise the sign-in finds no user. Sign-ins that are already linked keep working, and an identity provider that sends no `email_verified` claim can still link an unlinked user. If you create users ahead of time and your identity provider marks emails unverified, set the environment variable `LITELLM_EMAIL_FALLBACK_LINKS_ANY_USER=true` before you upgrade. It restores all of the earlier matching. See [PR #60606](https://github.com/BerriAI/litellm/pull/60606).

:::

`v1.108.34` is a patch release on top of [`v1.108.33`](/release_notes/v1.108.33/v1-108-33). It adds the `LITELLM_EMAIL_FALLBACK_LINKS_ANY_USER` setting and no database migrations. The `v1.108.34` tag points at [`39b29fd`](https://github.com/BerriAI/litellm/commit/39b29fdb4cf452cab80f26acdf8976e9db3e867b).

### What's Changed

- **Vertex AI and Gemini:** Added `gemini_` cost map flags, so new Gemini models can work without upgrading LiteLLM - [PR #59827](https://github.com/BerriAI/litellm/pull/59827)
- **Guardrails:** Fixed guardrails on `/v1/messages` dropping Claude Code's billing header and repeating the last system block unmasked, broken since v1.108.13 - [PR #60110](https://github.com/BerriAI/litellm/pull/60110), [PR #60176](https://github.com/BerriAI/litellm/pull/60176)
- **Logging and observability:** Fixed provider error details, like Azure content filter results, missing from spend logs, OTel spans, and Logs UI - [PR #59647](https://github.com/BerriAI/litellm/pull/59647)
- **Keys, teams and auth:** Changed first SSO and JWT sign-ins to match by exact email and link only to a user with no other sign-in id - [PR #60606](https://github.com/BerriAI/litellm/pull/60606)
- **Deployment:** Improved Docker images by updating the Wolfi base image to glibc 2.44-r39 - [PR #60783](https://github.com/BerriAI/litellm/pull/60783)
- **Performance:** Fixed spend tracking pinning database connections when Postgres runs behind AWS RDS Proxy, broken since v1.106.0 - [PR #60603](https://github.com/BerriAI/litellm/pull/60603)

Each change is on the 1.108 LTS line, linked above. The sign-in change also ships in [`v1.111.0`](/release_notes/v1.111.0/v1-111-0) and later. {/* keep-version-note */}

## Full Changelog

https://github.com/BerriAI/litellm/compare/v1.108.33...v1.108.34
