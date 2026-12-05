---
title: Codex Compatibility
sidebar_label: Codex Compatibility
description: Which OpenAI Codex CLI features work through LiteLLM on each provider, from runs of the real Codex CLI against a live LiteLLM proxy and real providers.
---

import CodexCompatibilityTable from '@site/src/components/CodexCompatibilityTable';

# Codex × LiteLLM compatibility matrix

{/* keep-version-note */}

Each cell comes from running the real [Codex CLI](https://github.com/openai/codex) (`codex exec --json`) against a live LiteLLM proxy that calls the real provider. A row is one Codex feature, and a column is one model on one provider. A cell can cover several tests and fails when any of them fails. A test that fails an assertion runs again, and the cell keeps the last attempt, so a cell that needed a rerun gets a numbered note with the first error. The line above the table names the LiteLLM commit the run tested, which can be newer than the latest LiteLLM release, and the Codex release it used.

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
