---
title: Sync skills from GitHub
sidebar_label: Sync from GitHub
description: Use GitHub Actions to check skill files before each merge and automatically send new and changed skills to LiteLLM Skills Hub.
---

# Sync skills from GitHub

<SinceVersion v="1.110.0" />

Use GitHub Actions to sync skills to [LiteLLM Skills Hub](../skills_gateway.md) automatically after each merge to `main`. The workflow checks each pull request. After a merge, it repeats the checks and uploads a ZIP for each new or changed skill.

Your repository can stay private. The runner sends the files to LiteLLM over HTTPS. LiteLLM does not poll your repository or need Git credentials. For a one-time import from a public GitHub repository, use [Import URL](./dashboard.md#upload-a-skill).

:::warning Skill visibility

New skills are public in the marketplace by default, even if the repository is private. [Check who can access your skills](./access.md) before the first sync.

:::

## Before you begin

Use a repository with `main` as its default branch. You need access to GitHub Actions, rulesets, and deployment environments. Rulesets on a private repository need a paid plan, such as GitHub Pro or GitHub Team. The example uses GitHub-hosted Ubuntu runners with Git, Python {{python_min_version}} or later, Docker, and the GitHub CLI. The upload runner must reach your gateway over HTTPS.

Ask your LiteLLM administrator to confirm that the Skills Hub database migrations are complete. Get a dedicated member key with write access to the skills you want to update. A member key sends changes for [administrator approval](./dashboard.md#review-a-submission).

## Prepare the repository

Save the [sync script](pathname:///examples/skills-gateway/sync_skills.py) as `ci/sync_skills.py`. Put each skill in a separate directory under `skills/`. Include its scripts and reference files.

For example, save this file as `skills/pdf-summarizer/SKILL.md`. Keep the four-line header, match `name` to the directory name, and use a one-line description.

```markdown
---
name: pdf-summarizer
description: Summarize PDFs with page citations.
---
Read the PDF and cite page numbers in the summary.
```

Check Skills Hub for an existing skill with the same name. The workflow updates that skill if the files differ. Choose a different name to create a separate skill.

## Configure the upload job

1. Open **Settings > Environments** and create a [deployment environment](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments) named `skills`.
2. Under **Deployment branches and tags**, select **Selected branches and tags**. Add a branch rule for `main`.
3. Under **Environment variables**, add `LITELLM_URL`. Use the gateway base URL, such as `https://litellm.example.com`. Omit `/v1` and `/skill-hub`.
4. Under **Environment secrets**, add the member key as `LITELLM_API_KEY`. Only the `sync` job uses this environment.

## Add the workflow

Save the workflow as `.github/workflows/skills.yml`. The `review` job checks the packages and runs [Gitleaks](https://github.com/gitleaks/gitleaks) to detect secrets. Add your own security checks to the same job. Scan every file under `skills/` and fail the job if any check fails or cannot finish.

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

To publish immediately after the checks pass, use a proxy administrator key and change the upload command to `python3 -I ci/sync_skills.py apply --admin-publish`. The flag skips the shared submission queue. Only a proxy administrator key can publish directly.

The repository checks cover this workflow. To require Git review for every skill, restrict direct publication, review changes to the workflow itself, and approve only submissions from the workflow account.

## Require review before each merge

1. Open a pull request with the workflow, sync script, and skill files. Under **Checks**, confirm that `skills-review` passes and GitHub skips `sync`.
2. Open **Settings > Rules > Rulesets**. Create an active branch ruleset for `main`. Require a pull request and one approval. Dismiss stale approvals when files change.
3. Require the `skills-review` status check. If the check is missing from the list, wait for the first run to finish and refresh the list.
4. Review the workflow and the skill files. Merge the pull request after the checks pass.

## Verify the sync

Open **Actions > LiteLLM skills**. Select the run for the latest commit on `main`, then open **sync > Sync reviewed skills**. For the first upload with a member key, look for `SUBMITTED pdf-summarizer for LiteLLM approval` followed by the submission ID.

Ask a proxy administrator to [approve the submission](./dashboard.md#review-a-submission). In **Skills Hub**, open `pdf-summarizer` and check that **Version** shows `1.0.0`. Run the job again on the same commit. Expect `UNCHANGED pdf-summarizer`.

Use the job log to check subsequent runs.

| Log entry | What to do |
| --- | --- |
| `PENDING` | Review the existing proposal first. If the proposal is out of date, ask an administrator to reject it and run the job again. |
| `PUBLISHED` | The administrator key published the skill. Check the reported version in Skills Hub. |
| `UNCHANGED` | The published files match the commit. No upload is necessary. |
| `CHECKED 0 skill(s)` | The commit contains no skills. The script exits without contacting LiteLLM. |
| `HTTP 409` | Compare the current version in Skills Hub with the Git change before you retry. |

The script compares committed files with the [published ZIP](./api.md#browse-and-download). Each comparison counts as a download. Deleting a folder leaves the published skill in place. Renaming a folder and its skill creates a separate entry. To remove the original from public discovery, [unpublish it](./access.md#make-a-skill-private).

## Preview changes or retry on a schedule

To preview changes, replace `apply` with `plan` in the upload command. Keep `--admin-publish` if you use a proxy administrator key. Look for `WOULD CREATE pdf-summarizer` or `WOULD UPDATE pdf-summarizer`. Restore `apply` to resume uploads after each merge.

A scheduled run can retry a sync after an outage. Uncomment both `schedule` lines to [run an hourly check](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) on the default branch. Keep `main` as the default branch.

## What's next?

- [Review a submission in Skills Hub](./dashboard.md#review-a-submission).
- [Check version history and downloads](./dashboard.md#publish-a-new-version).
