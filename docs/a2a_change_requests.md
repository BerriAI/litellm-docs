import Image from '@theme/IdealImage';

# Agent Change Requests

<SinceVersion v="1.117.0" />

Let team members propose changes to their team's agents, and have a proxy admin approve or reject each one before it goes live.

## Overview

A member picks one of their teams and an agent that team can edit, changes its description, model or other settings, and sends the change for review. The live agent stays as it is until a proxy admin approves the change. Members can also propose a new agent. Every approved change is kept as a version, so an admin can look back at earlier versions and restore one.

An admin cannot approve their own proposal; another admin has to review it.

## Turn it on

Change requests are off by default. Turn them on after every server runs a version that has them.

```yaml
general_settings:
  enable_change_requests: true
```

If the proxy stores its settings in the database (`store_model_in_db: true`), a proxy admin can also turn them on without a restart. Without that setting, the change is lost when the proxy restarts.

```bash
curl -X POST "$LITELLM_BASE_URL/config/field/update" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"field_name": "enable_change_requests", "field_value": true, "config_type": "general_settings"}'
```

The change takes up to a minute to reach every server. If the config file sets the value, change it there, because the API refuses to change a value that the config file owns.

## Propose a change

In the Admin UI, go to **Agentic** > **Agents** and click **Propose a change**. Pick your team and an agent, or **A new agent**, edit the fields, and click **Send for review**. The form does not show members the agent's current address, so **Agent URL** starts empty; leave it empty to keep the address. **My changes** shows what you sent and what became of it. You can withdraw a proposal that is still waiting, or edit a rejected one and send it again.

Over the API, use a virtual key that belongs to you and was created for that team. A key without a team gets a 403. First list the agents that you can propose changes to:

```bash
curl "$LITELLM_BASE_URL/v1/change_requests/agents?team_id=$TEAM_ID" \
  -H "Authorization: Bearer $LITELLM_API_KEY"
```

Then send the change. Set `$VERSION` to the `version` that the list returned for the agent. If the agent changes before your proposal arrives, the request returns a 409; list the agents again and send it with the new version.

```bash
curl -X POST "$LITELLM_BASE_URL/v1/change_requests" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "resource_type": "agent",
    "team_id": "'"$TEAM_ID"'",
    "resource_id": "'"$AGENT_ID"'",
    "made_from": '"$VERSION"',
    "change": {"agent_card_params": {"description": "Answers billing and refund questions"}}
  }'
```

## Review a change

**Change requests** on the Agents page shows admins what is waiting, with the values before and after. Click **Approve** to make the change live, or write a note to the author and click **Reject**.

<Image
  img={require('../img/a2a_change_request_review.png')}
  alt="A change request with the agent's description before and after, and the Approve and Reject buttons"
  style={{width: '70%', display: 'block', margin: '0'}}
/>

```bash
curl -X POST "$LITELLM_BASE_URL/v1/change_requests/$CHANGE_ID/decide" \
  -H "Authorization: Bearer $LITELLM_ADMIN_KEY" \
  -H "Content-Type: application/json" \
  -d '{"deploy": true}'
```

To reject it, send `{"deploy": false, "note": "Keep it to billing"}`.

An admin's own edit still applies at once. Any admin save of the agent, or the approval of another proposal for it, means that a waiting proposal can no longer be approved. The member can click **Edit and send again** to send it from the current version. An agent page that was opened before an approval can still save over the approved change, so reload the page before you edit.

## Restore an earlier version

Each approved change and each admin edit is kept as a version while change requests are on. Edits made while they are off are not kept one by one. List the versions of an agent with:

```bash
curl "$LITELLM_BASE_URL/v1/change_requests?status=deployed&resource_id=$AGENT_ID" \
  -H "Authorization: Bearer $LITELLM_ADMIN_KEY"
```

Restore one with its version number and the number of the current version, which is the highest one in the list:

```bash
curl -X POST "$LITELLM_BASE_URL/v1/agents/$AGENT_ID/rollback" \
  -H "Authorization: Bearer $LITELLM_ADMIN_KEY" \
  -H "Content-Type: application/json" \
  -d '{"version": '"$OLD_VERSION"', "expected_version": '"$CURRENT_VERSION"'}'
```

The restored version becomes the newest one. The agent keeps the keys, headers and limits it has now. A restore that would send the agent's current key or secret headers to a different address is refused. To go back to that address, a proxy admin can edit the agent directly.

## Alerts

With [alerting](./proxy/alerting.md) set up, LiteLLM sends `agent_change_proposed` when a member proposes a change and `agent_change_decided` when a change is approved, rejected or withdrawn. Both are on by default. If you keep your own list of `alert_types`, add them to it.

## Control plane

When you open a proxy from the Admin UI of a control plane, its Agents page does not show the change request buttons. Use that proxy's own Admin UI or API instead.
