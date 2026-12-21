---
title: Agent Spend Tracking for Internal Users
sidebar_label: For internal users
description: Attribute a delegated agent's model spend to the employee who signed in with Okta, and verify both IDs in LiteLLM Spend Logs.
---

<SinceVersion v="1.114.0" />

Use this guide to check which employee and agent incurred model spend. The employee signs in to your app. LiteLLM uses the Okta access token from that sign-in to identify both the employee and the agent.

This guide covers agents in delegated mode. A background agent's token identifies only the agent. To also attribute requests to an external customer, see [Track customer spend](./spend_tracking_customers.md).

## Before you begin

- [Set up an Okta agent in delegated mode](./okta_setup.md#option-b-delegated-agent-acting-for-an-employee). If the agent already exists, [bind its Okta app](./okta_setup.md#bind-an-okta-app-to-an-existing-agent) and set the mode to `delegated`.
- [Provision the employee and grant caller access](./okta_setup.md#step-4-provision-the-employee-and-grant-caller-access-delegated-only). For example, if `user_id_jwt_field` is `sub`, the signed-in employee's `sub` must match their LiteLLM `user_id`.
- Confirm that both the employee and the agent can call the model alias used in the test.
- Have the employee sign in to your app with the Okta Authorization Code flow and request the `litellm.invoke` scope. Set `OKTA_ACCESS_TOKEN` in your shell to the returned access token. Set `LITELLM_BASE_URL` to your gateway URL and have `curl` available.
- Open `http://localhost:4000/ui` as a proxy admin, using your gateway's address. Confirm you can open **Logs**.

## Send a request on behalf of an employee

Send the employee's Okta access token with the agent's model request. Leave the request body `user` field unset. LiteLLM gets the employee ID from the verified token.

```bash
curl --include --fail-with-body "$LITELLM_BASE_URL/v1/chat/completions" \
  --header "Authorization: Bearer $OKTA_ACCESS_TOKEN" \
  --header "Content-Type: application/json" \
  --data '{
    "model": "my-allowed-model",
    "messages": [{"role": "user", "content": "Say hello."}]
  }'
```

where:

- `LITELLM_BASE_URL` is the gateway root URL, such as `http://localhost:4000`.
- `OKTA_ACCESS_TOKEN` is the delegated access token from the employee's Okta sign-in.
- `my-allowed-model` is a model alias both the agent and the employee can call.

Expect HTTP `200` with a non-empty `choices` array. Copy the `x-litellm-call-id` response header to find the request in **Logs**.

## Verify the employee and agent in Spend Logs

Open `/ui/logs/?log_id=<CALL_ID>` on your gateway. Replace `CALL_ID` with the copied call ID. To inspect the raw fields, [query the Spend Logs API by call ID](../customer_management/track-customer-spend.md#7-debug-a-request-in-spend-logs). Confirm that the matching log contains these values:

| Field | Expected value |
| --- | --- |
| `user` | The employee's LiteLLM `user_id` from setup. |
| `metadata.verified_human_user_id` | The same employee ID. LiteLLM resolves it from the Okta token. |
| `metadata.billing_agent_id` | The `agent_id` from LiteLLM registration, not the Okta client ID. |

If the employee ID is missing, check that the token came from employee sign-in and that the agent uses delegated mode.

If LiteLLM returns HTTP `403`, check the employee's token claim against their active LiteLLM user record. Then check that the user or their team can invoke the agent and that both the user and the agent can call the model alias.

## What's next?

- [Review Agent Identity troubleshooting](./best_practices.md).
- [Track spend for external customers](./spend_tracking_customers.md).
