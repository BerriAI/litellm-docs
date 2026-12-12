---
title: Agent Spend Tracking for Customers
sidebar_label: For customers
description: Attribute an agent's model spend to external customers and verify usage in the LiteLLM Customer Management portal.
---

<SinceVersion v="1.114.0" />

Use this guide to track model spend when an Okta agent makes a request for an external customer. Use **Customer Management** to view a member's total usage. Use **Spend Logs** to confirm which customer LiteLLM charged for one request.

For a signed-in employee's identity, see [Track employee spend](./spend_tracking_internal_users.md). A delegated request can record both the employee and the customer. For older integrations that use only a `user` field, see [Track a flat end-user ID](#track-a-flat-end-user-id-in-an-existing-integration).

## Before you begin

- [Connect your agent to Okta](./okta_setup.md) and confirm that a test model request succeeds. Use an Okta access token for that agent.
- Have `curl`, the gateway URL, and the agent's Okta access token available. Set `LITELLM_BASE_URL` and `OKTA_ACCESS_TOKEN` in your shell.
- Open `http://localhost:4000/ui` as a proxy admin, using your gateway's address. Confirm you can open **Logs** and **Customer Management > Customers**.
- Confirm that your gateway uses the default header names shown below. Leave all three `customer_*_jwt_field` settings unset, both globally and in every issuer configuration, to use this header example. If your deployment maps a customer claim, LiteLLM ignores the customer headers even if that claim is absent. Follow [Track customers from JWT claims](../customer_management/jwt-customer-identity.md) for that setup.
- [Register a customer organization and member](../customer_management/track-customer-spend.md#2-import-a-customer), or confirm that your app or gateway allows automatic customer registration. This guide uses the linked example's `Acme` organization and `acme-alice` member. If you register different values, use them in the request and both verification steps.

## Send a model request for a customer

Have your backend choose the customer organization alias and member ID from the authenticated customer session. Send them as headers on the agent's model request:

```bash
curl --include --fail-with-body "$LITELLM_BASE_URL/v1/chat/completions" \
  --header "Authorization: Bearer $OKTA_ACCESS_TOKEN" \
  --header "Content-Type: application/json" \
  --header "x-litellm-customer-org-alias: Acme" \
  --header "x-litellm-customer-member-id: acme-alice" \
  --data '{
    "model": "my-allowed-model",
    "messages": [{"role": "user", "content": "Say hello."}]
  }'
```

where:

- `LITELLM_BASE_URL` is the gateway root URL, such as `http://localhost:4000`.
- `OKTA_ACCESS_TOKEN` is the agent's Okta access token from [Get a Token](./okta_setup.md#get-a-token).
- `Acme` is the customer organization alias.
- `acme-alice` is the customer member ID.
- `my-allowed-model` is a model alias the agent can call.

Expect HTTP `200` with a non-empty `choices` array. Copy the `x-litellm-call-id` response header. The `200` confirms the model responded. It does not confirm who was charged.

If LiteLLM returns HTTP `403` with `Unknown customer`, check that the alias and member ID match a registered customer or allow automatic customer registration.

## Verify customer attribution in Spend Logs

In the Admin UI, open `/ui/logs/?log_id=<CALL_ID>` on your gateway. Replace `CALL_ID` with the copied call ID. In the request details, confirm **Customer** shows the `Acme` organization and member `acme-alice`. For the raw fields, [query the Spend Logs API by call ID](../customer_management/track-customer-spend.md#7-debug-a-request-in-spend-logs) and check:

| Field | Expected value |
| --- | --- |
| `metadata.user_api_key_customer_org_alias` | `Acme` |
| `metadata.user_api_key_customer_member_id` | `acme-alice` |

If the log shows the wrong customer or no customer, check the header names and values your backend sent. Then confirm that the JWT configuration leaves the customer claim mappings unset.

## Check member usage in the Customer Management portal

To check aggregate usage for the member:

1. Open **Customer Management > Customers** in the Admin UI.
2. Select **Acme** and use **Select Time Range** to include the request.
3. Under **Top customer members**, select **Alice**. The table shows the member ID `acme-alice` below the name. If you registered the member without an alias, select `acme-alice` instead. Check the request count and spend. A zero-cost request can still show requests and tokens.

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

where:

- `my-allowed-model` is a model alias the agent can call.
- `cust_123` is the end-user ID your existing integration tracks.

Open **Logs** and filter by **End User** for `cust_123`. The spend log stores the request's `user` value as `end_user`. It does not change the verified employee's ID or create a Customer Management member. To view legacy totals, open **Usage > Customer Usage**.

## What's next?

- [Set budgets and read customer usage](../customer_management/track-customer-spend.md).
- [Move from legacy end-user tracking to Customer Management](../customers.md#moving-from-legacy-end-user-tracking).
