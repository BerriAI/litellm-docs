---
title: Import a skill from GitHub once
sidebar_label: Import once from GitHub
description: Copy a GitHub skill into LiteLLM Skills Hub with the dashboard or API. Review the submission and verify the published version.
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Import a skill from GitHub once

<SinceVersion v="1.110.0" />

Add [view-usage](https://github.com/BerriAI/litellm-skills/tree/main/view-usage) to [Skills Hub](../skills_gateway.md) so your team can ask their agent, “Which team spent the most on AI last week?”

LiteLLM saves a snapshot. For automatic updates, [sync skills after each merge](./github.md).

{/* TODO: Add a Loom walkthrough of the one-time import and review. */}

## Before you begin

You need write access to Skills Hub. A proxy admin reviews member submissions. Admins publish directly. New skills are [public by default](./access.md).

## Import a skill

<Tabs queryString="method">
<TabItem value="dashboard" label="UI" default>

1. Open **Skills Hub** > **+ Register your skill** > **Add from URL**. On v1.110.x and v1.111.x, select **Import URL** instead.
2. Paste `https://github.com/BerriAI/litellm-skills` into **Source URL**.
3. Select **Store a copy in LiteLLM** and enter `view-usage` in **Skill selector**.
4. Select **Submit for approval**. If you're a proxy admin, select **Register skill**.

![The registration form with the LiteLLM skills repository and view-usage selected.](../../img/skills_gateway/github-import.png)

Track your request in **My submissions**. Once published, open **Published skills** > **view-usage** > **Install / Share**.

<details id="approve-a-skill">
<summary>Approve or reject a submission as a proxy admin</summary>

Open **Skills Hub** > **Submissions**. Select **Review** beside `view-usage`.

![The pending view-usage submission and its Review button.](../../img/skills_gateway/github-submissions.png)

Select **Download submitted ZIP** and inspect the files. Choose **Approve and publish** or **Reject**.

</details>

</TabItem>
<TabItem value="api" label="API">

In Bash, replace `https://litellm.example.com` with your gateway URL. Enter your [virtual key](../proxy/virtual_keys.md) at the prompt.

```bash
LITELLM_URL="https://litellm.example.com"
read -rsp "LiteLLM key: " LITELLM_API_KEY
echo

curl --fail-with-body "$LITELLM_URL/skill-hub/skills/import" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://github.com/BerriAI/litellm-skills",
    "skill": "view-usage"
  }'
```

For another skill, replace `url` with the repository URL and `skill` with the name in `SKILL.md`.

If you see `pending_review`, send the `submission_id` to a proxy admin. Admins get the published skill. If you get `409`, check the existing skill's source before you refresh it.

<details>
<summary>Approve or reject a submission as a proxy admin</summary>

Use the same `LITELLM_URL` as above. Enter your admin key and the submission ID.

```bash
read -rsp "Admin key: " LITELLM_MASTER_KEY
echo
read -rp "Submission ID: " SUBMISSION_ID
SUBMISSION="$LITELLM_URL/skill-hub/submissions/$SUBMISSION_ID"

curl --fail-with-body "$SUBMISSION" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
curl --fail-with-body "$SUBMISSION/archive" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -o submitted-skill.zip
```

Check that `submission.status` is `pending_review` and inspect the ZIP. On v1.111.0 or later, replace `0` with the `submission.revision` you reviewed. On v1.110.x, omit `-d` and its value to send the request without a body. To reject the submission, change `/approve` to `/reject`.

```bash
curl --fail-with-body -X PUT "$SUBMISSION/approve" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"expected_revision":0}'
```

Expect `"action": "approved"` or `"action": "rejected"`. If you get `409`, [review the latest submission](./api.md#submissions-and-approval).

</details>

<details>
<summary>Verify the published version</summary>

```bash
curl --fail-with-body "$LITELLM_URL/skill-hub/skills/view-usage" \
  -H "Authorization: Bearer $LITELLM_API_KEY"
```

For a new skill, expect `"name": "view-usage"` and `"version": "1.0.0"`. To install it, [download the ZIP](./api.md#browse-and-download).

</details>

</TabItem>
</Tabs>

<details open id="refresh-from-source">
<summary>Refresh a published skill from GitHub</summary>

<SinceVersion v="1.115.0-dev.2" />

Refresh `view-usage` to check for changes without importing it again.

<Tabs queryString="refresh">
<TabItem value="dashboard" label="UI" default>

Open **Skills Hub** > **Published skills** > **view-usage**. Select **Refresh from source**.

![Refresh from source next to Install / Share on the view-usage page.](../../img/skills_gateway/github-refresh-button.png)

Check **Stored source**. Leave **Git ref** blank to reuse the saved branch, tag, or commit. For this public repository, leave **Access token** blank. Select **Refresh**.

![Refresh skill from source dialog with the LiteLLM skills repository and optional Git ref and access token fields.](../../img/skills_gateway/github-refresh-dialog.png)

</TabItem>
<TabItem value="api" label="API">

Send `POST /skill-hub/skills/view-usage/refresh` without a request body to reuse the saved Git ref. In Bash, replace `https://litellm.example.com` with your gateway URL. Enter a [virtual key](../proxy/virtual_keys.md) with write access to Skills Hub at the prompt.

```bash
LITELLM_URL="https://litellm.example.com"
read -rsp "LiteLLM key: " LITELLM_API_KEY
echo

curl --fail-with-body -X POST \
  "$LITELLM_URL/skill-hub/skills/view-usage/refresh" \
  -H "Authorization: Bearer $LITELLM_API_KEY"
```

</TabItem>
</Tabs>

If the files match, LiteLLM keeps the current version. If the files differ, proxy admins publish a new version directly. Members submit changes for [admin approval](./dashboard.md#review-a-submission).

</details>

<details>
<summary>Refresh from a private repository</summary>

Enter a read-only GitHub token in **Access token**. For the API, send the token in the `access_token` field of the JSON request body. LiteLLM uses the token for this refresh only. Provide it again each time you refresh.

</details>

## What's next?

- [Choose who can install a skill](./access.md).
- [Install a skill in your agent](../skills_gateway.md#install-a-skill).
