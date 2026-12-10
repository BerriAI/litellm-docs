---
title: Agent Spend Tracking for Customers
sidebar_label: For customers
description: Attribute an agent's model spend to external customers and verify usage in the LiteLLM Customer Management portal.
---

<SinceVersion v="1.114.0" />

Use this guide if your application's agents make model requests for external customers. Track spend by organization and member in Customer Management, or use a flat end-user ID for an existing integration.

To attribute spend to the signed-in employee instead, see [Agent Spend Tracking for Internal Users](./spend_tracking_internal_users.md).

## Before you begin

- [Connect your agent to Okta](./okta_setup.md) and confirm that a test model request succeeds. Use an Okta access token for that agent.
- Open `http://localhost:4000/ui` as a proxy admin, using your gateway's address. Confirm you can open **Customer Management > Customers** to view usage.

## Send a model request for a customer

Have your backend choose the customer organization alias and member ID from the authenticated customer session. Send them as headers on the agent's model request:

```bash
curl --fail-with-body "$LITELLM_BASE_URL/v1/chat/completions" \
  --header "Authorization: Bearer $OKTA_ACCESS_TOKEN" \
  --header "Content-Type: application/json" \
  --header "x-litellm-customer-org-alias: Acme" \
  --header "x-litellm-customer-member-id: cust_123" \
  --data '{
    "model": "my-allowed-model",
    "messages": [{"role": "user", "content": "Say hello."}]
  }'
```

where:

- `LITELLM_BASE_URL` is the gateway root URL, such as `http://localhost:4000`.
- `OKTA_ACCESS_TOKEN` is the agent's Okta access token from [Get a Token](./okta_setup.md#get-a-token).
- `Acme` is the customer organization alias.
- `cust_123` is a stable customer member ID that is unique on your gateway.
- `my-allowed-model` is a model alias the agent can call.

Expect HTTP `200` with a non-empty `choices` array. A successful response confirms inference. Check the portal to confirm attribution.

## Verify spend in the Customer Management portal

1. Open **Customer Management > Customers** in the Admin UI.
2. Select **Acme** and use **Select Time Range** to include the request.
3. Use **Break down by** to view members. Find `cust_123` and confirm the request count and spend. A zero-cost request can still show requests and tokens.

Accounting runs in the background. If the request does not appear after accounting completes, check the date range and both headers. If a new organization or member is missing, check [Customer Management capacity limits](../customer_management/track-customer-spend.md#free-tier-limits).

## Track a flat end-user ID in an existing integration

If your integration uses legacy end-user tracking, send the same model request without the Customer Management headers and add `"user": "cust_123"` to the JSON body:

```json
{
  "model": "my-allowed-model",
  "user": "cust_123",
  "messages": [{"role": "user", "content": "Say hello."}]
}
```

Open **Logs** and filter by **End User** for `cust_123`. The spend log stores the request's `user` value as `end_user`. It does not change the verified employee's ID or create a Customer Management member. To view legacy totals, open **Usage > Customer Usage**.

## What's next?

- [Set budgets and read customer usage](../customer_management/track-customer-spend.md).
- [Move from legacy end-user tracking to Customer Management](../customers.md#moving-from-legacy-end-user-tracking).
