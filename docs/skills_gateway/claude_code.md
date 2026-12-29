---
title: Install skills from the Claude Code marketplace
sidebar_label: Claude Code marketplace
description: Add the LiteLLM marketplace to Claude Code, install public and private skills, and maintain existing external source registrations.
---

# Install skills from the Claude Code marketplace

<SinceVersion v="1.83.3" />

Add the LiteLLM marketplace to Claude Code to install skills that your team publishes in [Skills Hub](../skills_gateway.md). The marketplace name is `litellm`.

## Before you begin

Replace `https://your-proxy` with your gateway URL and `grill-me` with a published skill. To add a skill first, [upload a ZIP in the dashboard](./dashboard.md#upload-a-skill) or [use the Skills Hub API](./api.md#upload-or-import).

## Install a skill {#quick-start}

Browse public skills in **AI Hub > Skill Hub** or use `GET /public/skill_hub`. The public catalog is also available under **Skill Hub** at `/ui/model_hub`.

Run this command once in Claude Code to add the marketplace.

```
/plugin marketplace add https://your-proxy/claude-code/marketplace.json
```

Install the skill by name.

```
/plugin install grill-me@litellm
```

From a shell, use `claude plugin marketplace add https://your-proxy/claude-code/marketplace.json` and `claude plugin install grill-me@litellm`.

## Use private skills

Ask your administrator to [grant access](./access.md) to your key or team. Replace `<LITELLM_API_KEY>` with that key in a private Claude Code session. Keep the URL out of shared settings and logs.

```text
/plugin marketplace add "https://your-proxy/claude-code/marketplace.json?key=<LITELLM_API_KEY>"
```

The marketplace lists public skills and private skills available to that key. The legacy list and detail endpoints use the same access rules.

## Configure the marketplace in settings

To distribute the marketplace through `~/.claude/settings.json`, set `extraKnownMarketplaces`. Claude Code requires an object for `source` and ignores a flat `"source": "url"` entry.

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

## Register an external source

For existing integrations that use `/claude-code/plugins`, set `LITELLM_MASTER_KEY` to a proxy administrator key. This example registers a Git subdirectory that Claude Code fetches on the developer's computer.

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

New registrations are public. If the name already exists, `POST` returns `409`. Use `PUT /claude-code/plugins/{name}` to update the registration.

In **AI Hub > Skill Hub**, select **Select Skills to Make Public** to change visibility. You can also call `/disable` to unpublish a skill or `/enable` to publish it again.

```bash
curl -X POST https://your-proxy/claude-code/plugins/grill-me/disable \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

## Skill fields

Use these fields when you register an external source.

| Field | Description |
|-------|-------------|
| `name` | Unique kebab-case identifier (`^[a-z0-9-]+$`), used in `/plugin install <name>@litellm`. Set on create and fixed afterwards |
| `source` | Where Claude Code fetches the skill from. See [Source formats](#source-formats) |
| `description` | Short description shown in the hub |
| `domain` | Top-level grouping in the Skill Hub (e.g. `Engineering`, `Productivity`) |
| `namespace` | Sub-grouping within a domain (e.g. `quality`, `meetings`) |
| `category` | Category shown in the marketplace |
| `keywords` | Tags for search and filtering |
| `version` | Semantic version. Defaults to `1.0.0` on create |
| `installation_preference` | <SinceVersion v="1.107.0" /> Optional `available`, `auto_install`, or `required`, served as `installationPreference` for [Claude Desktop auto-install](../tutorials/claude_code_plugin_marketplace.md#auto-install-plugins-in-claude-desktop). Needs an `archive` source, and `auto_install` and `required` also need its `sha256`. Claude Desktop treats a per-plugin `required` like `auto_install`, so users can still remove it |
| `author` | `{"name": "...", "email": "..."}` |
| `homepage` | Homepage URL |

## Source formats

Choose the source that Claude Code can reach from the developer’s computer.

| `source.source` | Required fields | Example |
|-----------------|-----------------|---------|
| `github` | `repo` | `{"source": "github", "repo": "org/repo"}` |
| `url` | `url` | `{"source": "url", "url": "https://gitlab.com/org/repo.git"}` |
| `git-subdir` | `url`, `path` | `{"source": "git-subdir", "url": "https://github.com/org/repo.git", "path": "skills/my-skill"}` |
| `archive` | `url` (HTTPS), optional `sha256` | `{"source": "archive", "url": "https://bucket.s3.amazonaws.com/my-skill.zip", "sha256": "<64 hex chars>"}` |

`git-subdir` paths must be relative slash-separated segments of letters, digits, dots, hyphens, and underscores. `archive` URLs must use HTTPS, and `sha256`, when present, must be a 64-character hex digest. Claude Code downloads from these sources on the developer's machine, so private repositories and archives need credentials there.

## Legacy API reference {#api-reference}

Use the [Skills Hub API](./api.md) for new integrations. In these legacy endpoints, replace `{name}` with the skill name.

| Endpoint | Auth | Description |
|----------|------|-------------|
| `POST /claude-code/plugins` | Proxy admin | Create a skill (`409` if the name exists) |
| `GET /claude-code/plugins` | Any key | List the skills visible to the caller. `?enabled_only=true` returns only public skills |
| `GET /claude-code/plugins/{name}` | Any key | Get one skill (`403` if it is disabled and not granted to the caller) |
| `PUT /claude-code/plugins/{name}` | Proxy admin | Replace a skill. Omitted descriptive fields reset to defaults and `installation_preference` clears. An omitted `version` requests a patch bump |
| `POST /claude-code/plugins/{name}/enable` | Proxy admin | Publish a skill |
| `POST /claude-code/plugins/{name}/disable` | Proxy admin | Unpublish a skill |
| `DELETE /claude-code/plugins/{name}` | Proxy admin | Delete a skill |
| `GET /public/skill_hub` | None | List public skills |
| `GET /claude-code/marketplace.json` | None, or `?key=` | Claude Code marketplace manifest. `?key=` adds the disabled skills granted to that key |
