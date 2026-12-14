---
title: Skills Gateway
sidebar_label: Overview
description: Share agent skills in LiteLLM Skills Hub. Review uploads, sync changes from GitHub or GitLab, and control which skills your team can install.
---

# Skills Gateway

Use **Skills Gateway** to share agent skills across your organization. A [skill](https://agentskills.io/specification) combines instructions in `SKILL.md` with any scripts or reference files an agent needs. **Skills Hub** is the catalog where your team can find, review, and download those skills.

## Share a skill

<span id="use-skills-hub-in-the-dashboard" />
<span id="upload-a-skill" />
<span id="sync-skills-from-github-or-gitlab" />
<span id="before-you-begin" />
<span id="configure-the-repository" />
<span id="require-security-checks-before-upload" />
<span id="verify-the-sync" />

Choose how to send a skill to Skills Hub.

| If you want to | Start here |
| --- | --- |
| Upload a ZIP or import a public repository once | [Use the dashboard](./skills_gateway/dashboard.md#upload-a-skill) |
| Run your security checks and sync changes automatically after each merge | [Set up GitHub Actions](./skills_gateway/github.md) or [set up GitLab CI/CD](./skills_gateway/gitlab.md) |
| Publish from a script or an internal service | [Use the Skills Hub API](./skills_gateway/api.md) |

<span id="review-a-submission" />
<span id="optional-security-scans" />
<span id="publish-a-new-version" />
<span id="see-who-downloads-a-skill" />

When a member submits a change, a proxy administrator [reviews the submission](./skills_gateway/dashboard.md#review-a-submission) and can [scan the files](./skills_gateway/api.md#optional-security-scans) before approval. Administrators can publish directly. The dashboard shows [previous versions](./skills_gateway/dashboard.md#publish-a-new-version) and [download history](./skills_gateway/dashboard.md#see-who-downloads-a-skill).

## Install a skill

<span id="private-skills" />
<span id="how-it-works" />
<span id="quick-start" />
<span id="1-register-a-skill" />
<span id="2-publish-or-unpublish" />
<span id="3-browse-the-hub" />
<span id="4-install-in-claude-code" />
<span id="agent-skills-discovery-index" />
<span id="install-in-codex-and-claude-code" />

Open a published skill in **Skills Hub** and select **Install / Share**. You can also use the [Claude Code marketplace](./skills_gateway/claude_code.md) or [install public skills in Codex and Claude Code](./skills_gateway/discovery.md).

New skills are public in the marketplace by default, even when the source repository is private. [Restrict access to specific keys or teams](./skills_gateway/access.md) before you share internal skills.

## Integrate with the gateway

<span id="portable-agent-skills-api" />
<span id="upload-or-import" />
<span id="browse-and-download" />
<span id="versions-and-updates" />
<span id="submissions-and-approval" />
<span id="download-counts-and-history" />

Use the Skills Hub API to [upload packages](./skills_gateway/api.md#upload-or-import), [download files](./skills_gateway/api.md#browse-and-download), [update versions](./skills_gateway/api.md#versions-and-updates), [review submissions](./skills_gateway/api.md#submissions-and-approval), or [check download counts](./skills_gateway/api.md#download-counts-and-history).

<span id="skill-fields" />
<span id="source-formats" />
<span id="api-reference" />

For existing Claude Code integrations, see the [legacy API](./skills_gateway/claude_code.md#api-reference), [skill fields](./skills_gateway/claude_code.md#skill-fields), and [source formats](./skills_gateway/claude_code.md#source-formats).

<details>
<summary>Watch the Skills Gateway walkthrough</summary>

<iframe title="Skills Gateway walkthrough" width="840" height="500" style={{maxWidth: "100%"}} src="https://www.loom.com/embed/cb74eb79df3e4c2b83a6efae54a589f9" frameBorder="0" allowFullScreen></iframe>

</details>
