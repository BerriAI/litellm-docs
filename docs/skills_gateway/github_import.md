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

1. Open **Skills Hub** > **+ Register your skill** > **Add from URL**.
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

<details>
<summary>Refresh this copy manually</summary>

Open **Published skills** > **view-usage** > **Refresh from source**. Leave **Git ref** blank to reuse the saved ref and select **Refresh**. If the files match, LiteLLM tells you the skill is up to date.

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

Check that `submission.status` is `pending_review` and inspect the ZIP. Replace `0` with the `submission.revision` you reviewed. To reject the submission, change `/approve` to `/reject`.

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

<details>
<summary>Refresh this copy manually</summary>

```bash
curl --fail-with-body -X POST \
  "$LITELLM_URL/skill-hub/skills/view-usage/refresh" \
  -H "Authorization: Bearer $LITELLM_API_KEY"
```

If the files match, LiteLLM returns the current version. Changes follow the same approval process as the first import.

</details>

</TabItem>
</Tabs>

## What's next?

- [Choose who can install a skill](./access.md).
- [Install a skill in your agent](../skills_gateway.md#install-a-skill).
