---
title: "Meteroid Usage Billing for LiteLLM AI Gateway"
sidebar_label: "Meteroid"
description: "Bill LiteLLM AI Gateway token usage in Meteroid per customer and token class, with idempotent batched events, and optionally refuse calls once a customer runs out of credit or reaches a plan limit."
---
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Meteroid

<SinceVersion v="1.113.0" />

LiteLLM can bill every successful call in [Meteroid](https://meteroid.com), an open source billing platform. Each call becomes one usage event per token class (input, output, cache read, cache write, reasoning) on the customer that made it. Events are batched in the background, and each one carries an id made from LiteLLM's call id and the call's start time, so a batch sent again after a timeout is billed once, and two calls sharing a call id are billed separately. Optionally, LiteLLM asks Meteroid before each call and refuses it when the customer is out of credit or over a limit of their plan.

## Overview

| Property | Details |
|----------|---------|
| Destination | Meteroid's event ingestion API, `POST /api/v2/events/ingest` |
| Events | One per token class with tokens, on the event code `METEROID_EVENT_CODE` |
| Idempotency | Event id `<litellm_call_id>:<start time in microseconds>:<token_class>` |
| Delivery | Batched, retried while Meteroid is unreachable, refused the key (`401`, `403`), rate limits (`429`) or answers `5xx` |
| Privacy | Usage metadata only. No prompt, completion, key or IP address leaves the gateway |

## Quick start

In Meteroid:

1. **AI models → Set up LLM billing** creates the `llm_tokens` metric and a price card with each provider's prices plus your markup, kept up to date as prices change. On the open source edition, create the metric yourself: code `llm_tokens`, a sum of the property `tokens`, priced by `model` and `token_class`.
2. Put the price card in a plan and subscribe your customers to it. Each customer's **alias** is the identity LiteLLM sends for it (see [Customer resolution](#customer-resolution)).
3. **Developers → API keys** creates the key LiteLLM sends.

<Tabs>
<TabItem value="sdk" label="SDK">

```python
import litellm
import os

os.environ["METEROID_API_KEY"] = "<your-meteroid-api-key>"
os.environ["METEROID_API_BASE"] = "https://api.meteroid.com"   # or your self-hosted instance
os.environ["METEROID_CUSTOMER_FROM"] = "end_user"   # your app is the caller: bill the user it names
os.environ["OPENAI_API_KEY"] = ""

litellm.callbacks = ["meteroid"]

response = litellm.completion(
    model="{{openai_small}}",
    messages=[{"role": "user", "content": "Hello"}],
    user="acme",  # the Meteroid customer's alias
)
```

</TabItem>
<TabItem value="proxy" label="PROXY">

```yaml
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY

litellm_settings:
  callbacks: ["meteroid"]
```

```bash
export METEROID_API_KEY="<your-meteroid-api-key>"
export METEROID_API_BASE="https://api.meteroid.com"   # or your self-hosted instance
litellm --config /path/to/config.yaml
```

Give the customer a team whose id is its Meteroid alias, and a key of that team:

```bash
curl http://localhost:4000/team/new \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"team_id": "acme", "team_alias": "Acme"}'

curl http://localhost:4000/key/generate \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"team_id": "acme"}'
```

Calls made with that key are billed to `acme`:

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $ACME_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "{{openai_large}}", "messages": [{"role": "user", "content": "Hello"}]}'
```

</TabItem>
</Tabs>

The events reach Meteroid within the flush interval and show on the usage and draft invoice of the customer whose alias is `acme`. A model group the catalog doesn't know, such as `fast`, is listed on the AI models page, where you map it to a catalog model.

Meteroid is also in the Admin UI's callback list, which asks for the API key, the API base, the event code and the customer identity sources. The callback rereads its settings at most every 30 seconds, so a key or base edited there applies without a restart. Added from the Admin UI, it also refuses calls once a check is set.

## Settings

Each setting can go in `litellm_settings.meteroid_params`, which wins, or in its environment variable. Secrets can be written as `os.environ/NAME`.

```yaml
litellm_settings:
  callbacks: ["meteroid"]
  meteroid_params:
    api_key: os.environ/METEROID_API_KEY
    api_base: https://api.meteroid.com
    customer_from: ["customer_org_alias", "team_id"]
    access_check: balance
