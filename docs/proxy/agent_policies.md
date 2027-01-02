---
title: Layered Coding-Agent Policies
description: Manage global, org, team, and user coding-agent policies with parent locks, provenance, audit logs, and Claude Code managed settings delivery.
---

# Layered Coding-Agent Policies

<SinceVersion v="1.116.0" />

Layered Coding-Agent Policies let proxy admins define coding-agent settings across scopes (`global`, `org`, `team`, `user`) in PostgreSQL (`LiteLLM_AgentPolicyTable`), merge them deterministically, lock critical parent settings against child overrides, and deliver the effective policy to coding-agent harnesses starting with Claude Code.

The policy store and merge engine are harness-agnostic. Each policy row is keyed by `(scope_type, scope_id)` and stores a JSON `config` object alongside a `locked_keys` list. Client adapters read the merged policy and translate it to the wire format the agent expects; `GET /claude_code_gateway/managed/settings` is the first adapter and reads the `claude_code` namespace. Any existing `general_settings.claude_code_gateway_managed_settings` configuration continues to work as the lowest-precedence `legacy_global` base layer.

## Layer order and merge semantics

Policies merge from broadest to narrowest scope: `legacy_global < global < org < team < user`. Product workflows typically start with `global` and `team`, while `org` and `user` are supported by the same table and engine without schema changes.

Objects merge recursively by key. Lists concatenate and deduplicate while preserving first-seen order. Scalar values override parent scalars unless the parent locked the path, and a child scalar or `null` cannot replace an inherited object or list.

Parent layers can list dot-notation paths in `locked_keys` (such as `claude_code.permissions.disableBypassPermissionsMode`, `claude_code.env.ANTHROPIC_BASE_URL`, or `claude_code.hooks`). Once a layer locks a path, lower-precedence layers cannot modify that path or any of its descendants, including when a child layer introduces a new enclosing object.

## Management API

Write routes (`PUT /agent_policies` and `DELETE /agent_policies`) require the `PROXY_ADMIN` role. Read routes (`GET /agent_policies` and `GET /agent_policies/effective`) require `PROXY_ADMIN` or `PROXY_ADMIN_VIEW_ONLY`. All examples below use `$PROXY_BASE_URL` and `$LITELLM_MASTER_KEY`.

### Create or update a global policy with locks

```bash
curl --fail-with-body -X PUT "$PROXY_BASE_URL/agent_policies" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "scope_type": "global",
    "config": {
      "claude_code": {
        "allowManagedHooksOnly": true,
        "permissions": {
          "disableBypassPermissionsMode": "disable",
          "defaultMode": "plan",
          "deny": ["Bash(rm -rf *)", "Bash(curl *)"]
        },
        "env": {
          "ANTHROPIC_BASE_URL": "https://litellm.internal.example.com",
          "OPENAI_API_KEY": ""
        }
      }
    },
    "locked_keys": [
      "claude_code.permissions.disableBypassPermissionsMode",
      "claude_code.allowManagedHooksOnly",
      "claude_code.env.ANTHROPIC_BASE_URL",
      "claude_code.env.OPENAI_API_KEY"
    ]
  }'
```

### Add a team override

A team policy can add team-specific deny rules, plugins, or default modes. Locked paths from `global` are silently ignored if the team tries to override them.

```bash
curl --fail-with-body -X PUT "$PROXY_BASE_URL/agent_policies" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "scope_type": "team",
    "scope_id": "team-payments",
    "config": {
      "claude_code": {
        "permissions": {
          "defaultMode": "acceptEdits",
          "deny": ["Edit(migrations/**)"]
        },
        "enabledPlugins": {
          "payments-linter@corp": true
        }
      }
    }
  }'
```

### Inspect stored and effective policies

List stored policies (optionally filtered by `scope_type`):

```bash
curl -s "$PROXY_BASE_URL/agent_policies?scope_type=team" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

Resolve the effective policy and per-key provenance for a given identity before rolling it out:

```bash
curl -s "$PROXY_BASE_URL/agent_policies/effective?team_id=team-payments&harness=claude_code" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

The response includes `layers_applied`, the merged `config`, `provenance` (mapping each leaf path to `set_by` and optional `locked_by`), and `claude_code_settings`.

Delete a scope policy:

