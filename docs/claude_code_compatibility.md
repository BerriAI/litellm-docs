---
title: Claude Code Compatibility
sidebar_label: Claude Code Compatibility
---

import ClaudeCodeCompatibilityTable from '@site/src/components/ClaudeCodeCompatibilityTable';

# Claude Code × LiteLLM compatibility matrix

This matrix is regenerated daily by a scheduled Devin session that runs the
[Claude Code CLI](https://docs.anthropic.com/en/docs/claude-code) through a
LiteLLM proxy on the newest final LiteLLM release (the latest bare `vX.Y.Z`
tag). Claude models are tested on Anthropic, Bedrock, Vertex AI, and Azure
Foundry; GPT models are tested on OpenAI, Azure OpenAI, and Bedrock Mantle. Each
cell runs every model tier that provider serves, and goes green only if all of
them pass.

<ClaudeCodeCompatibilityTable />

## Legend

| Glyph | Meaning |
| --- | --- |
| ✅ | Every model tier tested for this `(feature, provider)` cell passes. |
| ❌ | At least one model tier failed. The upstream error is listed under the tables. |
| — | No test ran for this combination. |
| n/a | Not applicable (e.g. provider doesn't expose this feature). The reason is listed under the tables. |

## Source

The matrix JSON lives at
[`src/data/compatibility-matrix.json`](https://github.com/BerriAI/litellm-docs/blob/main/src/data/compatibility-matrix.json).
The tests and the script that builds the JSON are in
[`tests/e2e/claude_code/`](https://github.com/BerriAI/litellm/tree/main/tests/e2e/claude_code)
on the main repo.
