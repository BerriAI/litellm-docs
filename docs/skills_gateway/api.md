---
title: Skills Hub API
sidebar_label: Skills Hub API
description: Use the portable Agent Skills API to upload, download, update, and review skills. Inspect security scans, version history, and downloads.
---

# Skills Hub API

<SinceVersion v="1.110.0" />

Use the Skills Hub API to [import from GitHub](#import-from-github), [upload a ZIP](#upload-or-import), or [review a submission](#submissions-and-approval).

:::note Legacy management API

Use `/skill-hub` for new portable skill integrations. The deprecated `/claude-code/plugins` management endpoints remain available for compatibility. Claude Code marketplace discovery and installation remain supported.

:::

## Before you begin

In Bash, set your gateway URL and enter a [virtual key](../proxy/virtual_keys.md) with write access. Use curl 7.76 or later.

```bash
LITELLM_URL="https://litellm.example.com"
read -rsp "LiteLLM key: " LITELLM_API_KEY
echo
```

Replace `https://litellm.example.com` with your gateway URL, without `/v1` or `/skill-hub`. Ask your admin to confirm the [database migrations](../proxy/upgrade_guide.md#database-migrations) are complete.

## Import from GitHub

Import [view-usage](https://github.com/BerriAI/litellm-skills/tree/main/view-usage) from LiteLLM's public skills repository.

```bash
curl --fail-with-body "$LITELLM_URL/skill-hub/skills/import" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://github.com/BerriAI/litellm-skills",
    "skill": "view-usage"
  }'
```

Members get `pending_review`. Send the `submission_id` to an [admin for approval](#submissions-and-approval). Admin keys publish immediately.

Use `skill` for the name in `SKILL.md` or `path` for the folder. Set `ref` to a branch, tag or commit. The default is `HEAD`. A GitHub folder URL supplies both the ref and the path. For a skills.sh link, pass just `url`.

## Prepare a package

Upload a ZIP containing `SKILL.md` at its root or inside one top-level folder. Supporting files such as `scripts/`, `references/`, `assets/`, and `agents/openai.yaml` retain their bytes and executable script permissions in portable downloads.

Declare a name and description in `SKILL.md`'s YAML frontmatter. Use 1–64 ASCII lowercase letters, digits, and single hyphens between name segments (`^[a-z0-9]+(?:-[a-z0-9]+)*$`). Descriptions must contain 1–1024 characters.

## Upload or import

Use this directory layout for a PDF summarizer.

```text
pdf-summarizer/
  SKILL.md
  scripts/extract.sh
  agents/openai.yaml
```

Save these instructions as `pdf-summarizer/SKILL.md`.

```markdown
---
name: pdf-summarizer
description: Summarize PDFs with page citations.
---
Read the PDF and cite page numbers in the summary.
```

From the directory that contains `pdf-summarizer/`, create and upload the ZIP.

```bash
zip -r pdf-summarizer.zip pdf-summarizer
curl --fail-with-body "$LITELLM_URL/skill-hub/skills/upload" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -F "file=@pdf-summarizer.zip" \
  -F "version=1.0.0"
```

<SinceVersion v="1.115.0" /> You can import from a private GitHub or GitLab repository. Include a read-only `access_token` in the import request. LiteLLM uses it for that download only. LiteLLM rejects symlinks in the selected folder.

[github-api]: /docs/skills_gateway/github_import?refresh=api#refresh-from-source

Keep upload and repository ZIPs within 10 MiB, 1,000 entries, and 50 MiB of unpacked data, including files outside the selected skill. Each selected file can use 10 MiB. `SKILL.md` can use 1 MiB. Leave room for generated compatibility metadata. The selected skill can contain at most 999 files, and the stored package must fit the unpacked-size limit. Oversized stored packages return `422`. Upload and import return `409` for an existing name. Use an update route to replace it.

Uploads, imports, and ZIP replacements share a limit of **10 attempts per minute per user**, across that user's keys. Admin keys without a user use a per-key allowance. No-auth development mode shares one allowance. Exhausted requests return `429` with `Retry-After: 60`.

Use the default v3 rate limiter and shared Redis coordination to enforce the limit across workers or replicas. These routes return `503` if the default limiter is unavailable or you enable the legacy limiter.

Member requests return `status: "pending_review"`, `action: "submitted"`, `submission_id`, and `proposal`. Admin requests return the published skill. Members' submissions leave the catalog unchanged until an admin approves them. New publications are public. Admins can use `POST /skill-hub/skills/{name}/unpublish` to make them private while retaining grants. To let people install public skills from the command line, [enable the discovery index](./discovery.md).

## Browse and download

Use a LiteLLM key to list public skills and private skills granted to that key or its team.

```bash
curl --fail-with-body "$LITELLM_URL/skill-hub/skills?query=pdf&offset=0&limit=20" \
  -H "Authorization: Bearer $LITELLM_API_KEY"

curl --fail-with-body "$LITELLM_URL/skill-hub/skills/pdf-summarizer/content" \
  -H "Authorization: Bearer $LITELLM_API_KEY"

curl --fail-with-body "$LITELLM_URL/skill-hub/skills/pdf-summarizer/archive" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -o pdf-summarizer.zip
```

The list response contains `skills`, `count`, and `next_offset`. Each managed package provides `download_url` and `content_url`. Entries that point to external sources can appear in the shared catalog without those URLs. The content route returns the original `SKILL.md`. The archive route includes its supporting files with `SKILL.md` at the ZIP root. These routes also serve existing managed Claude uploads that contain a valid Agent Skill. External Git or URL registrations keep their original sources.

Use these endpoints to manage skills. Replace `{name}` with the skill name, such as `pdf-summarizer`.

| Endpoint | Auth | Purpose |
|----------|------|---------|
| `POST /skill-hub/skills/upload` | Writable user | Submit a portable ZIP. Admins publish without review |
| `POST /skill-hub/skills/import` | Writable user | Submit a GitHub or skills.sh snapshot. GitLab and private repositories are also supported <SinceVersion v="1.115.0" />. Admins publish directly |
| `POST /skill-hub/skills/{name}/refresh` | Writable user with access | <SinceVersion v="1.115.0" /> [Refresh a GitHub skill][github-api] from the saved Git source |
| `GET /skill-hub/skills` | LiteLLM key | Search visible skills with `query`, `offset`, and `limit` (1–100) |
| `GET /skill-hub/skills/{name}` | LiteLLM key | Read visible skill metadata and download URLs |
| `GET /skill-hub/skills/{name}/content` | LiteLLM key, or eligible public access | Read the original `SKILL.md` |
| `GET /skill-hub/skills/{name}/archive` | LiteLLM key, or eligible public access | Download the portable ZIP |
| `PUT /skill-hub/skills/{name}` | Writable user with access | Replace metadata. Members submit for review |
| `PUT /skill-hub/skills/{name}/upload` | Writable user with access | Replace the ZIP. Members submit for review |
| `POST /skill-hub/skills/{name}/publish` | Proxy admin | Make the registry entry public |
| `POST /skill-hub/skills/{name}/unpublish` | Proxy admin | Hide it from public discovery while retaining grants |
| `DELETE /skill-hub/skills/{name}` | Proxy admin | Delete the skill and managed archive |
| `GET /skill-hub/refresh-schedule` | Proxy admin | <SinceVersion v="1.116.0" /> Read the cached-skills scheduled refresh interval, timestamps, and last run result |
| `POST /skill-hub/refresh-schedule` | Proxy admin | <SinceVersion v="1.116.0" /> Enable or update scheduled refresh of cached Git-imported skills (`{"interval_hours": 1..168}`) |
| `DELETE /skill-hub/refresh-schedule` | Proxy admin | <SinceVersion v="1.116.0" /> Cancel the scheduled refresh |

<SinceVersion v="1.116.0" /> Scheduled refresh updates cached public and private skills imported from remote Git sources every `interval_hours` (1 to 168) and records which skills were refreshed or skipped in the last run. Skills approved from a member submission, restored to an earlier version, or replaced by an admin upload are skipped so their source does not bypass review or undo a rollback. To refresh token-protected repositories on the schedule, configure `general_settings.skill_hub_refresh_tokens` in `config.yaml` with one read-only token per Git host (such as `{"gitlab.example.com": "os.environ/GITLAB_SKILLS_TOKEN"}`, using `host:port` for non-443 ports); each token is sent only to its own host and is redacted from config reads and audit logs.

Metadata `PUT` accepts `description`, `version`, `domain`, `namespace`, `keywords`, and `expected_updated_at`. Include the descriptive fields you want to keep for compatibility with older gateways. An omitted or null `version` requests a patch bump.

Anonymous content and archive requests require a public skill, `litellm_settings.public_skills_index: true`, and marketplace authentication disabled. Authenticated downloads remain available when the public index is off. Private skills use the existing [key and team grants](./access.md).

## Versions and updates

New skills default to `1.0.0`. Publishing an update records history and increments the patch version unless you supply a higher SemVer. Supply an explicit version for legacy skills with a missing or invalid version. Publishing or unpublishing changes visibility without creating a version.

To replace files, keep the same name in `SKILL.md`. Read the current timestamp with `jq` and pass it as `expected_updated_at` to protect against stale edits.

```bash
UPDATED_AT=$(curl --fail-with-body "$LITELLM_URL/skill-hub/skills/pdf-summarizer" \
  -H "Authorization: Bearer $LITELLM_API_KEY" | jq -r '.updated_at')

curl --fail-with-body -X PUT "$LITELLM_URL/skill-hub/skills/pdf-summarizer/upload" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -F "file=@pdf-summarizer.zip" \
  -F "version=1.1.0" \
  -F "expected_updated_at=$UPDATED_AT"

curl --fail-with-body "$LITELLM_URL/skill-hub/skills/pdf-summarizer/versions?limit=20&offset=0" \
  -H "Authorization: Bearer $LITELLM_API_KEY"
```

History returns `versions` and `next_offset`. Each entry contains `id`, `version`, `published_at`, `published_by`, `content_kind`, and `download_url`. Use the entry's **`id`** as `version_id` in `GET /skill-hub/skills/{name}/versions/{version_id}` and `GET /skill-hub/skills/{name}/versions/{version_id}/archive`. A SemVer string cannot identify an entry. A `stored_archive` entry includes a portable ZIP. A `source_reference` retains metadata without external files. Use a key with current access to the skill. Deleting the skill deletes its history.

## Submissions and approval

Members can track their proposals under **Skills Hub > My submissions**. Proxy administrators and admin viewers can inspect all proposals under **Submissions**. Only proxy administrators can approve or reject them.

### Inspect the proposed files

[Set the gateway URL](#before-you-begin). Enter your admin key and the submission ID from the API response or GitHub Actions log.

```bash
read -rsp "LiteLLM administrator key: " LITELLM_MASTER_KEY
echo
read -rp "Submission ID: " SUBMISSION_ID

curl --fail-with-body "$LITELLM_URL/skill-hub/submissions/$SUBMISSION_ID" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

Check that `submission.status` is `pending_review`. Confirm `submission.submitted_by` and compare `submission.proposal` with `current_skill`. For a new skill, `current_skill` is `null`.

If `submission.has_archive` is `true`, download the ZIP and inspect its contents. You can also [scan the submission](#optional-security-scans) before approval.

```bash
curl --fail-with-body "$LITELLM_URL/skill-hub/submissions/$SUBMISSION_ID/archive" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -o submitted-skill.zip
```

### Approve the reviewed version

Replace `0` with the `submission.revision` you reviewed. For older gateways that omit `revision`, send the request without a body.

```bash
curl --fail-with-body -X PUT "$LITELLM_URL/skill-hub/submissions/$SUBMISSION_ID/approve" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"expected_revision":0}'
```

Expect `"action": "approved"` and the published `skill`. If you get `409`, reload the submission and compare it with the latest published skill before you retry.

To reject a proposal, change `/approve` to `/reject`. You can include a `reason` in the JSON body. Expect `"action": "rejected"` and `"skill": null`.

### Find a missing submission ID

List pending proposals and match the skill name and submitter.

```bash
curl --fail-with-body "$LITELLM_URL/skill-hub/submissions?status=pending_review&limit=20&offset=0" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

Use the matching entry's `id` as `SUBMISSION_ID`. When `has_more` is true, increase `offset` by the page's `count` and repeat the request.

Each member can have at most 20 pending proposals and 50 MiB of pending metadata and archives. If you receive `429` at either limit, ask an administrator to review pending proposals. Existing `/claude-code/plugins` write routes remain admin-only.

## Optional security scans

Deploy the [SkillSpector adapter](https://github.com/BerriAI/litellm/tree/main/litellm/proxy/discovery_endpoints/skill_scanner_adapter) on a separate service and configure its shared secret in the gateway environment.

```yaml title="config.yaml"
general_settings:
  skill_scanner:
    endpoint: https://scanner.example.com/scan
    api_key_env: SKILL_SCANNER_API_KEY
    use_llm: false
    timeout_seconds: 180
```

Use an HTTPS endpoint reachable from the gateway, or HTTP loopback for local development. For semantic analysis, set `use_llm: true` and configure provider credentials on the scanner host.

Before reviewing a pending proposal, a proxy admin can select **Scan for threats** in the review dialog or use the API.

```bash
curl --fail-with-body -X POST "$LITELLM_URL/skill-hub/submissions/$SUBMISSION_ID/scan" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"

curl --fail-with-body "$LITELLM_URL/skill-hub/submissions/$SUBMISSION_ID/scan" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

Both responses contain `configured` and `scan`. Repeat GET until `scan.status` is `completed` or `failed`. For completed scans, review the findings, risk score, scan mode, limitations, and `report.complete`. For failures, read `scan.error`. Reports require admin access. Retry failed or interrupted scans with POST. Each attempt replaces the previous result. Missing scanner configuration returns `503` on POST. GET retains saved reports.

Admins decide whether to approve or reject, with or without a scan. The scanner examines stored ZIP bytes. Remote-source reports describe the source at scan time. Review the findings before trusting a skill.

## Download counts and history

Catalog readers can see download totals. `GET /skill-hub/skills` includes `download_count` for the skills visible to the caller. To fetch totals and authenticated history, use a proxy admin key.

```bash
curl --fail-with-body "$LITELLM_URL/skill-hub/skills/pdf-summarizer/downloads?limit=25" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

The response contains `total_downloads`, `anonymous_downloads`, `downloads`, and `next_cursor`. Pass a non-null `next_cursor` as `cursor` to fetch the next page. Events include `downloaded_at`, `version`, `digest`, and available user, key-alias, and team identifiers. This endpoint is admin-only.

Counts start when you deploy tracking and include repeat portable, Claude-compatible, and retained-version ZIP requests through the gateway. Anonymous requests add to totals without individual events. With a shared key, you can identify the key's owner but cannot distinguish its users. LiteLLM does not track external downloads, completed installations, or execution.

## What's next?

- [Sync GitHub skills after each merge](./github.md).
- [Manage access to published skills](./access.md).