```

| `meteroid_params` | Variable | Default | Description |
|-------------------|----------|---------|-------------|
| `api_key` | `METEROID_API_KEY` | required | The Meteroid API key. The callback refuses to start without it |
| `api_base` | `METEROID_API_BASE` | `https://api.meteroid.com` | Meteroid's REST API |
| `event_code` | `METEROID_EVENT_CODE` | `llm_tokens` | Event code of the events. If you change it, your Meteroid metric must read the same code, or nothing is billed |
| `customer_from` | `METEROID_CUSTOMER_FROM` | `customer_org_alias,team_id` | Ordered identity sources for the customer, see below. The variable is comma separated, the param a list |
| `batch_size` | `METEROID_BATCH_SIZE` | `100` | Events per request, at most 500. A full batch is sent at once |
| `flush_interval` | `METEROID_FLUSH_INTERVAL` | `5` | Seconds between flushes of a partial batch |
| `access_check` | `METEROID_ACCESS_CHECK` | `off` | What to check before each call: `off`, `balance`, `balance:<currency>` or `feature:<feature code>`. See [Refusing calls](#refusing-calls) |
| `access_timeout` | `METEROID_ACCESS_TIMEOUT` | `1` | Seconds to wait for Meteroid's answer |
| `access_fail_open` | `METEROID_ACCESS_FAIL_OPEN` | `false` | Whether calls go through while Meteroid cannot answer. Off, they are refused |

## Events

| Property | Value |
|----------|-------|
| `model` | The model group the client asked for, else the model |
| `provider` | LiteLLM's `custom_llm_provider` |
| `token_class` | `input`, `output`, `cache_read`, `cache_write` or `reasoning` |
| `tokens` | The count as text. Cache reads and writes are taken out of `input` and reasoning tokens out of `output`, so no token is counted twice |
| `request_id` | LiteLLM's call id |
| `cost_reported`, `cost_currency` | LiteLLM's computed cost of the call in USD, as plain decimal text, on the first event of the call only |
| `payer` | `metadata.payer` of the request, when set |

Events older than 23 hours when sent, after an outage, are sent with backfilling allowed. A batch Meteroid refuses with another `4xx` is dropped and logged. Events Meteroid rejects one by one, such as one naming an unknown customer, are logged and the rest of the batch is kept. The queue holds 50,000 events and drops the oldest unsent ones beyond that, never the batch being sent. Calls sent with `no-log` are billed too: only their logging is skipped. On LiteLLM Enterprise, callers can turn callbacks off with the `x-litellm-disable-callbacks` header, so set `allow_dynamic_callback_disabling: false` under `litellm_settings` to keep every call billed. Calls made with the synchronous SDK never wait on Meteroid: their events are batched and sent from a background thread, and what is still queued when the process exits is sent then.

## Customer resolution

The customer is the first identity found among `METEROID_CUSTOMER_FROM`, sent to Meteroid as the customer's alias. A call that carries none of them is not billed, and LiteLLM logs a warning.

By default, the customer is the customer organization, else the key's team id. A team's id can't be changed or taken by another team, unlike its alias, which whoever manages the team can set to another customer's alias. Set the id when you create the team, as above, or use the generated one as the customer's alias in Meteroid. `end_user` reads the request's `user` field, which any caller can set to another customer's alias: add it only when your own app is the only caller, as with the SDK. A customer organization named in the request headers comes from the caller too: if your customers call the proxy directly, map it from a signed claim instead (see [Customer identity from JWT claims](../proxy/customer_management/jwt-customer-identity.md)).

| Source | Identity |
|--------|----------|
| `customer_org_alias` | The customer organization alias of the key or the request headers |
| `customer_member_id` | The customer member id |
| `end_user` | The end user of the key, else the request's `user` field (`user=` of an SDK call) |
| `team_id`, `team_alias` | The key's team |
| `user_id` | The key's internal user |
| `key_alias` | The key's alias |

## Refusing calls

LiteLLM can ask Meteroid before each call whether the customer may make it, and refuse the call when not. Pick what to check with `METEROID_ACCESS_CHECK`:

| You bill | Set | A call is refused when |
|----------|-----|------------------------|
| Prepaid money, and want to stop at zero | `balance` | The customer's balance is used up |
| The same, in another currency than the customer's | `balance:EUR` | That currency's balance is used up |
| Plan limits, or plans priced in credits | `feature:<feature code>` | The customer has used up the plan's limit, or the credit paying for it |

Refusing calls needs Meteroid Cloud or Enterprise. In Meteroid, set the plan's **When credit runs out** (or one customer's wallet) to **Deny access**: with **Invoice the overage**, calls go on and the extra usage is invoiced.

For `feature:`, create a feature in Meteroid counted from the `llm_tokens` metric, for example `llm_access`, and **add it to every plan**, with a limit where you want one. A customer whose plan lacks the feature is refused. As with LiteLLM's own budgets, calls are refused once the limit is used up, not when the next call might go past it.

```bash
export METEROID_ACCESS_CHECK=feature:llm_access
```

The customer is found the same way as for billing. Customer metadata written in the request body is ignored. What the caller gets back:

| Meteroid's answer | Status | Message |
|-------------------|--------|---------|
| None asked: the call names no customer | `403` | `Meteroid: the call names no customer, looked at customer_org_alias, team_id` |
| Out of credit | `422` `budget_exceeded` | `Meteroid: the credit of acme is used up` |
| Plan limit used up | `422` `budget_exceeded` | `Meteroid: acme reached the limit of llm_access on its plan until 2027-01-01` |
| Feature not on the customer's plan | `403` | `Meteroid: llm_access is not on the plan of acme` |
| Unknown customer (or feature) | `403` | `Meteroid: no customer acme` |
| No answer in time, an error, or Meteroid can't decide | `503` | `Meteroid: the access of acme could not be checked`, or goes through with `METEROID_ACCESS_FAIL_OPEN=true` |

With a check on, every call must name a customer. The master key belongs to no team, so its calls are refused unless they name a customer organization: test with a team's key.

Used-up credit and limits are answered as [LiteLLM's own budgets](../proxy/error_reference.md) are, with `budget_exceeded_status_code` if you set it. Each answer is reused for one second per customer, except one Meteroid marks as close to the limit. Usage reaches Meteroid within seconds, so a burst of calls, or one long call, can go slightly past zero or past the limit.

To block customers in your own app instead, leave `METEROID_ACCESS_CHECK` off and use Meteroid's webhooks: `wallet.depleted` and `wallet.recovered` when a balance reaches zero and comes back, and `entitlement.limit_reached` for limits.
