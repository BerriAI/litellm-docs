---
title: Manage skills in the dashboard
sidebar_label: Manage skills in the dashboard
description: Upload a skill, review member submissions, publish new versions, and check who downloads each skill in LiteLLM Skills Hub.
---

# Manage skills in the dashboard

<SinceVersion v="1.110.0" />

Open **Skills Hub** in the LiteLLM dashboard to share a skill or update an existing one.

## Before you begin

Ask your gateway administrator to apply the Skills Hub database migrations. You need write access to submit a skill. A proxy administrator can review submissions and publish skills directly.

## Upload a skill

To [import a GitHub skill once](./github_import.md) or add a skills.sh link, choose **Add from URL** and **Store a copy in LiteLLM**. Older dashboards call this **Import URL**.

To upload your own files, set the name and description at the top of [`SKILL.md`](./api.md#upload-or-import). Then follow these steps.

1. ZIP `SKILL.md` with the files your skill needs. Put `SKILL.md` at the archive root or inside one top-level folder. Limit the ZIP to 10 MiB.
2. Select **Register your skill** (**Add Skill** in earlier releases), choose **Upload ZIP**, then select your file.
3. Select **Submit for approval**. Proxy admins select **Register skill** to publish without review.

![The skill registration form with Upload ZIP selected and a file picker for the archive.](../../img/skills_gateway/upload-skill.png)

Check **My submissions** for the admin's decision. Teammates can access your changes after approval. New skills are public after publication. Use [private skill access](./access.md) to restrict them to selected keys or teams.

To install a published skill, open it and choose **Install / Share**. Copy the command for your agent, or download the ZIP from the skill's details.

## Review a submission

1. Open **Submissions** as a proxy admin and select **Review** on a pending submission.
2. Compare **Currently published** with **Proposed**. Select **Download submitted ZIP** to inspect an uploaded package.
3. If your administrator has [configured a scanner](./api.md#optional-security-scans), select **Scan for threats**. Check the findings, risk score, and notices about incomplete analysis.
4. Select **Approve and publish**, or **Reject** with an optional reason.

![The review dialog compares the published skill with the proposal and offers Reject and Approve and publish.](../../img/skills_gateway/review-submission.png)

![A completed security scan of a test skill shows two findings and a risk score of 42 out of 100.](../../img/skills_gateway/security-scan.png)

*Example scan of a test skill.*

Scanning is optional. An admin decides whether to approve or reject the submission. Until you approve an update, teammates keep using the published version.

## Publish a new version

1. Open a published skill and select **Edit Skill**.
2. Choose **Upload ZIP** to replace its files. Keep the same skill name in `SKILL.md`.
3. Leave **Version override** blank to increment the patch version, such as `1.0.0` to `1.0.1`. Enter a higher semantic version, such as `1.1.0`, to override it.
4. Submit the update for approval as a member, or select **Save changes** as an admin.

In **Version history**, select **Download retained ZIP** beside an earlier version to download it. You need current access to the skill and a retained archive. Source-reference entries contain metadata without external files.

New skills start at `1.0.0`. For an existing skill without history, publish an update to start recording versions. See [versions and updates](./api.md#versions-and-updates) for API examples.

## See who downloads a skill

Check **Downloads** in the catalog for totals. As a proxy admin, open a skill's **Downloads** tab to see authenticated downloads with the time, user or key owner, team, and version when available.

![The Downloads tab shows totals and a history entry with the download time, user or key owner, team, and version.](../../img/skills_gateway/download-history.png)

*Example download history for a test skill.*

Totals include repeat and anonymous downloads through the gateway. Anonymous downloads have no individual history. Shared keys identify their owner. You cannot distinguish people using the same key. Downloads do not confirm installs or skill executions. See [download counts and history](./api.md#download-counts-and-history) for the admin API.

## What's next?

- [Control access to a skill](./access.md).
- [Install a skill in Claude Code](./claude_code.md).
