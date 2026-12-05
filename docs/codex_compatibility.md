---
title: Codex Compatibility
description: Which OpenAI Codex CLI features work through LiteLLM on each provider, from runs of the real Codex CLI against a live LiteLLM proxy and real providers.
---

import CodexCompatibilityTable from '@site/src/components/CodexCompatibilityTable';

# Codex × LiteLLM compatibility matrix

{/* keep-version-note */}

Each cell comes from running the real [Codex CLI](https://github.com/openai/codex) (`codex exec --json`) against a live LiteLLM proxy that calls the real provider. The heartbeat row is the one exception, since only the Codex desktop app sends heartbeats, so its test sends a request shaped like the app's heartbeat by hand. A row is one Codex feature, and a column is one model on one provider. A cell can cover several tests and fails when any of them fails. A failed test runs again, and the cell keeps its last try however many tries it took, so a cell that passed only on a retry gets a numbered note with the first error. The line above the table names the LiteLLM commit the run tested, which can be newer than the latest LiteLLM release, and the Codex release it used.

Fast mode means Codex sends the `priority` service tier for a model that LiteLLM's Codex model list offers it on. LiteLLM offers it for the GPT models Codex ships its own entry for, and for any other model only when its deployment sets `model_info.service_tiers`, which the Claude and Gemini deployments in this run don't. On those columns the Fast mode cell checks that a turn with Fast mode turned on still works and sends no priority tier.

<CodexCompatibilityTable />

## Legend

| Glyph | Meaning |
| --- | --- |
| ✅ | The tests for this feature and provider pass. |
| ❌ | At least one test failed. The numbered note under the table gives the error. |
| ⚠️ | A known gap. The test is expected to fail for the reason in the numbered note under the table. |
| — | No test ran for this combination. The numbered note under the table says why when the run gave a reason. A note about a missing permission or quota is about LiteLLM's own test account, not a limit you hit. |

## Source

The matrix JSON lives at [`src/data/codex-compatibility-matrix.json`](https://github.com/BerriAI/litellm-docs/blob/main/src/data/codex-compatibility-matrix.json). The tests are in [`tests/e2e/codex/`](https://github.com/BerriAI/litellm/tree/main/tests/e2e/codex) on the main repo, and [`setups.py`](https://github.com/BerriAI/litellm/blob/main/tests/e2e/codex/setups.py) there lists the model behind each column. The main branch can test more providers or features than the run in this table. To point Codex at LiteLLM, see [Codex CLI with virtual keys](/docs/proxy/client_setup/codex_cli).
