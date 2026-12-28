---
title: Sync skills from GitLab
sidebar_label: Sync from GitLab
description: Use GitLab CI/CD to check skill files before each merge and automatically send new and changed skills to LiteLLM Skills Hub.
---

import SyncScript from './_sync_script.mdx';

# Sync skills from GitLab

<SinceVersion v="1.110.0" />

Use GitLab CI/CD to sync skills to [LiteLLM Skills Hub](../skills_gateway.md) automatically after each merge to `main`. The workflow checks each merge request. After a merge, it repeats the checks and uploads a ZIP for each new or changed skill.

Your repository can stay private. The runner sends the files to LiteLLM over HTTPS. LiteLLM does not poll your repository or need Git credentials. For a one-time import from a public GitHub repository, use [Import URL](./dashboard.md#upload-a-skill).

:::warning Skill visibility

New skills are public in the marketplace by default, even if the repository is private. [Check who can access your skills](./access.md) before the first sync.

:::

## Before you begin

Use a project with a `main` branch. You need permission to protect branches, configure merge checks, and manage CI/CD variables. Use a GitLab runner that supports container images. The Python image includes Git and Python {{python_min_version}} or later. The upload runner must reach your gateway over HTTPS.

Ask your LiteLLM administrator to confirm that the Skills Hub database migrations are complete. Get a dedicated member key with write access to the skills you want to update. A member key sends changes for [administrator approval](./dashboard.md#review-a-submission).

## Prepare the repository

Save the Python sync script as `ci/sync_skills.py`.

<details>
<summary>Copy the Python sync script</summary>

<SyncScript />

[View the source on GitHub](https://github.com/BerriAI/litellm-docs/blob/main/static/examples/skills-gateway/sync_skills.py)

</details>

Put each skill in a separate directory under `skills/`. Include its scripts and reference files.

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

1. Open **Settings > Repository > Branch rules**. [Protect `main`](https://docs.gitlab.com/user/project/repository/branches/protected/). Set **Allowed to push and merge** to **No one** and **Allowed to merge** to **Maintainers**.
2. Open **Settings > CI/CD > Variables**. [Add two protected variables](https://docs.gitlab.com/ci/variables/). Set the environment scope of each variable to `skills`. Only `skills-sync` uses this environment.
3. Set `LITELLM_URL` to the gateway base URL, such as `https://litellm.example.com`. Omit `/v1` and `/skill-hub`.
4. Set `LITELLM_API_KEY` to the member key. Mask the key. Disable pipeline variable overrides and keep protected variables out of merge request pipelines.

## Add the pipeline

Save this pipeline as `.gitlab-ci.yml`. If you have an existing pipeline, keep its jobs and stages. Include the `review` stage before `sync` and make sure your workflow rules allow merge request and `main` pipelines.

The `skills-scan` job runs [Gitleaks](https://github.com/gitleaks/gitleaks) to detect secrets. Add your own scanner as a job in `review` with `allow_failure: false`. Scan every file under `skills/` and fail the job if any check fails or cannot finish.

```yaml title=".gitlab-ci.yml"
# Complete pipeline for a dedicated skills repository.
workflow:
  rules:
    - if: '$CI_PIPELINE_SOURCE == "merge_request_event"'
    - if: '$CI_COMMIT_BRANCH == "main" && $CI_PIPELINE_SOURCE =~ /^(push|schedule|web)$/'

stages: [review, sync]

skills-check:
  stage: review
  rules:
    - when: on_success
  image: python:{{python_version}}-bookworm
  script:
    - python3 -I ci/sync_skills.py check

skills-scan:
  stage: review
  rules:
    - when: on_success
  image:
    name: ghcr.io/gitleaks/gitleaks@sha256:c00b6bd0aeb3071cbcb79009cb16a60dd9e0a7c60e2be9ab65d25e6bc8abbb7f
    entrypoint: [""]
  script:
    - if [ ! -d "$CI_PROJECT_DIR/skills" ]; then exit 0; fi
    - cd /tmp
    - gitleaks dir "$CI_PROJECT_DIR/skills" --redact --ignore-gitleaks-allow --exit-code 1
    # Add your scanner as another job in the review stage.

skills-sync:
  stage: sync
  image: python:{{python_version}}-bookworm
  environment: skills
  resource_group: litellm-skills
  rules:
    - if: '$CI_COMMIT_BRANCH == "main" && $CI_COMMIT_REF_PROTECTED == "true" && $CI_PIPELINE_SOURCE =~ /^(push|schedule|web)$/'
  script:
    - |
      tip=$(git ls-remote --exit-code origin refs/heads/main | cut -f1)
      test "$tip" = "$CI_COMMIT_SHA" || { echo "Run the newest main commit."; exit 1; }
    - python3 -I ci/sync_skills.py apply
```

To publish immediately after the checks pass, use a proxy administrator key and change the upload command to `python3 -I ci/sync_skills.py apply --admin-publish`. The flag skips the shared submission queue. Only a proxy administrator key can publish directly.

The repository checks cover this workflow. To require Git review for every skill, restrict direct publication, review changes to the workflow itself, and approve only submissions from the workflow account.

## Require review before each merge

1. Open **Settings > Merge requests**. Select **Pipelines must succeed**. Require an approval if your plan supports approval rules.
2. Open a merge request with the pipeline, sync script, and skill files. Confirm that `skills-check` and `skills-scan` pass. The merge request pipeline omits `skills-sync`.
3. Review the pipeline and the skill files. Merge the request after the checks pass.

## Verify the sync

Open **Build > Pipelines**. Select the pipeline for the latest commit on `main` and open `skills-sync`. If the job is missing, check that `main` is protected. For the first upload with a member key, look for `SUBMITTED pdf-summarizer for LiteLLM approval` followed by the submission ID.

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

A scheduled run can retry a sync after an outage. In **Build > Pipeline schedules**, [create a schedule](https://docs.gitlab.com/ci/pipelines/schedules/) for `main`. Use `17 * * * *` to check every hour.

## What's next?

- [Review a submission in Skills Hub](./dashboard.md#review-a-submission).
- [Check version history and downloads](./dashboard.md#publish-a-new-version).
