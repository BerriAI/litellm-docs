---
title: Agent Spend Tracking for Internal Users
sidebar_label: For internal users
description: Attribute a delegated agent's model spend to the employee who signed in with Okta, and verify both IDs in LiteLLM Spend Logs.
---

<SinceVersion v="1.114.0" />

Use this guide to track who incurred model spend when an agent acts for an employee. LiteLLM verifies the employee from the delegated Okta token and attributes the request to both the employee and the agent.

To attribute spend to an external customer instead, see [Agent Spend Tracking for Customers](./spend_tracking_customers.md).

## Before you begin

- [Set up an Okta agent in delegated mode](./okta_setup.md#option-b-delegated-agent-acting-for-an-employee). If the agent already exists, [bind its Okta app](./okta_setup.md#bind-an-okta-app-to-an-existing-agent) and set the mode to `delegated`.
- [Provision the employee and grant caller access](./okta_setup.md#step-4-provision-the-employee-and-grant-caller-access-delegated-only). For example, if `user_id_jwt_field` is `sub`, the signed-in employee's `sub` must match their LiteLLM `user_id`.
- Have the employee sign in to your app with the Okta Authorization Code flow and request the `litellm.invoke` scope. Use the returned access token. A client credentials token represents the agent alone.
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
- `my-allowed-model` is a model alias the agent can call.

Expect HTTP `200` with a non-empty `choices` array. Copy the `x-litellm-call-id` response header to find the request in **Logs**.

## Verify the employee and agent in Spend Logs

Open **Logs** in the Admin UI and find the request by its call ID. To inspect the raw fields, [look up the spend log by call ID](../customer_management/track-customer-spend.md#7-debug-a-request-in-spend-logs). Confirm that the matching row contains these values:

| Field | Expected value |
| --- | --- |
| `user` | The employee's LiteLLM `user_id`, such as `alice`. |
| `metadata.verified_human_user_id` | The same employee ID resolved from the verified Okta token. |
| `metadata.billing_agent_id` | The LiteLLM agent ID for the Okta app. |

If the employee ID is missing, check that the token came from employee sign-in and that the agent uses delegated mode. If LiteLLM refuses the request, check that the configured claim resolves to an active LiteLLM user with access to invoke the agent.

## What's next?

- [Review Agent Identity troubleshooting](./best_practices.md).
- [Track spend for external customers](./spend_tracking_customers.md).
