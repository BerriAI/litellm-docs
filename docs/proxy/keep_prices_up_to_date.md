---
title: Keep Model Prices Up to Date
description: The recommended setup for keeping LiteLLM model prices current, with scheduled cost map reloads, change feeds, verification, and overrides for prices the map does not have yet.
keywords: [up to date prices, model prices, reload price data, model cost map, pricing updates, sync models github, auto sync new models, day-0 models]
---

# Keep Model Prices Up to Date

{/* keep-version-note */}

LiteLLM prices every request from its [model cost map](./model_cost_map), which is maintained on GitHub and changes whenever providers ship models or change rates. A proxy only knows the copy it last loaded, so a long-running proxy bills at old prices unless it reloads. This page is the recommended setup and points to the page that covers each piece in depth.

## The recommended setup

Leave the cost map source at its default, schedule a periodic reload, subscribe to the change feed for the models you run, and correct individual prices with per-deployment overrides instead of forking the map. Most deployments need nothing else.

The default source already gives you current prices at startup: every LiteLLM process fetches `model_prices_and_context_window.json` from the `main` branch of BerriAI/litellm when it starts, and uses the copy bundled with the installed package only if that fetch fails or fails validation. Upgrading LiteLLM is therefore not required to get a new price. What the default does not do is refresh a running proxy, so schedule that once:

```bash
curl -X POST "http://localhost:4000/schedule/model_cost_map_reload?hours=6" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

The schedule is stored in the proxy database, so it survives restarts and applies to every replica. Six hours is a reasonable interval; a shorter one costs a single small HTTP request per reload. To pull a change immediately, for example right after a provider announcement, call `POST /reload/model_cost_map` or use the **Price Data Reload** tab under **Models + Endpoints** in the Admin UI, where an admin can also set or cancel the schedule. The same reload also brings in context windows and capabilities for models released since the proxy started, so a day-0 model becomes usable without a restart.

A reload that fails leaves the map that is already loaded in place and tries again at the next interval, so a GitHub outage does not move a running proxy back to older prices. Only the startup fetch falls back to the bundled copy.

### Reload endpoints

All of these require an admin role or the master key. The `POST` and `DELETE` endpoints also require a connected proxy database and return HTTP `500` without one; a proxy with no database picks up a new map only when it restarts. The two `GET` endpoints work without a database.

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/reload/model_cost_map` | POST | Reload now |
| `/schedule/model_cost_map_reload?hours={hours}` | POST | Schedule a periodic reload |
| `/schedule/model_cost_map_reload` | DELETE | Cancel the schedule |
| `/schedule/model_cost_map_reload/status` | GET | Whether a schedule is set, and when it last ran |
| `/model/cost_map/source` | GET | Where the loaded map came from and which revision it is |

