---
title: Install public skills in Codex and Claude Code
sidebar_label: Public discovery index
description: Enable the public Agent Skills discovery index, check which packages it exposes, and install a skill in Codex and Claude Code.
---

# Install public skills in Codex and Claude Code

<SinceVersion v="1.102.0" />

Use the public Agent Skills discovery index to install skills in Codex and Claude Code. For a private skill, [download the ZIP with an authorized key](./api.md#browse-and-download) or [use the Claude Code marketplace](./claude_code.md#use-private-skills).

## Choose which skills to expose

<SinceVersion v="1.110.0" /> Skills Hub contributes public packages created through `/skill-hub/skills/upload` or `/skill-hub/skills/import`. Existing managed Claude uploads can use the Skills Hub download API when valid, but do not automatically appear in this index.

The index also retains skills uploaded to the proxy's own store through [`/v1/skills`](../skills.md) with `custom_llm_provider=litellm_proxy`. That provider-compatible API and its storage remain separate from the Hub API. The combined index contains at most 1,000 skills, with hosted-store entries retaining priority. Name collisions receive unique installation aliases, while the original `SKILL.md` remains unchanged.

:::warning Public access

The index is off by default. Anyone who can reach the proxy can download installable skills from the hosted `/v1/skills` store when you enable the index.

Skills Hub packages appear only if they are public and `general_settings.claude_code_marketplace_auth_required` is off. Marketplace authentication does not restrict the hosted store.

:::

## Enable the index

Add this setting to the gateway configuration and restart the proxy.

```yaml title="config.yaml"
litellm_settings:
  public_skills_index: true
```

Replace `https://your-proxy` with your gateway URL. Check that the index lists the skills you intend to share.

```bash
curl --fail-with-body https://your-proxy/.well-known/agent-skills/index.json
```

The index is available at `GET /.well-known/agent-skills/index.json`, with `/.well-known/skills/index.json` as an alias. Hosted-store archives retain `GET /v1/skills/{skill_id}/archive`. Hub entries use `GET /skill-hub/skills/{name}/archive`. The two index routes and the hosted-store archive route return `404` while `public_skills_index` is off.

## Install in Codex and Claude Code

Use Node.js 22.20.0 or later. From the project directory, run the [skills CLI](https://www.npmjs.com/package/skills/v/1.7.6) to list the available skills.

```bash
npx --yes skills@1.7.6 add https://your-proxy --list
```

Replace `pdf-summarizer` with a name from the list. The next command copies that package into the project for both agents.

```bash
npx --yes skills@1.7.6 add https://your-proxy \
  --skill pdf-summarizer --agent codex claude-code --copy --yes
```

The [pinned CLI's well-known provider](https://github.com/vercel-labs/skills/blob/7a5e920bead4b1039a6d6df5d7e1163b7b09423a/src/providers/wellknown.ts) sends no LiteLLM authentication headers when it fetches the index or archive URLs. This installation flow therefore requires anonymous access to the selected package.