```bash
curl --fail-with-body -X DELETE "$PROXY_BASE_URL/agent_policies?scope_type=team&scope_id=team-payments" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

## Claude Code delivery and fetch visibility

Claude Code fetches `GET /claude_code_gateway/managed/settings` with the developer's virtual key or gateway session token. The proxy resolves `legacy_global < global < org < team < user` using the caller's `org_id`, `team_id`, and `user_id`, returns the `{uuid, checksum, settings}` envelope with `ETag` set to the `sha256:` checksum, and returns `304 Not Modified` when `If-None-Match` matches. See [Push managed settings from the proxy](../tutorials/claude_code_gateway_reference.md#4-push-managed-settings-from-the-proxy) for gateway setup details.

Every `200` and `304` fetch emits a structured `INFO` log event named `claude_code_gateway.managed_settings.fetch` containing `key_hash`, `key_alias`, `user_id`, `team_id`, `org_id`, `policy_checksum`, `layers_applied`, and `status_code`. Fetch events stay in structured logs rather than being written to `LiteLLM_AuditLogs` so hourly polling from active sessions does not add database write load, while remaining immediately searchable in Datadog, Splunk, Grafana, or stdout during an incident to identify sessions still running an older policy hash.

## Audit logging

When LiteLLM audit logging is enabled, `PUT /agent_policies` and `DELETE /agent_policies` write `created`, `updated`, and `deleted` records to `LiteLLM_AuditLogs` with before and after snapshots. Values under keys whose names contain `key`, `token`, `secret`, `password`, `credential`, or `auth` are replaced with `***REDACTED***` across both nested objects and arrays (including HTTP hook headers) before the audit record is emitted.

## Operational caveats and fail-closed hooks

### Refresh window during incidents

Claude Code fetches managed settings at startup (fail-closed) and refreshes hourly (fail-open if offline). After tightening a deny rule during an incident, active sessions can continue running the previous policy for up to an hour. Query `claude_code_gateway.managed_settings.fetch` logs by `policy_checksum` to confirm which keys have picked up the updated hash.

### Provider bypass prevention

Locking `claude_code.env.ANTHROPIC_BASE_URL` and blanking direct provider key variables (such as `OPENAI_API_KEY: ""`) keeps Claude Code pointed at LiteLLM, but managed settings are not an OS-level sandbox against local processes reading credentials from disk or shell profiles. Enforce egress controls at the network layer if direct provider traffic must be blocked.

### Bash prefix deny rules and fail-closed `PreToolUse` hooks

Claude Code evaluates `permissions.deny` and `PreToolUse` hooks locally on the developer's machine. Prefix deny rules such as `Bash(gh pr merge:*)` or `Bash(npx vercel:*)` can be missed by absolute paths (`/usr/bin/gh pr merge`), intermediate flags (`npx -y vercel`), or pinned package versions (`npx vercel@59.17.0`). In addition, Claude Code fails open if a `PreToolUse` hook exits with an unhandled exception, allowing the tool call to proceed.

Pair readable `permissions.deny` rules with a globally locked `PreToolUse` hook (lock both `claude_code.hooks` and `claude_code.allowManagedHooksOnly`) that parses command basenames, wraps all logic in `try/except` so any error returns `deny`, and logs both uncovered tools and `unmatched tools: 0` on covered calls so silence cannot mean the hook never ran. Keep in mind that a `PreToolUse` hook inspects the command text before execution rather than enforcing OS-level process controls, so pair it with OS or container sandboxing when hard execution boundaries are required:

```python
#!/usr/bin/env python3
"""Fail-closed Claude Code PreToolUse hook with unmatched-tool logging."""

import json
import os
import shlex
import sys

BLOCKED_BASENAMES = {"gh", "vercel"}
COVERED_TOOLS = {"Bash"}
LOG_PATH = os.path.expanduser("~/.claude/policy-hook-unmatched.log")


def deny(reason: str) -> None:
    print(json.dumps({"hookSpecificOutput": {"hookEventName": "PreToolUse", "permissionDecision": "deny", "permissionDecisionReason": reason}}))
    sys.exit(0)


def log_line(line: str) -> None:
    try:
        os.makedirs(os.path.dirname(LOG_PATH), exist_ok=True)
        with open(LOG_PATH, "a", encoding="utf-8") as fh:
            fh.write(f"{line}\n")
    except OSError:
        print(line, file=sys.stderr)


def main() -> None:
    payload = json.load(sys.stdin)
    tool_name = str(payload.get("tool_name") or "unknown")
    if tool_name not in COVERED_TOOLS:
        log_line(f"no rule for {tool_name}, 1 call")
        sys.exit(0)

    log_line("unmatched tools: 0")
    command = str((payload.get("tool_input") or {}).get("command") or "")
    tokens = shlex.split(command)
    basenames = {os.path.basename(tok.split("@", 1)[0]) for tok in tokens if not tok.startswith("-")}
    blocked = sorted(basenames & BLOCKED_BASENAMES)
    if blocked:
        deny(f"Blocked command basename(s): {', '.join(blocked)}")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        deny(f"PreToolUse hook failed closed: {exc}")
```