Two environment variables apply to the startup fetch and to every reload. `LITELLM_MODEL_COST_MAP_URL` changes the file the proxy fetches, and `LITELLM_LOCAL_MODEL_COST_MAP=True` disables the remote fetch so the bundled copy is always used. Both are covered under [When the map does not have the price you need](#when-the-map-does-not-have-the-price-you-need).

## Check which prices a proxy is running

`GET /model/cost_map/source` reports where the loaded map came from, when it was loaded, and which revision of the file it is:

```bash
curl -s http://localhost:4000/model/cost_map/source \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

```json
{
  "source": "remote",
  "url": "https://raw.githubusercontent.com/BerriAI/litellm/main/model_prices_and_context_window.json",
  "is_env_forced": false,
  "fallback_reason": null,
  "loaded_at": "2026-12-17T02:49:04.839070+00:00",
  "source_revision": "cb22c37d65d65a746182c1d134b9ba839525e75d",
  "etag": "W/\"a503143305cc2696996c88dbbd3fbfad726249765682b966ef3b41b8a6b62f65\"",
  "model_count": 7586
}
```

Alert on `source` being anything other than `remote`, or on `fallback_reason` being set: both mean the proxy started on the bundled copy, whose prices are as old as the installed release. Call the endpoint a few times through your load balancer to confirm every replica reports the same `source_revision`. `GET /schedule/model_cost_map_reload/status` shows whether a schedule is set and when it last ran, and the Admin UI shows the same values on the **Price Data Reload** tab under **Models + Endpoints**. To read the price LiteLLM holds for one deployment, call `GET /model/info` and look at `input_cost_per_token` and `output_cost_per_token` in its `model_info`.

### Compare the loaded revision with `main`

`source_revision` is the git blob id of the bytes the proxy parsed, the same id `git rev-parse <commit>:model_prices_and_context_window.json` prints in a litellm checkout. It is also returned by `POST /reload/model_cost_map` and `GET /schedule/model_cost_map_reload/status`. Two proxies that report the same value serve byte-identical maps, whatever URL each fetched from.

To check a proxy against `main`, run `git rev-parse origin/main:model_prices_and_context_window.json`; a match means the proxy is on the current file. Without a checkout, `gh api 'repos/BerriAI/litellm/contents/model_prices_and_context_window.json?ref=main' --jq .sha` prints the id `main` serves right now. To see when `main` shipped the revision a proxy is on, run `git log --first-parent --find-object=<source_revision> --format='%h %cs %s' origin/main -- model_prices_and_context_window.json`. The older line is the merge that shipped it and the newer line, when there is one, is the merge that replaced it. `--first-parent` matters because most revisions reach `main` through merges from `litellm_internal_staging`, which plain `git log` leaves out.

`etag` is the value GitHub served for the fetch. It is `null` when the map came from the bundled copy, and `source_revision` is then the bundled file's id. Nothing is stamped into the JSON itself, so the file has no `_metadata` entry and no `generated_at`.

## Hear about price changes

Reloading applies changes; it does not tell you they happened. [models.litellm.ai](https://models.litellm.ai/) publishes RSS feeds of new models, price changes, and deprecations that can be filtered to the providers and models you run and delivered to a Slack channel or any RSS reader. Subscribe the channel that owns your budgets so a price increase on a model you route to is seen the day it lands. See [Subscribe to Model and Price Updates](./model_updates_feed).

## When the map does not have the price you need

The map can be missing a model that launched today, can lag a provider's price change, or can simply not apply to you because you pay a negotiated rate. Pick the narrowest fix that covers the case.

| Situation | What to do | Details |
|---|---|---|
| One or a few deployments need a different price (negotiated rate, regional variant, model not in the map yet) | Set the price on the deployment in `model_info` or `litellm_params` | [Custom LLM Pricing](./custom_pricing) |
| An Azure or other deployment name does not identify the underlying model | Set `base_model` so the deployment uses the map entry for that model and keeps receiving its updates | [Custom LLM Pricing](./custom_pricing#set-base_model-for-cost-tracking-eg-azure-deployments) |
| SDK usage without the proxy | Call `litellm.register_model()` at startup | [Token usage and cost](../completion/token_usage#9-register_model) |
| The proxy cannot reach GitHub | Mirror the upstream file to a URL, S3, or GCS location it can reach and set `LITELLM_MODEL_COST_MAP_URL` | [Custom Model Cost Map](./custom_model_cost_map#air-gapped-and-egress-restricted-deployments) |
| Corrections span so many models that per-deployment config is unmaintainable | Host your own full copy of the map | [Custom Model Cost Map](./custom_model_cost_map#option-2-serve-your-own-cost-map) |

Per-deployment prices are the default recommendation because they survive every reload and upstream update, and need no hosting. Keep in mind that an overridden deployment no longer follows upstream changes for the fields you set, so review overrides when the provider changes its rates. [Custom LLM Pricing](./custom_pricing) explains how a deployment price, a provider-reported cost, and the map interact when more than one applies to a request.

A custom map replaces the whole pricing database. From then on, prices only move when you update your copy, so automate a regular sync from upstream and monitor `/model/cost_map/source`, because a failed fetch of your URL at startup silently puts the proxy on the bundled copy and drops your corrections. Setting `LITELLM_LOCAL_MODEL_COST_MAP=True` goes further and disables remote fetching entirely: prices then change only when you upgrade LiteLLM. Use it only for fully air-gapped deployments, and upgrade on a regular cadence.

If the upstream price is wrong or missing, also fix it at the source so the override can be removed. Open a pull request against [`model_prices_and_context_window.json`](https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json) following [Add Model Pricing & Context Window](../provider_registration/add_model_pricing), with a link to the provider's pricing page. Once it reaches `main`, every proxy on the default source picks it up at its next reload.

## Price changes announced in advance

When a provider announces a price that takes effect on a future date, the map entry carries it as `scheduled_pricing`, and LiteLLM switches to the new rate at that time without a reload landing at exactly the right moment. A proxy still has to have loaded a map that contains the schedule, which is one more reason to keep the periodic reload on. The same field works in a custom map and in `register_model()`; see [Scheduled pricing](../provider_registration/add_model_pricing#scheduled-pricing).

## Troubleshooting

If a model or price you expect is still missing after a reload, the usual cause is that the entry has not reached `main` yet or that replicas hold different revisions. [Model missing after Reload Price Data](../troubleshoot/missing_model) walks through both. For a request that was billed `$0` or at an unexpected rate, see [When a request costs $0](./model_cost_map#when-a-request-costs-0).
