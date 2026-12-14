---
title: Sync skills from GitHub
sidebar_label: Sync from GitHub on merge
description: Use GitHub Actions to check skills in pull requests and submit new or changed skills to LiteLLM Skills Hub each time you merge to main.
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import SyncScript from './_sync_script.mdx';

# Sync skills from GitHub

<SinceVersion v="1.110.0" />

Use GitHub Actions to sync a repository with [Skills Hub](../skills_gateway.md). Each merge to `main` submits new or changed skills for review.

For one [imported skill](./github_import.md), open **Skills Hub** > **Published skills**, select the skill and choose **Refresh from source**. The dashboard refreshes it on demand. Automatic updates require a CI job or scheduler.

<details>
<summary>Automate updates for one imported skill with the API</summary>

After you [import view-usage](./github_import.md) and publish it, run this command on a schedule or after each merge. Set `LITELLM_URL` to your gateway URL and store a member key with write access in `LITELLM_API_KEY`.

```bash
curl --fail-with-body -X POST \
  "$LITELLM_URL/skill-hub/skills/view-usage/refresh" \
  -H "Authorization: Bearer $LITELLM_API_KEY"
```

LiteLLM checks the saved Git ref. If the files match, you get the current version. If they change, send the `submission_id` to a proxy admin for [approval](./dashboard.md#review-a-submission).

</details>

{/* TODO: Add a Loom walkthrough of the GitHub environment and the first sync. */}

## Before you begin

Use a repository with `main` as the default branch. You need permission to manage GitHub Actions, environments and rulesets. Your runner must reach LiteLLM over HTTPS.

Get a dedicated [member key](../proxy/virtual_keys.md) with write access to Skills Hub. New skills are [public by default](./access.md), even if your repository is private.

## Configure the upload job

Choose how to create the `skills` environment in GitHub. If it already exists, check that only `main` can deploy to it and update the variable and secret. Use your gateway URL without `/v1` or `/skill-hub`.

<Tabs queryString="setup">
<TabItem value="ui" label="GitHub UI" default>

1. Open **Settings** > **Environments** > **New environment**. Name it `skills`.
2. Under **Deployment branches and tags**, choose **Selected branches and tags**. Add a branch rule for `main`.
3. Add `LITELLM_URL` under **Environment variables** and set it to your gateway URL.
4. Add `LITELLM_API_KEY` under **Environment secrets** and paste the member key.

![The skills environment restricts deployments to main and stores the URL and key separately.](../../img/skills_gateway/github-environment.svg)

</TabItem>
<TabItem value="cli" label="GitHub CLI">

Sign in with [GitHub CLI](https://cli.github.com/) using `gh auth login`. Run these commands in Bash from your skills repository. GitHub CLI fills in `{owner}` and `{repo}`.

```bash
environment='repos/{owner}/{repo}/environments/skills'
gh api --method PUT "$environment" --silent \
  -F 'deployment_branch_policy[protected_branches]=false' \
  -F 'deployment_branch_policy[custom_branch_policies]=true' &&
gh api --method POST "$environment/deployment-branch-policies" \
  -f name=main -f type=branch --jq .name
```

Expect `main`. Replace `https://litellm.example.com` with your gateway URL. Enter the member key when prompted.

```bash
gh variable set LITELLM_URL --env skills --body https://litellm.example.com
gh secret set LITELLM_API_KEY --env skills
```

For unattended setup, authenticate GitHub CLI with `GH_TOKEN`. Pipe the member key from your secret manager into `gh secret set LITELLM_API_KEY --env skills`.

</TabItem>
<TabItem value="terraform" label="Terraform">

Use [Terraform](https://developer.hashicorp.com/terraform/install) and sign in with [GitHub CLI](https://cli.github.com/) using `gh auth login`. Start in an empty directory.

<details>
<summary>Copy the Terraform configuration</summary>

Save this as `main.tf`. Replace `https://litellm.example.com` with your gateway URL.

```hcl title="main.tf"
terraform {
  required_providers {
    github = {
      source  = "integrations/github"
      version = "~> 6.13.0"
    }
  }
}

variable "repository" {
  type = string
}

resource "github_repository_environment" "skills" {
  repository  = var.repository
  environment = "skills"

  deployment_branch_policy {
    protected_branches     = false
    custom_branch_policies = true
  }
}

resource "github_repository_environment_deployment_policy" "main" {
  repository     = var.repository
  environment    = github_repository_environment.skills.environment
  branch_pattern = "main"
}

resource "github_actions_environment_variable" "url" {
  repository    = var.repository
  environment   = github_repository_environment.skills.environment
  variable_name = "LITELLM_URL"
  value         = "https://litellm.example.com"
}
```

</details>

Replace `your-org` and `your-repo` with the GitHub owner and repository name. Review the plan for three new resources before you confirm.

```bash
export GITHUB_OWNER=your-org
export TF_VAR_repository=your-repo
terraform init
terraform apply
```

After Terraform reports `3 added`, enter the member key at the GitHub CLI prompt. This keeps the key out of Terraform state.

```bash
gh secret set LITELLM_API_KEY --env skills \
  --repo "$GITHUB_OWNER/$TF_VAR_repository"
```

To manage the secret in Terraform too, use [github_actions_environment_secret](https://registry.terraform.io/providers/integrations/github/latest/docs/resources/actions_environment_secret) with `value_encrypted` and `key_id`.

</TabItem>
</Tabs>

## Prepare the repository

Save the Python code below as `ci/sync_skills.py`.

<details>
<summary>Copy the Python sync script</summary>

<SyncScript />

[View the source on GitHub](https://github.com/BerriAI/litellm-docs/blob/main/static/examples/skills-gateway/sync_skills.py)

</details>

Put each skill in its own folder under `skills/`. Save this example as `skills/weekly-usage/SKILL.md`. Match the name to the folder and keep the four-line header.

```markdown
---
name: weekly-usage
description: Summarize a weekly usage report by team.
---
Rank teams by spend and highlight the largest change from last week.
```

Commit the folder with any scripts and references. From the repository root, run the check with Python {{python_min_version}} or later.

```bash
python3 -I ci/sync_skills.py check
```

Expect `CHECKED 1 skill(s)` for one committed skill. A matching name updates an existing skill.

## Add the workflow

Save the following YAML as `.github/workflows/skills.yml`. GitHub checks pull requests and uploads changes after each merge.

<details>
<summary>Copy the GitHub Actions workflow</summary>

```yaml title=".github/workflows/skills.yml"
name: LiteLLM skills
on:
  pull_request:
    branches: [main]
  push:
    branches: [main]
  workflow_dispatch:
  # To check hourly as well, uncomment the next two lines.
  # schedule:
  #   - cron: '17 * * * *'

permissions:
  contents: read

jobs:
  review:
    name: skills-review
    runs-on: ubuntu-24.04
    steps:
      - uses: actions/checkout@de0fac2e4500dabe0009e67214ff5f5447ce83dd # v6.0.2
        with:
          persist-credentials: false
      - run: python3 -I ci/sync_skills.py check
      - name: Scan all skills for secrets
        run: |
          if [ ! -d skills ]; then exit 0; fi
          docker run --rm --network none -v "$PWD/skills:/skills:ro" \
            ghcr.io/gitleaks/gitleaks@sha256:c00b6bd0aeb3071cbcb79009cb16a60dd9e0a7c60e2be9ab65d25e6bc8abbb7f \
            dir /skills --redact --ignore-gitleaks-allow --exit-code 1
      # Add your security scanner here. Fail the job if a check fails.

  sync:
    needs: review
    if: github.ref == 'refs/heads/main' && github.event_name != 'pull_request'
    environment: skills
    concurrency: litellm-skills
    runs-on: ubuntu-24.04
    steps:
      - uses: actions/checkout@de0fac2e4500dabe0009e67214ff5f5447ce83dd # v6.0.2
        with:
          persist-credentials: false
      - name: Stop if main has moved
        env:
          GH_TOKEN: ${{ github.token }}
        run: |
          tip=$(gh api "repos/$GITHUB_REPOSITORY/commits/main" --jq .sha)
          test "$tip" = "$GITHUB_SHA" || { echo "Run the newest main commit."; exit 1; }
      - name: Sync reviewed skills
        env:
          LITELLM_URL: ${{ vars.LITELLM_URL }}
          LITELLM_API_KEY: ${{ secrets.LITELLM_API_KEY }}
        run: python3 -I ci/sync_skills.py apply
```

</details>

## Require review before each merge

Open a pull request with the workflow, script and skill folder. Under **Checks**, confirm that `skills-review` passes and GitHub skips `sync`.

In **Settings** > **Rules** > **Rulesets**, require pull requests, one approval and `skills-review` on `main`. Dismiss stale approvals when files change. Review the workflow and skill files before merging.

## Verify the sync

Open **Actions** > **LiteLLM skills**. Select the latest run on `main` and open **sync** > **Sync reviewed skills**.

Look for `SUBMITTED weekly-usage`. Send the submission ID to a proxy admin for approval in the [UI](./dashboard.md#review-a-submission) or [API](./api.md#submissions-and-approval). After approval, rerun the job on the same commit. Expect `UNCHANGED weekly-usage`.

<details>
<summary>Read the sync log</summary>

| Log entry | Next step |
| --- | --- |
| `SUBMITTED` | Send the submission ID to a proxy admin for review. |
| `PENDING` | Review the open submission. If it's outdated, reject it and rerun the job. |
| `UNCHANGED` | The published files match the commit. |
| `PUBLISHED` | Check the new version in Skills Hub. |
| `CHECKED 0 skill(s)` | Commit the skill folder under `skills/`. |
| `HTTP 409` | Compare the published version with the commit before retrying. |

Renaming a skill creates a new entry. Deleting a folder keeps the published skill available until an admin [unpublishes it](./access.md#make-a-skill-private).

Each comparison downloads the published ZIP and counts toward [download totals](./api.md#download-counts-and-history).

</details>

<details id="preview-changes-or-retry-on-a-schedule">
<summary>Preview changes, schedule retries or publish directly</summary>

To preview changes, replace `apply` with `plan` in the workflow. Look for `WOULD CREATE` or `WOULD UPDATE`. Restore `apply` to resume uploads.

To retry hourly, uncomment both `schedule` lines. Set `main` as the default branch.

To publish directly, use a proxy admin key and run `python3 -I ci/sync_skills.py apply --admin-publish`. The flag skips the pending submission check. The admin key lets the workflow publish without review.

</details>

## What's next?

- [Choose who can install a skill](./access.md).
- [Check version history](./api.md#versions-and-updates).
