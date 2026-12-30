---
title: Control access to skills
sidebar_label: Control access
description: Make a skill private, grant access to selected LiteLLM keys and teams, and check which skills a member can use.
---

# Control access to skills

New skills are public in the marketplace when you publish them. A private Git repository does not limit access to the published skill.

## Before you begin

Use a proxy administrator key for `LITELLM_MASTER_KEY`. Replace `https://your-proxy` with your gateway URL and `internal-runbook` with an existing skill name.

## Make a skill private

<SinceVersion v="1.110.0" />

Unpublish the skill to remove it from the public catalog and the anonymous Claude Code marketplace. LiteLLM keeps the skill and its access grants.

```bash
curl --fail-with-body -X POST https://your-proxy/skill-hub/skills/internal-runbook/unpublish \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

To make the skill public again, replace `unpublish` with `publish`. A change to visibility keeps the current version.

## Grant access to a key or team

Open the key or team in the dashboard. Under **Allowed Skills**, select the private skill and save the changes.

To create a key with access to `internal-runbook` through the API, set `object_permission.skills`.

```bash
curl -X POST https://your-proxy/key/generate \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"object_permission": {"skills": ["internal-runbook"]}}'
```

If both the key and its team specify skills, LiteLLM grants only the skills on both lists. If only one list exists, LiteLLM uses that list.

## Verify access

Set `LITELLM_API_KEY` to the key you granted access to. Request the skill with that key.

```bash
curl --fail-with-body https://your-proxy/skill-hub/skills/internal-runbook   -H "Authorization: Bearer $LITELLM_API_KEY"
```

Look for `"name": "internal-runbook"` in the response. If the request fails, check **Allowed Skills** on both the key and the team. Proxy administrators can see every skill, so use a member key for this check.

## What's next?

- [Download a private skill with a LiteLLM key](./api.md#browse-and-download).
- [Use a private skill in Claude Code](./claude_code.md#use-private-skills).
