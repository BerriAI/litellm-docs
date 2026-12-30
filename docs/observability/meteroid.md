---
title: "Meteroid Usage Billing for LiteLLM AI Gateway"
sidebar_label: "Meteroid"
description: "Bill LiteLLM AI Gateway usage in Meteroid per customer, by token class, unit and pricing tier, with idempotent batched calls, and optionally refuse calls once a customer runs out of credit or reaches a plan limit."
---
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Meteroid

<SinceVersion v="1.116.0" />

LiteLLM can bill every successful call in [Meteroid](https://meteroid.com), an open source billing platform. LiteLLM sends the usage of each call, and Meteroid bills it on the customer that made it: one usage event per token class (input, output, cache read and write, reasoning, audio, image, video), one per unit for a model priced by the unit (seconds transcribed, images generated, web searches), and one with the cost no catalog rate covers. Calls are batched in the background, and each event's id is made from LiteLLM's call id and the call's start time, so a batch sent again after a timeout is billed once, and two calls sharing a call id are billed separately. Optionally, LiteLLM asks Meteroid before each call and refuses it when the customer is out of credit or over a limit of their plan.

## Overview

| Property | Details |
|----------|---------|
| Destination | Meteroid's LiteLLM endpoint, `POST /api/v2/events/litellm` |
| Events | Per call: `llm_tokens` per token class, `llm_units` per unit, `llm_cost` for the cost beyond them. See [Events](#events) |
| Idempotency | Event id `<litellm_call_id>:<start time in microseconds>:<token_class>`, `…:unit:<unit>` or `…:cost` |
| Delivery | Batched, retried while Meteroid is unreachable, refused the key (`401`, `403`), rate limits (`429`) or answers `5xx` |
| Privacy | Usage metadata, and only the identities `METEROID_CUSTOMER_FROM` names. No prompt, completion, key or IP address leaves the gateway |

## Quick start

Billing needs Meteroid Cloud or licensed Enterprise with AI Monetization enabled. The open-source edition has no LiteLLM endpoint and answers 404, and an account without AI Monetization answers 403 `feature_not_available`.

In Meteroid:

1. **Settings → AI** turns on the AI module, which receives LiteLLM's calls.
2. **Settings → AI → Set up LLM billing** creates the metrics `llm_tokens`, `llm_units` and `llm_cost`, with price cards holding each provider's prices plus your markup, kept up to date as prices change.
3. Put the price cards in a plan and subscribe your customers to it. Each customer's **alias** is the identity LiteLLM sends for it (see [Customer resolution](#customer-resolution)).
4. **Developers → API keys** creates the key LiteLLM sends.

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

Each setting can go in `litellm_settings.meteroid_params`, which wins, or in its environment variable. Secrets can be written as `os.environ/NAME`. A setting of the wrong type or an unknown key stops the proxy at startup.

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
| `api_key` | `METEROID_API_KEY` | required | The Meteroid API key. The proxy refuses to start without it |
| `api_base` | `METEROID_API_BASE` | `https://api.meteroid.com` | Meteroid's REST API |
| `event_code` | `METEROID_EVENT_CODE` | `llm_tokens` | Event code of the token events. If you change it, your Meteroid metric must read the same code, or tokens are not billed |
| `customer_from` | `METEROID_CUSTOMER_FROM` | `customer_org_alias,team_id` | Ordered identity sources for the customer, see below. The variable is comma separated, the param a list. An unknown source stops the proxy at startup |
| `batch_size` | `METEROID_BATCH_SIZE` | `100` | Calls per request, at most 100. A full batch is sent at once |
| `flush_interval` | `METEROID_FLUSH_INTERVAL` | `5` | Seconds between flushes of a partial batch |
| `access_check` | `METEROID_ACCESS_CHECK` | `off` | What to check before each call: `off`, `balance`, `balance:<currency>` or `feature:<feature code>`. Any other value stops the proxy at startup. Proxy only. See [Refusing calls](#refusing-calls) |
| `access_timeout` | `METEROID_ACCESS_TIMEOUT` | `1` | Seconds to wait for Meteroid's answer |
| `access_fail_open` | `METEROID_ACCESS_FAIL_OPEN` | `false` | Whether calls go through while Meteroid cannot answer. Off, they are refused |

## Events

Meteroid turns each call into events on its customer:

| Event code | One per | Properties |
|------------|---------|------------|
| `llm_tokens`, or `METEROID_EVENT_CODE` | Token class with tokens | `token_class`: `input`, `output`, `cache_read`, `cache_write`, `reasoning`, `audio_input`, `audio_output`, `image_input`, `image_output` or `video_input`. `tokens`: the count as text |
| `llm_units` | Unit the model is priced by | `unit`, such as `input_second` for a transcription. `quantity` |
| `llm_cost` | Call costing more than its tokens and units at the catalog's rates | `cost_class`: `transcription`, `speech`, `image`, `video`, `ocr`, `search` or `other`. `cost`: the rest, in USD |

Cache reads and writes, audio, image and video tokens are taken out of `input`, and reasoning, audio and image tokens out of `output`, so no token is counted twice. Every event of a call also carries:

| Property | Value |
|----------|-------|
| `model` | The model group the client asked for, else the model |
| `provider` | LiteLLM's `custom_llm_provider` |
| `pricing_tier` | The provider's service tier, such as `priority` or `flex`, when not the standard one |
| `request_id` | LiteLLM's call id |
| `cost_reported`, `cost_currency` | LiteLLM's computed cost of the call in USD, as plain decimal text, on the first event of the call only |
| `payer` | `metadata.payer` of the request, when set. Any caller can set it, so it labels the call and never decides who is billed |

A call LiteLLM answers from its own cache is not billed: the provider charged nothing for it. Nor is reading back a stored response, whose create was billed. On a proxy without a database, each read of a finished background response is billed, so reading it twice bills it twice. While Meteroid can't take calls, such as with its AI module off, they wait in the queue and LiteLLM logs one warning until they go through. A batch Meteroid refuses with another `4xx` is dropped and logged. Calls Meteroid rejects one by one, such as one naming an unknown customer, are logged with Meteroid's reason, and the rest of the batch is kept. The queue holds 50,000 calls and drops the oldest unsent ones beyond that, never the batch being sent. Calls sent with `no-log` are billed too: only their logging is skipped. A caller's `x-litellm-disable-callbacks` header can't turn billing off, while a key's disabled callbacks can. Calls made with the synchronous SDK never wait on Meteroid: their usage is batched and sent from a background thread, and what is still queued when the process exits is sent then.

## Customer resolution

The customer is the first identity found among `METEROID_CUSTOMER_FROM`, which Meteroid reads as the customer's alias. Only these identities are sent with the call. A call that carries none of them is not billed, and LiteLLM logs Meteroid's reason.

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

The LiteLLM proxy can ask Meteroid before each call whether the customer may make it, and refuse the call when not. The check runs in the proxy only: calls made with the SDK are billed but not checked. Pick what to check with `METEROID_ACCESS_CHECK`:

| You bill | Set | A call is refused when |
|----------|-----|------------------------|
| Prepaid money, and want to stop at zero | `balance` | The customer's balance is used up |
| The same, in another currency than the customer's | `balance:EUR` | That currency's balance is used up |
| Plan limits, or plans priced in credits | `feature:<feature code>` | The customer has used up the plan's limit, or the credit paying for it |

In Meteroid, set the plan's **When credit runs out** (or one customer's wallet) to **Deny access**: with **Invoice the overage**, calls go on and the extra usage is invoiced.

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

Managing batches and files, and reading stored responses, spend nothing and are never refused, so a customer out of credit can still cancel a running batch. With a check on, every other call must name a customer. The master key belongs to no team, so its calls are refused unless they name a customer organization: test with a team's key.

Used-up credit and limits are answered as [LiteLLM's own budgets](../proxy/error_reference.md) are, with `budget_exceeded_status_code` if you set it. Each answer is reused for one second per customer, except one Meteroid marks as close to the limit. Usage reaches Meteroid within seconds, so a burst of calls, or one long call, can go slightly past zero or past the limit.

To block customers in your own app instead, leave `METEROID_ACCESS_CHECK` off and use Meteroid's webhooks: `wallet.depleted` and `wallet.recovered` when a balance reaches zero and comes back, and `entitlement.limit_reached` for limits.
