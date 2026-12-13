---
title: Skills Gateway
description: Share agent skills with your team. Upload ZIPs, review submissions, run optional security scans, keep version history, and track downloads.
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Skills Gateway

Share skills with your team through **LiteLLM Skills Hub**. Upload `SKILL.md` with its scripts and reference files, then install the package in Codex, Claude Code, or another agent that supports the [Agent Skills format](https://agentskills.io/specification).

| Feature | Use it to |
|---------|-----------------|
| [ZIP uploads](#upload-a-skill) | Share `SKILL.md` and its supporting files in one package |
| [GitHub and GitLab](#sync-skills-from-github-or-gitlab) | Check skills in your repository and submit changes on merge or on a schedule |
| [Admin review](#review-a-submission) | Review member submissions and optional security scan findings before publishing |
| [Version history](#publish-a-new-version) | Publish updates and download retained ZIPs from earlier versions |
| [Download tracking](#see-who-downloads-a-skill) | Check totals and, as an admin, see who downloaded a skill and when |

For scripts and integrations, use the [portable Agent Skills API](#portable-agent-skills-api). You can use the same registry and access grants with the [Claude Code marketplace](#how-it-works).

## Use Skills Hub in the dashboard

Your gateway administrator must apply the Skills Hub database migrations before you start. Open **Skills Hub** in the dashboard. You need write access to submit skills or updates.

### Upload a skill

1. ZIP `SKILL.md` with the files your skill needs. Put `SKILL.md` at the archive root or inside one top-level folder. Limit the ZIP to 10 MiB.
2. Select **Register your skill** (**Add Skill** in earlier releases), choose **Upload ZIP**, then select your file.
3. Select **Submit for approval**. Proxy admins select **Register skill** to publish without review.

![The skill registration form with Upload ZIP selected and a file picker for the archive.](../img/skills_gateway/upload-skill.png)

Set the name and description in `SKILL.md` frontmatter; see [package requirements](#upload-or-import). To import a public GitHub or skills.sh skill, choose **Import URL**.

Check **My submissions** for the admin's decision. Teammates can access your changes after approval. New skills are public after publication; use [private skill access](#private-skills) to restrict them to selected keys or teams.

To install a published skill, open it and choose **Install / Share**. Copy the command for your agent, or download the ZIP from the skill's details.

### Review a submission

1. Open **Submissions** as a proxy admin and select **Review** on a pending submission.
2. Compare **Currently published** with **Proposed**. Select **Download submitted ZIP** to inspect an uploaded package.
3. If your administrator has [configured a scanner](#optional-security-scans), select **Scan for threats**. Check the findings, risk score, and notices about incomplete analysis.
4. Select **Approve and publish**, or **Reject** with an optional reason.

![The review dialog compares the published skill with the proposal and offers Reject and Approve and publish.](../img/skills_gateway/review-submission.png)

![A completed security scan of a test skill shows two findings and a risk score of 42 out of 100.](../img/skills_gateway/security-scan.png)

*Example scan of a test skill.*

Scanning is optional. An admin decides whether to approve or reject the submission. Until you approve an update, teammates keep using the published version.

### Publish a new version

1. Open a published skill and select **Edit Skill**.
2. Choose **Upload ZIP** to replace its files. Keep the same skill name in `SKILL.md`.
3. Leave **Version override** blank to increment the patch version, such as `1.0.0` to `1.0.1`. Enter a higher semantic version, such as `1.1.0`, to override it.
4. Submit the update for approval as a member, or select **Save changes** as an admin.

In **Version history**, select **Download retained ZIP** beside an earlier version to download it. You need current access to the skill and a retained archive. Source-reference entries contain metadata without external files.

New skills start at `1.0.0`. For an existing skill without history, publish an update to start recording versions. See [versions and updates](#versions-and-updates) for API examples.

### See who downloads a skill

Check **Downloads** in the catalog for totals. As a proxy admin, open a skill's **Downloads** tab to see authenticated downloads with the time, user or key owner, team, and version when available.

![The Downloads tab shows totals and a history entry with the download time, user or key owner, team, and version.](../img/skills_gateway/download-history.png)

*Example download history for a test skill.*

Totals include repeat and anonymous downloads through the gateway. Anonymous downloads have no individual history. Shared keys identify their owner; you cannot distinguish people using the same key. Downloads do not confirm installs or skill executions. See [download counts and history](#download-counts-and-history) for the admin API.

<details>
<summary>Watch the Skills Gateway walkthrough</summary>

<iframe title="Skills Gateway walkthrough" width="840" height="500" style={{maxWidth: "100%"}} src="https://www.loom.com/embed/cb74eb79df3e4c2b83a6efae54a589f9" frameBorder="0" allowFullScreen></iframe>

</details>

## Sync skills from GitHub or GitLab

Use GitHub Actions or GitLab CI/CD to check skills in your repository before you publish them to Skills Hub. Your workflow sends LiteLLM a ZIP file for each new or changed skill. The repository can stay private. LiteLLM does not need Git credentials.

In these examples, the workflow checks proposed changes and repeats the checks on `main` after each merge. Only the upload job on `main` can submit skills. You can also schedule the workflow to retry changes after an outage.

For a one-time copy of a public GitHub skill, use [Import URL](#upload-a-skill).

:::warning Skill visibility

New skills are public in the marketplace by default, even if the repository is private. Check [who can access public skills](#private-skills) before you publish.

:::

### Before you begin

You need permission to manage branch rules and secrets in the repository. Ask your LiteLLM administrator to confirm that the [Skills Hub database migrations](#portable-agent-skills-api) are complete.

The runner is the computer that runs a job. The upload runner needs Git, Python {{python_min_version}} or later, and HTTPS access to your gateway. The GitHub upload job also uses the GitHub CLI.

### Configure the repository

Store each skill in its own folder under `skills/`. Include its scripts and reference files. For example, save the [PDF skill](#upload-or-import) as `skills/pdf-summarizer/SKILL.md`.

Save the [sync script](pathname:///examples/skills-gateway/sync_skills.py) as `ci/sync_skills.py`. The script expects the four-line header in the PDF example. The `name` must match the folder name, and the description must fit on one line.

Check existing skill names before the first sync. If `pdf-summarizer` already exists, the script can update it.

Give only the upload job access to these settings.

| Setting | Value |
| --- | --- |
| `LITELLM_URL` | The gateway base URL, such as `https://litellm.example.com`. Omit `/v1` and `/skill-hub`. |
| `LITELLM_API_KEY` | A dedicated key for a user with write access. The key needs access to each skill it updates. |

Use a **member key** to require [administrator approval](#review-a-submission). A **proxy administrator key** publishes immediately after the checks pass.

### Require security checks before upload

The examples use [Gitleaks](https://github.com/gitleaks/gitleaks) to check for secrets. Configure your security tools to scan every file in `skills/`. Fail the job if a check finds a violation or cannot finish.

<Tabs groupId="skills-ci">
<TabItem value="github" label="GitHub Actions" default>

Save the workflow as `.github/workflows/skills.yml`. Add your scanner to the `review` job. The `sync` job waits for `review` to pass.

<details>
<summary>GitHub Actions workflow</summary>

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

Configure these settings in your GitHub repository.

| GitHub setting | Configuration |
| --- | --- |
| **Settings > Rules > Rulesets** | Protect `main`. Require a pull request, one approval, and the `skills-review` status check. Dismiss stale approvals when files change. |
| **Settings > Environments** | Create a [deployment environment](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments) named `skills`. Allow deployments only from the `main` branch. |
| **Environment variables and secrets** | Add `LITELLM_URL` as a variable and `LITELLM_API_KEY` as a secret in `skills`. |
| Optional hourly sync | Uncomment the two `schedule` lines. GitHub runs [scheduled workflows](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) on the default branch. Use `main`. |

On a pull request, open **Checks**. Expect `skills-review` to run and `sync` to skip the upload. If `skills-review` is missing from the list of checks, run the workflow once. Then add the check to the ruleset.

</TabItem>
<TabItem value="gitlab" label="GitLab CI/CD">

Add the jobs to `.gitlab-ci.yml`. If you already have a pipeline, keep its existing jobs and stages. Place your scanner in the `review` stage with `allow_failure: false`. The `sync` stage waits for all required review jobs to pass.

<details>
<summary>GitLab CI/CD pipeline</summary>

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

</details>

Configure these settings in your GitLab project.

| GitLab setting | Configuration |
| --- | --- |
| **Settings > Repository > Branch rules** | [Protect `main`](https://docs.gitlab.com/user/project/repository/branches/protected/). Set **Allowed to push and merge** to **No one** and **Allowed to merge** to **Maintainers**. |
| **Settings > Merge requests** | Select **Pipelines must succeed**. Require an approval if your plan supports approval rules. |
| **Settings > CI/CD > Variables** | [Protect both variables](https://docs.gitlab.com/ci/variables/) and set their environment scope to `skills`. Mask the key. Disable pipeline variable overrides. Keep protected variables out of merge request pipelines. |
| Optional hourly sync | In **Build > Pipeline schedules**, [create a schedule](https://docs.gitlab.com/ci/pipelines/schedules/) for `main` with the interval `17 * * * *`. |

Open the merge request pipeline. Expect `skills-check` and `skills-scan` to run. The pipeline omits `skills-sync` until the change reaches protected `main`.

</TabItem>
</Tabs>

These checks cover uploads from this repository. To require Git review for every skill, restrict direct publication and review changes to the workflow itself. Approve only submissions from the workflow account.

### Verify the sync

The script compares committed files with the [ZIP in Skills Hub](#browse-and-download). Each comparison counts as a download. To preview changes without an upload, replace the `apply` command in the upload job with this command.

```bash
python3 -I ci/sync_skills.py plan
```

For a new PDF skill, the log includes `WOULD CREATE pdf-summarizer`. For a changed skill, it includes `WOULD UPDATE pdf-summarizer`. Restore `apply` to submit the changes.

After a merge, open the upload job for the latest commit on `main`. Use the log to check the result for each skill.

| Job log | Result and next action |
| --- | --- |
| `SUBMITTED` | A member submitted a new skill or update. Ask a proxy administrator to review it under **Skills Hub > Submissions**. The current version stays available until approval. |
| `PENDING` | The account already has a submission for this name. If it is out of date, ask a proxy administrator to reject it. Then run the job again. |
| `PUBLISHED` | An administrator key published the skill. Check the version in Skills Hub. |
| `UNCHANGED` | The published files match the repository. The script skips the upload. |

The script uses [POST for new skills](#upload-or-import) and [PUT for updates](#versions-and-updates). If LiteLLM returns `409`, compare the published version with the Git change before you retry.

A rename creates a separate entry. If you rename or delete a folder, the original skill stays in Skills Hub. To remove it from public discovery, [unpublish the skill](#private-skills).

## Portable Agent Skills API

:::note Legacy management API

Use `/skill-hub` for new portable skill integrations. The deprecated `/claude-code/plugins` management endpoints remain available for compatibility; Claude Code marketplace discovery and installation remain supported.

:::

Apply the Skills Hub database migrations before using these APIs. With a key attached to a writable user, you can submit skills and updates for [admin review](#submissions-and-approval). Proxy admins publish without review; read-only users cannot submit.

Upload a ZIP containing `SKILL.md` at its root or inside one top-level folder. Supporting files such as `scripts/`, `references/`, `assets/`, and `agents/openai.yaml` retain their bytes and executable script permissions in portable downloads.

Declare a name and description in `SKILL.md`'s YAML frontmatter. Use 1–64 ASCII lowercase letters, digits, and single hyphens between name segments (`^[a-z0-9]+(?:-[a-z0-9]+)*$`). Descriptions must contain 1–1024 characters.

### Upload or import

A portable package can contain:

```text
pdf-summarizer/
  SKILL.md
  scripts/extract.sh
  agents/openai.yaml
```

For example, `SKILL.md` can contain:

```markdown
---
name: pdf-summarizer
description: Summarize PDFs with page citations.
---
Read the PDF and cite page numbers in the summary.
```

```bash
zip -r pdf-summarizer.zip pdf-summarizer
curl --fail-with-body https://your-proxy/skill-hub/skills/upload \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -F "file=@pdf-summarizer.zip" \
  -F "version=1.0.0"
```

Import a public skill from skills.sh:

```bash
curl --fail-with-body https://your-proxy/skill-hub/skills/import \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"url":"https://skills.sh/vercel-labs/agent-skills/vercel-react-best-practices"}'
```

Import from public HTTPS `skills.sh/<owner>/<repository>/<skill>` or `github.com/<owner>/<repository>` URLs. For a repository with multiple skills, select one with `skill` or the repository-relative `path`. Use `ref` for a commit, tag, or branch; it defaults to `HEAD`. A GitHub tree URL can supply the ref and directory. LiteLLM snapshots the selected directory and rejects symlinks within it. This endpoint rejects private repositories, SSH URLs, other hosts, and arbitrary archive URLs.

Keep upload and repository ZIPs within 10 MiB, 1,000 entries, and 50 MiB of unpacked data, including files outside the selected skill. Each selected file can use 10 MiB; `SKILL.md` can use 1 MiB. Leave room for generated compatibility metadata: the selected skill can contain at most 999 files, and the stored package must fit the unpacked-size limit. Oversized stored packages return `422`. Upload and import return `409` for an existing name; use an update route to replace it.

Uploads, imports, and ZIP replacements share a limit of **10 attempts per minute per user**, across that user's keys. Admin keys without a user use a per-key allowance; no-auth development mode shares one allowance. Exhausted requests return `429` with `Retry-After: 60`.

Use the default v3 rate limiter and shared Redis coordination to enforce the limit across workers or replicas. These routes return `503` if the default limiter is unavailable or you enable the legacy limiter.

Member requests return `status: "pending_review"`, `action: "submitted"`, `submission_id`, and `proposal`. Admin requests return the published skill. Members' submissions leave the catalog unchanged until an admin approves them. New publications are public; admins can use `POST /skill-hub/skills/{name}/unpublish` to make them private while retaining grants. Public CLI discovery requires the opt-in setting below.

### Browse and download

Use a LiteLLM key to list public skills and private skills granted to that key or its team:

```bash
curl --fail-with-body 'https://your-proxy/skill-hub/skills?query=pdf&offset=0&limit=20' \
  -H "Authorization: Bearer $LITELLM_API_KEY"

curl --fail-with-body https://your-proxy/skill-hub/skills/pdf-summarizer/content \
  -H "Authorization: Bearer $LITELLM_API_KEY"

curl --fail-with-body https://your-proxy/skill-hub/skills/pdf-summarizer/archive \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -o pdf-summarizer.zip
```

The list response contains `skills`, `count`, and `next_offset`. Each managed package provides `download_url` and `content_url`. Entries that point to external sources can appear in the shared catalog without those URLs. The content route returns the original `SKILL.md`; the archive route includes its supporting files with `SKILL.md` at the ZIP root. These routes also serve existing managed Claude uploads that contain a valid Agent Skill. External Git or URL registrations keep their original sources.

| Endpoint | Auth | Purpose |
|----------|------|---------|
| `POST /skill-hub/skills/upload` | Writable user | Submit a portable ZIP; admins publish without review |
| `POST /skill-hub/skills/import` | Writable user | Submit a public GitHub or skills.sh snapshot; admins publish without review |
| `GET /skill-hub/skills` | LiteLLM key | Search visible skills with `query`, `offset`, and `limit` (1–100) |
| `GET /skill-hub/skills/{name}` | LiteLLM key | Read visible skill metadata and download URLs |
| `GET /skill-hub/skills/{name}/content` | LiteLLM key, or eligible public access | Read the original `SKILL.md` |
| `GET /skill-hub/skills/{name}/archive` | LiteLLM key, or eligible public access | Download the portable ZIP |
| `PUT /skill-hub/skills/{name}` | Writable user with access | Replace metadata; members submit for review |
| `PUT /skill-hub/skills/{name}/upload` | Writable user with access | Replace the ZIP; members submit for review |
| `POST /skill-hub/skills/{name}/publish` | Proxy admin | Make the registry entry public |
| `POST /skill-hub/skills/{name}/unpublish` | Proxy admin | Hide it from public discovery while retaining grants |
| `DELETE /skill-hub/skills/{name}` | Proxy admin | Delete the skill and managed archive |

Metadata `PUT` accepts `description`, `version`, `domain`, `namespace`, `keywords`, and `expected_updated_at`. Omitted descriptive fields clear; omitted or null `version` requests a patch bump. The archive, source, and Claude adapter settings stay unchanged.

Anonymous content and archive requests require a public skill, `litellm_settings.public_skills_index: true`, and marketplace authentication disabled. Authenticated downloads remain available when the public index is off. Private skills use the existing [key and team grants](#private-skills).

### Versions and updates

New skills default to `1.0.0`. Publishing an update records history and increments the patch version unless you supply a higher SemVer. Supply an explicit version for legacy skills with a missing or invalid version. Publishing or unpublishing changes visibility without creating a version.

To replace files, keep the same name in `SKILL.md`. Read the current timestamp with `jq` and pass it as `expected_updated_at` to protect against stale edits:

```bash
UPDATED_AT=$(curl --fail-with-body https://your-proxy/skill-hub/skills/pdf-summarizer \
  -H "Authorization: Bearer $LITELLM_API_KEY" | jq -r '.updated_at')

curl --fail-with-body -X PUT https://your-proxy/skill-hub/skills/pdf-summarizer/upload \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -F "file=@pdf-summarizer.zip" \
  -F "version=1.1.0" \
  -F "expected_updated_at=$UPDATED_AT"

curl --fail-with-body 'https://your-proxy/skill-hub/skills/pdf-summarizer/versions?limit=20&offset=0' \
  -H "Authorization: Bearer $LITELLM_API_KEY"
```

History returns `versions` and `next_offset`. Each entry contains `id`, `version`, `published_at`, `published_by`, `content_kind`, and `download_url`. Use the entry's **`id`** as `version_id` in `GET /skill-hub/skills/{name}/versions/{version_id}` and `GET /skill-hub/skills/{name}/versions/{version_id}/archive`. A SemVer string cannot identify an entry. A `stored_archive` entry includes a portable ZIP; a `source_reference` retains metadata without external files. Use a key with current access to the skill. Deleting the skill deletes its history.

### Submissions and approval

Open **Skills → Submissions** to see your proposals. Proxy admins and admin viewers can inspect proposals from all users; approval and rejection require a proxy admin. To revise an immutable proposal, submit a new one. The published skill stays unchanged until approval.

Set `SUBMISSION_ID` to the `submission_id` returned by a member upload, import, or update. With a proxy admin key in `LITELLM_MASTER_KEY`, inspect and approve it:

```bash
curl --fail-with-body 'https://your-proxy/skill-hub/submissions?status=pending_review&limit=20&offset=0' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"

curl --fail-with-body "https://your-proxy/skill-hub/submissions/$SUBMISSION_ID" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"

curl --fail-with-body -X PUT "https://your-proxy/skill-hub/submissions/$SUBMISSION_ID/approve" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

The list returns `submissions`, the page's `count`, and `has_more`; use `offset` for pagination. Compare `submission` and `current_skill` in the detail response. Submitters and admins can download proposals with `has_archive: true` at `GET /skill-hub/submissions/{submission_id}/archive`. To reject, send `PUT /skill-hub/submissions/{submission_id}/reject` with an optional JSON body such as `{"reason":"Remove the embedded credentials"}`. Review responses contain `action`, `submission`, and `skill` (`null` on rejection).

A stale update or conflicting approval returns `409`; reload the published skill and submit a revised proposal. Each member can have at most 20 pending proposals and 50 MiB of pending metadata and archives; exceeding either cap returns `429`. Existing `/claude-code/plugins` write routes remain admin-only.

### Optional security scans

Deploy the [SkillSpector adapter](https://github.com/BerriAI/litellm/tree/main/litellm/proxy/discovery_endpoints/skill_scanner_adapter) on a separate service and configure its shared secret in the gateway environment:

```yaml title="config.yaml"
general_settings:
  skill_scanner:
    endpoint: https://scanner.example.com/scan
    api_key_env: SKILL_SCANNER_API_KEY
    use_llm: false
    timeout_seconds: 180
```

Use an HTTPS endpoint reachable from the gateway, or HTTP loopback for local development. For semantic analysis, set `use_llm: true` and configure provider credentials on the scanner host.

Before reviewing a pending proposal, a proxy admin can select **Scan for threats** in its review dialog, or call:

```bash
curl --fail-with-body -X POST "https://your-proxy/skill-hub/submissions/$SUBMISSION_ID/scan" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"

curl --fail-with-body "https://your-proxy/skill-hub/submissions/$SUBMISSION_ID/scan" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

Both responses contain `configured` and `scan`. Repeat GET until `scan.status` is `completed` or `failed`. For completed scans, review the findings, risk score, scan mode, limitations, and `report.complete`. For failures, read `scan.error`. Reports require admin access. Retry failed or interrupted scans with POST; each attempt replaces the previous result. Missing scanner configuration returns `503` on POST; GET retains saved reports.

Admins decide whether to approve or reject, with or without a scan. The scanner examines stored ZIP bytes; remote-source reports describe the source at scan time. Review the findings before trusting a skill.

### Download counts and history

Catalog readers can see download totals. `GET /skill-hub/skills` includes `download_count` for the skills visible to the caller. To fetch totals and authenticated history, use a proxy admin key:

```bash
curl --fail-with-body 'https://your-proxy/skill-hub/skills/pdf-summarizer/downloads?limit=25' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

The response contains `total_downloads`, `anonymous_downloads`, `downloads`, and `next_cursor`. Pass a non-null `next_cursor` as `cursor` to fetch the next page. Events include `downloaded_at`, `version`, `digest`, and available user, key-alias, and team identifiers. This endpoint is admin-only.

Counts start when you deploy tracking and include repeat portable, Claude-compatible, and retained-version ZIP requests through the gateway. Anonymous requests add to totals without individual events. With a shared key, you can identify the key's owner but cannot distinguish its users. LiteLLM does not track external downloads, completed installations, or execution.

## Claude Code marketplace {#how-it-works}

```mermaid
graph TD
    Admin["Proxy admin<br/>registers a skill<br/>(git repo, subdir, or zip archive)"] -->|POST /claude-code/plugins| Proxy["LiteLLM Proxy<br/>(Skills Registry)"]
    Admin -->|enable via UI or API| Proxy

    Proxy -->|GET /public/skill_hub| SkillHub["Skill Hub<br/>(AI Hub, Skill Hub tab)"]
    Proxy -->|GET /claude-code/marketplace.json| Marketplace["Claude Code<br/>marketplace 'litellm'"]

    SkillHub --> Human["Developer<br/>browses skills in the UI"]
    Marketplace --> Agent["Claude Code<br/>/plugin install &lt;name&gt;@litellm"]

    style Proxy fill:#1a73e8,color:#fff
    style SkillHub fill:#e8f0fe,color:#1a73e8
    style Marketplace fill:#e8f0fe,color:#1a73e8
```

Enabled skills are public; disabled skills are private and only reach keys or teams that were granted them (see [Private skills](#private-skills)). New skills are enabled when published. The `/claude-code/plugins` write routes below require a proxy admin; members use the portable API's submission flow above.

### Marketplace setup {#quick-start}

#### 1. Register a skill

Use the [dashboard guide](#upload-a-skill) or the portable API above to upload a ZIP or import from GitHub or skills.sh. For an existing integration that registers external sources for Claude Code to fetch, use the legacy API with an admin key:

```bash
curl -X POST https://your-proxy/claude-code/plugins \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "grill-me",
    "source": {
      "source": "git-subdir",
      "url": "https://github.com/mattpocock/skills",
      "path": "skills/productivity/grill-me"
    },
    "description": "Interview skill for relentless questioning",
    "domain": "Productivity",
    "namespace": "interviews"
  }'
```

`POST` only creates. Registering a name that already exists returns `409`; change an existing skill with `PUT /claude-code/plugins/{name}` instead.

#### 2. Publish or unpublish

A newly registered skill is already enabled and public. To change which skills are public, use the Admin UI: **AI Hub → Skill Hub → Select Skills to Make Public**.

Or the API, with `/disable` to unpublish and `/enable` to publish again:

```bash
curl -X POST https://your-proxy/claude-code/plugins/grill-me/disable \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

#### 3. Browse the hub

Public skills appear in the Admin UI under **AI Hub → Skill Hub**, on the public page at `/ui/model_hub` under the **Skill Hub** tab (no login required), and through the API at `GET /public/skill_hub`.

#### 4. Install in Claude Code

Add the proxy marketplace once. The marketplace is always named `litellm`:

```
/plugin marketplace add https://your-proxy/claude-code/marketplace.json
```

Then install any skill by `<name>@litellm`:

```
/plugin install grill-me@litellm
```

The same commands work from a shell as `claude plugin marketplace add <url>` and `claude plugin install grill-me@litellm`.

To roll the marketplace out through settings instead, add it to `extraKnownMarketplaces`. The `source` value is an object; a flat `"source": "url"` entry is rejected by Claude Code as an invalid marketplace entry and ignored:

```json title="~/.claude/settings.json"
{
  "extraKnownMarketplaces": {
    "litellm": {
      "source": {
        "source": "url",
        "url": "https://your-proxy/claude-code/marketplace.json"
      }
    }
  }
}
```

## Private skills

A disabled skill stays out of the Skill Hub and the anonymous `marketplace.json`, but you can grant it to specific keys or teams through `object_permission.skills`. In the Admin UI use **Allowed Skills** when creating or editing a key or team. Through the API:

```bash
curl -X POST https://your-proxy/key/generate \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"object_permission": {"skills": ["internal-runbook"]}}'
```

When both the key and its team list skills, the key gets the intersection of the two lists; otherwise it gets whichever list is set. Developers add the key to the marketplace URL so their granted skills show up next to the public ones:

```
/plugin marketplace add "https://your-proxy/claude-code/marketplace.json?key=sk-..."
```

`GET /claude-code/plugins` and `GET /claude-code/plugins/{name}` apply the same rule: a non-admin key sees enabled skills plus the ones granted to it, and gets a `403` for a disabled skill it was not granted. Proxy admins see everything.

## Skill fields

| Field | Description |
|-------|-------------|
| `name` | Unique kebab-case identifier (`^[a-z0-9-]+$`), used in `/plugin install <name>@litellm`. Set on create and fixed afterwards |
| `source` | Where Claude Code fetches the skill from; see [Source formats](#source-formats) |
| `description` | Short description shown in the hub |
| `domain` | Top-level grouping in the Skill Hub (e.g. `Engineering`, `Productivity`) |
| `namespace` | Sub-grouping within a domain (e.g. `quality`, `meetings`) |
| `category` | Category shown in the marketplace |
| `keywords` | Tags for search and filtering |
| `version` | Semver string; defaults to `1.0.0` on create |
| `installation_preference` | <SinceVersion v="1.107.0" /> Optional `available`, `auto_install`, or `required`, served as `installationPreference` for [Claude Desktop auto-install](./tutorials/claude_code_plugin_marketplace.md#auto-install-plugins-in-claude-desktop). Needs an `archive` source, and `auto_install` and `required` also need its `sha256`. Claude Desktop treats a per-plugin `required` like `auto_install`, so users can still remove it |
| `author` | `{"name": "...", "email": "..."}` |
| `homepage` | Homepage URL |

## Source formats

| `source.source` | Required fields | Example |
|-----------------|-----------------|---------|
| `github` | `repo` | `{"source": "github", "repo": "org/repo"}` |
| `url` | `url` | `{"source": "url", "url": "https://gitlab.com/org/repo.git"}` |
| `git-subdir` | `url`, `path` | `{"source": "git-subdir", "url": "https://github.com/org/repo.git", "path": "skills/my-skill"}` |
| `archive` | `url` (HTTPS), optional `sha256` | `{"source": "archive", "url": "https://bucket.s3.amazonaws.com/my-skill.zip", "sha256": "<64 hex chars>"}` |

`git-subdir` paths must be relative slash-separated segments of letters, digits, dots, hyphens, and underscores. `archive` URLs must use HTTPS, and `sha256`, when present, must be a 64-character hex digest. Claude Code downloads from these sources on the developer's machine, so private repositories and archives need credentials there.

## Legacy API reference {#api-reference}

| Endpoint | Auth | Description |
|----------|------|-------------|
| `POST /claude-code/plugins` | Proxy admin | Create a skill (`409` if the name exists) |
| `GET /claude-code/plugins` | Any key | List the skills visible to the caller. `?enabled_only=true` returns only public skills |
| `GET /claude-code/plugins/{name}` | Any key | Get one skill (`403` if it is disabled and not granted to the caller) |
| `PUT /claude-code/plugins/{name}` | Proxy admin | Replace a skill. Omitted descriptive fields reset to defaults and `installation_preference` clears; omitted `version` requests a patch bump |
| `POST /claude-code/plugins/{name}/enable` | Proxy admin | Publish a skill |
| `POST /claude-code/plugins/{name}/disable` | Proxy admin | Unpublish a skill |
| `DELETE /claude-code/plugins/{name}` | Proxy admin | Delete a skill |
| `GET /public/skill_hub` | None | List public skills |
| `GET /claude-code/marketplace.json` | None, or `?key=` | Claude Code marketplace manifest. `?key=` adds the disabled skills granted to that key |

## Agent Skills discovery index

The Hub contributes public packages created through `/skill-hub/skills/upload` or `/skill-hub/skills/import`. Existing managed Claude uploads can use neutral downloads when valid, but do not automatically appear in this index.

The index also retains skills uploaded to the proxy's own store through [`/v1/skills`](./skills.md) with `custom_llm_provider=litellm_proxy`. That provider-compatible API and its storage remain separate from the Hub API. The combined index contains at most 1,000 skills, with hosted-store entries retaining priority. Name collisions receive unique installation aliases, while the original `SKILL.md` remains unchanged.

The index is off by default. Enabling it exposes installable skills from the hosted `/v1/skills` store to anyone who can reach the proxy, alongside eligible public Hub packages:

```yaml title="config.yaml"
litellm_settings:
  public_skills_index: true
```

The index is available at `GET /.well-known/agent-skills/index.json`, with `/.well-known/skills/index.json` as an alias. Hosted-store archives retain `GET /v1/skills/{skill_id}/archive`; Hub entries use `GET /skill-hub/skills/{name}/archive`. The two index routes and the hosted-store archive route return `404` while `public_skills_index` is off.

Hub packages appear in the anonymous index only when they are public and `general_settings.claude_code_marketplace_auth_required` is not enabled. That authentication setting does not change the existing hosted-store publication behavior.

### Install in Codex and Claude Code

From your project directory, use Node.js 22.20.0 or newer and the pinned [skills CLI 1.7.6](https://www.npmjs.com/package/skills/v/1.7.6):

```bash
npx --yes skills@1.7.6 add https://your-proxy \
  --skill pdf-summarizer --agent codex claude-code --copy --yes
```

Replace `pdf-summarizer` with a skill name in your public index. The CLI installs the package for both selected agents. Use `--list` instead of the selection and installation flags to inspect the available skills.

The [pinned CLI's well-known provider](https://github.com/vercel-labs/skills/blob/7a5e920bead4b1039a6d6df5d7e1163b7b09423a/src/providers/wellknown.ts) sends no LiteLLM authentication headers when it fetches the index or archive URLs. This installation flow therefore requires anonymous access to the selected package. For private skills, download the archive with an authorized key through the neutral API above. The Claude marketplace's `?key=` flow remains separate.
