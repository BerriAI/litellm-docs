import Image from '@theme/IdealImage';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Budgets for organizations, teams, users, and keys

This page sets dollar budgets on the whole proxy, an organization, a team, a team member, an internal user, and a virtual key, plus per-model budgets and agent session budgets. [Budgets](./budgets.md) explains how every budget scope fits together, and [budget precedence](./access_management/inheritance.md#budgets) lists which caps apply to each kind of request. Rate limits (`tpm_limit`, `rpm_limit`, `max_parallel_requests`) are on [Rate limits](./rate_limits.md).

Customer budgets, for the people or accounts your application serves, are on [Customers](./customers.md). The legacy APIs that read a customer ID from the request's `user` field are on [Legacy end users](./legacy_end_users.md). A customer is not an internal user and its budget does not cap the employee who authenticates to the proxy.

## Defaults and scope settings {#defaults-and-scope-settings}

These settings decide the personal budget new accounts get and whether that budget applies to team traffic.

| Setting | Block | What it does |
| --- | --- | --- |
| `max_internal_user_budget` | `litellm_settings` | Default personal `max_budget` when an account gets the `internal_user` role through `/user/new`, Admin UI or `lite login` sign-in, or a role update, and the request sets no budget. Other existing accounts keep their budget, so change them with `/user/update`. |
| `internal_user_budget_duration` | `litellm_settings` | Default reset period for those accounts, for example `"1mo"`. |
| `default_internal_user_params` | `litellm_settings` | Defaults such as `max_budget` and `budget_duration` for users LiteLLM creates. Users that JWT auth creates with `user_id_upsert` read only this setting, and its `max_budget` wins when both are set. See [Private network or no SCIM](./identity_provisioning.md#no-scim). |
| `apply_user_budget_to_team_keys` | `general_settings` | When `true`, a user's personal `max_budget` also applies to requests made with team-scoped keys. By default a team-scoped key is governed by the key, team, and team member budgets, and the owner's personal cap is skipped. |

```yaml
litellm_settings:
  max_internal_user_budget: 120
  internal_user_budget_duration: "1mo"

general_settings:
  apply_user_budget_to_team_keys: true
```

See [Set default budget for ALL internal users](#set-default-budget-for-all-internal-users) for a worked example, and [Tiered SSO budgets](./identity_provisioning.md#tiered-sso-budgets) for per-tier allowances without SCIM.

:::warning[Budgets require a database]

Every budget on this page is enforced against spend read from the database, so none of them cap anything on a [DB-less deployment](./docker_quick_start.md#running-without-a-database). `litellm_settings.max_budget` fails open there rather than erroring: the proxy's global spend is only loaded when a database client exists, and with no total to compare against, the global budget check is skipped and requests keep being served past the limit. A warning is logged once at startup when a budget is set with no database connected, but nothing blocks at request time. Key, team, and user budgets are unavailable for the same reason, since virtual keys cannot be resolved without a database (`No connected db.`). Run with a database if a budget is part of how you bound spend.

:::

## Set Budgets

### Global Proxy

Apply a budget across all calls on the proxy.

**Step 1. Modify config.yaml**

```yaml
general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY

litellm_settings:
  # other litellm settings
  max_budget: 0 # (float) sets max budget as $0 USD
  budget_duration: 30d # (str) frequency of reset - You can set duration as seconds ("30s"), minutes ("30m"), hours ("30h"), days ("30d").
```

**Step 2. Start proxy**

```bash
litellm /path/to/config.yaml
```

**Step 3. Send test call**

```bash
curl --location 'http://0.0.0.0:4000/chat/completions' \
    --header "Authorization: Bearer $LITELLM_API_KEY" \
    --header 'Content-Type: application/json' \
    --data '{
    "model": "{{openai_small}}",
    "messages": [
        {
        "role": "user",
        "content": "what llm are you"
        }
    ]
}'
```

### Organization {#organization}

<EnterpriseFeature feature="An organization budget" />

Set a shared budget for every team in an organization. A request draws on it when its key carries the organization's `organization_id` or when the key's team belongs to the organization, since a team's keys inherit the team's organization even when the key sets none. The organization cap is checked on top of each team's and key's own budget, so a team with budget left is still blocked once its organization runs out.

#### Add budgets to organizations

Only a proxy admin can create an organization. Set `max_budget` (USD) and `budget_duration` when you create it, or pass `budget_id` to attach a budget you created with `/budget/new`. Without `budget_duration` the budget never resets. Only a proxy admin can change the budget later, with `/organization/update` or in the Admin UI. An organization admin who tries gets a `401` error.

<Tabs>
<TabItem value="api" label="API">

```shell
curl -X POST 'http://0.0.0.0:4000/organization/new' \
     -H "Authorization: Bearer $LITELLM_API_KEY" \
     -H 'Content-Type: application/json' \
     -d '{
            "organization_alias": "research",
            "max_budget": 1000,
            "budget_duration": "1mo"
        }'
```

Add a team to the organization by passing the `organization_id` from the response when you create the team:

```shell
curl -X POST 'http://0.0.0.0:4000/team/new' \
     -H "Authorization: Bearer $LITELLM_API_KEY" \
     -H 'Content-Type: application/json' \
     -d '{
            "team_alias": "research-agents",
            "organization_id": "<organization_id>",
            "max_budget": 250
        }'
```

Change the organization's budget with `/organization/update`:

```shell
curl -X PATCH 'http://0.0.0.0:4000/organization/update' \
     -H "Authorization: Bearer $LITELLM_API_KEY" \
     -H 'Content-Type: application/json' \
     -d '{
            "organization_id": "<organization_id>",
            "max_budget": 1500
        }'
```

[**See the API reference**](https://docs.litellm.ai/api-reference/#tag/organization~20management/new_organization_organization_new_post)

</TabItem>
<TabItem value="ui" label="Admin UI">

Open **Organizations** in the left navigation and select **+ Create New Organization**. In **Create Organization**, enter the **Organization Name**, set **Max Budget (USD)**, and pick a **Reset Budget** period of daily, weekly or monthly, or **No reset**.

To change the budget, open the organization, go to its **Settings** tab, select **Edit Settings**, update **Max Budget (USD)** or **Reset Budget**, and select **Save Changes**. The **Overview** tab shows the organization's **Budget Status**.

</TabItem>
</Tabs>

Once the organization's spend reaches `max_budget`, requests from every team and key in it fail with a `budget_exceeded` error that names `Organization=<organization_id>`. The status is `422` unless you set `budget_exceeded_status_code`. If [alerting](./alerting.md) is configured, LiteLLM also sends an organization budget alert.

#### Team budgets inside an organization

A team's `max_budget` cannot be set higher than its organization's. `/team/new` and `/team/update` reject a higher value with a `400` error, `Team max_budget (...) exceeds organization's max_budget (...)`. LiteLLM does not compare the sum of the teams' budgets with the organization's, so several teams can each be allowed the organization's full amount, and the organization cap is what limits their combined spend.

#### Check organization spend

`GET /organization/info?organization_id=<organization_id>` returns the organization's `spend` and its `litellm_budget_table`, which holds `max_budget`, `budget_duration` and `budget_reset_at`. Proxy admins and admins of the organization can call it.

#### What organization budgets do not cover

An organization cap limits total spend only. LiteLLM does not enforce `model_max_budget` on an organization or send soft budget alerts for it, so set [per-model budgets](./budgets.md#per-model-budgets) on teams or keys instead. A per-person allowance set with `max_budget_in_organization` on `/organization/member_update` is tracked but never blocks requests, so use [team member budgets](#team-members) to cap one person.

### Team

Set a shared budget for all requests scoped to a team. Every key with that `team_id` draws on it. To cap one person's spend within that shared budget, set a [team member budget](#team-members). To cap spend for a specific coding tool across a team or for one member, set [per AI tool limits](./ai_tool_budgets.md).

#### Add budgets to teams

Set `max_budget` (USD) and `budget_duration` (how often spend resets) when you create the team, or later with `/team/update`. Without `budget_duration` the budget never resets. Durations take seconds (`"30s"`), minutes (`"30m"`), hours (`"1h"`), days (`"30d"`), weeks (`"1w"`), or months (`"1mo"`).

<Tabs>
<TabItem value="api" label="API">

```shell
curl -X POST 'http://0.0.0.0:4000/team/new' \
     -H "Authorization: Bearer $LITELLM_API_KEY" \
     -H 'Content-Type: application/json' \
     -d '{
            "team_alias": "QA Prod Bot",
            "max_budget": 0.000000001,
            "budget_duration": "1d"
        }'
```

Response

```json
{
 "team_alias": "QA Prod Bot",
 "team_id": "de35b29e-6ca8-4f47-b804-2b79d07aa99a",
 "max_budget": 1e-09,
 "budget_duration": "1d",
 "budget_reset_at": "2024-06-14T22:48:36.594000Z"
}
```

[**See the API reference**](https://docs.litellm.ai/api-reference/#tag/team~20management/new_team_team_new_post)

</TabItem>
<TabItem value="ui" label="Admin UI">

<Image img={require('../../img/create_team_gif_good.gif')} />

</TabItem>
</Tabs>

Create a key for the team so its requests draw on the team budget:

```shell
curl -X POST 'http://0.0.0.0:4000/key/generate' \
     -H "Authorization: Bearer $LITELLM_API_KEY" \
     -H 'Content-Type: application/json' \
     -d '{"team_id": "de35b29e-6ca8-4f47-b804-2b79d07aa99a"}'
```

Once the team's spend reaches `max_budget`, requests made with any of its keys fail with a `budget_exceeded` error. The status is `422` by default. Set `budget_exceeded_status_code: 429` under `litellm_settings` to return `429` instead.

```json
{
 "error": {
   "message": "Budget has been exceeded! Team=de35b29e-6ca8-4f47-b804-2b79d07aa99a Current cost: 3.5e-06, Max budget: 1e-09",
   "type": "budget_exceeded",
   "param": null,
   "code": "422"
 }
}
```

#### Default budget for new teams {#default-budget-for-new-teams}

`litellm_settings.default_team_params` gives every new team a `max_budget` and `budget_duration` when the create request does not set them. It applies to teams created with `/team/new`, to teams that JWT auth creates on first use with `team_id_upsert: true`, and to teams created from SSO or SCIM groups.

```yaml
general_settings:
  enable_jwt_auth: true
  litellm_jwtauth:
    team_id_jwt_field: "team_id"
    team_id_upsert: true

litellm_settings:
  default_team_params:
    max_budget: 100
    budget_duration: "30d"
```

The older `default_team_settings` list still supplies a default `max_budget` from its first entry when `default_team_params` does not set one.

#### Prometheus metrics for `remaining_budget`

With the [Prometheus](./prometheus.md) callback enabled, the proxy reports each team's remaining budget, maximum budget, and hours until the next reset as `litellm_remaining_team_budget_metric`, `litellm_team_max_budget_metric`, and `litellm_team_budget_remaining_hours_metric`, labelled with `team` and `team_alias`. See [Team budget metrics](./prometheus.md#team---budget).

```yaml
litellm_settings:
  callbacks: ["prometheus"]
```

```shell
litellm_remaining_team_budget_metric{team="de35b29e-6ca8-4f47-b804-2b79d07aa99a",team_alias="QA Prod Bot"} 9.699999999999992e-06
```

### Team Members

Set a default allowance for each member with `team_member_budget` on the team, and its reset period with `team_member_budget_duration`. Set `max_budget_in_team` on an individual membership to replace that member's default. Neither setting changes the team's shared cap, so a member can still be blocked when the team runs out.

#### Set team member budgets in the Admin UI

To give every member of a team the same allowance:

1. Go to **Teams** and open the team.
2. Open the **Member Defaults** tab and click **Edit Defaults**.
3. Enter **Default Budget (USD)** and pick a **Default Budget Duration**, then click **Save Changes**.

You can also set **Team Member Budget (USD)** under **Additional Settings** when you create the team.

To give one member a different budget:

1. Open the team's **Members** tab.
2. In the member's row, click **Edit member** in the **Actions** column.
3. In the **Edit Member** dialog, set **Team Member Budget (USD)** and, if it should reset, **Budget Reset Period**. To add a time-limited increase, fill in **Temporary Budget Increase (USD)** and **Temporary Budget Expiry (UTC)**.
4. Click **Save Changes**.

The **Team Member Budget (USD)** column shows whether each member follows the **Team default** or has a **Custom** budget. Click **Use team default** next to a custom budget, then confirm, to put that member back on the team default. Their spend is kept.

#### Set team member budgets with the API

**Step 1. Create a user** with `user_id=ishaan`.

```shell
curl --location 'http://0.0.0.0:4000/user/new' \
    --header "Authorization: Bearer $LITELLM_API_KEY" \
    --header 'Content-Type: application/json' \
    --data '{
        "user_id": "ishaan"
}'
```

**Step 2. Add the user to an existing team with `max_budget_in_team`.** To give every member the same default instead, set `team_member_budget` and `team_member_budget_duration` on `/team/new` or `/team/update`.

```shell
curl -X POST 'http://0.0.0.0:4000/team/member_add' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-H 'Content-Type: application/json' \
-d '{"team_id": "e8d1460f-846c-45d7-9b43-55f3cc52ac32", "max_budget_in_team": 0.000000000001, "member": {"role": "user", "user_id": "ishaan"}}'
```

**Step 3. Create a key for the team member** with the same `user_id` and the team's `team_id`.

```shell
curl --location 'http://0.0.0.0:4000/key/generate' \
    --header "Authorization: Bearer $LITELLM_API_KEY" \
    --header 'Content-Type: application/json' \
    --data '{
        "user_id": "ishaan",
        "team_id": "e8d1460f-846c-45d7-9b43-55f3cc52ac32"
}'
```

**Step 4. Make `/chat/completions` requests with that key.** After the member's spend in the team crosses `max_budget_in_team`, requests fail with a `budget_exceeded` error whose message names the member and the team, for example `Budget has been exceeded! User=ishaan in Team=e8d1460f-846c-45d7-9b43-55f3cc52ac32 ...`.

```shell
curl --location 'http://localhost:4000/chat/completions' \
    --header 'Authorization: Bearer <key-from-step-3>' \
    --header 'Content-Type: application/json' \
    --data '{
    "model": "llama3",
    "messages": [
        {
        "role": "user",
        "content": "tes4"
        }
    ]
}'
```

#### Update a team member's budget

Update `max_budget_in_team` for an existing team member with `/team/member_update`. The new budget takes effect on the member's next request.

This gives the member their own budget. It no longer follows the team's `team_member_budget` default, and later `/team/update` changes to that default leave this member untouched. To change the budget for every member still on the default, update `team_member_budget` on `/team/update` instead.

```shell
curl -X POST 'http://0.0.0.0:4000/team/member_update' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-H 'Content-Type: application/json' \
-d '{"team_id": "e8d1460f-846c-45d7-9b43-55f3cc52ac32", "user_id": "ishaan", "max_budget_in_team": 10}'
```

Spend the member already accrued in this team counts against the new budget. See [Existing spend counts against a budget added later](#existing-spend-counts-against-a-budget-added-later).

A budget change is permanent. When the member's `budget_duration` window rolls over, the reset only sets their current period spend back to $0 and moves the next reset date forward, so a raised `max_budget_in_team` stays at the new value in every later period and does not revert to the earlier amount or to the team default. Raising `team_member_budget` with `/team/update` behaves the same way for every member still on the team default.

When a member on the team default gets their own budget this way, their current reset window carries over and the next reset lands on the same date as before. Sending `budget_duration` in the same `/team/member_update` call starts a new window from that point instead.

To raise a member's budget for a limited time, send `temp_budget_increase` together with `temp_budget_expiry` (a UTC datetime) on `/team/member_update`, or fill in **Temporary Budget Increase (USD)** and **Temporary Budget Expiry (UTC)** when editing the member in the UI. The increase is added on top of the member's budget, or the team default if they are on it, until `temp_budget_expiry` and stops applying after that without any action. It expires at that time rather than at the next budget reset, so set the expiry to the member's next reset if you want it to last only for the current period. A member on the team default who only gets a temporary increase stays on the team default, and the increase has no effect on a member with no budget at all.

```shell
curl -X POST 'http://0.0.0.0:4000/team/member_update' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-H 'Content-Type: application/json' \
-d '{"team_id": "e8d1460f-846c-45d7-9b43-55f3cc52ac32", "user_id": "ishaan", "temp_budget_increase": 25, "temp_budget_expiry": "2030-11-01T00:00:00Z"}'
```

To put a customized member back on the team default, click **Use team default** next to their budget on the team's **Members** tab, or call `POST /team/{team_id}/member/{user_id}/reset_budget`. Their spend is kept and later `/team/update` changes to `team_member_budget` reach them again. <SinceVersion v="1.104.0" />

#### Reset a team member's spend

Reset the spend tracked against a member's in-team budget without changing the budget itself. This sets the member's current period spend, which is the value checked against their budget, and leaves their total spend and logs untouched. A proxy admin, or an admin of the team or its organization, can call it. A team admin cannot reset their own spend; only a proxy admin can do that.

<Tabs>
<TabItem value="ui" label="UI">

1. Go to **Teams** and open the team.
2. Open the **Members** tab.
3. In the member's row, click **Reset spend** in the **Actions** column.
4. The **Reset Team Member Spend** dialog shows the member and their current period spend. Click **Reset** to set it to $0.

The buttons in the **Actions** column appear only for users who can edit the team. **Reset spend** is disabled on rows with no current period spend, and on a team admin's own row unless a proxy admin is signed in.

</TabItem>
<TabItem value="api" label="API">

```shell
curl -X POST 'http://0.0.0.0:4000/team/e8d1460f-846c-45d7-9b43-55f3cc52ac32/member/ishaan/reset_spend' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-H 'Content-Type: application/json' \
-d '{"reset_to": 0}'
```

`reset_to` must be a number of at least 0 that is no greater than the member's current spend or their budget.

Response:

```json
{"team_id":"e8d1460f-846c-45d7-9b43-55f3cc52ac32","user_id":"ishaan","spend":0.0,"previous_spend":3.495e-05,"max_budget":10.0}
```

The endpoint returns a 403 (`Cannot reset your own spend. Ask a proxy admin.`) when a team admin targets their own user, and a 404 when the user has no membership row in that team.

</TabItem>
</Tabs>

The reset takes effect on the member's next request, on every proxy instance. It applies to one member at a time and there is no bulk version, so repeat it for each member you want to reset.

#### Existing spend counts against a budget added later

Spend is tracked for every team member, including members with no budget. On the team's **Members** tab, **Current Period Spend (USD)** is the value checked against the member's budget and it goes back to $0 when the member's `budget_duration` window rolls over, while **Total Spend (USD)** is cumulative and never resets. A member with no budget has no budget window, so their current period spend is never reset automatically and keeps growing. Older versions only tracked spend for members that had a budget, and a member added on one of those versions starts being tracked on their next request after the upgrade.

If you give that member a budget later, the spend they already accrued counts against it right away. This applies both to setting `team_member_budget` on the team with `/team/update`, which links the team's member budget to every member that has no budget yet, and to setting `max_budget_in_team` for one member with `/team/member_update`. For example, a member spends $500 with no budget, an admin then sets a $100 member budget, and the member's next request is rejected with a budget exceeded error.

There are two ways out. If the new budget has a `budget_duration`, the member's current period spend goes back to $0 at the next reset and they are unblocked without any action. If it has no `budget_duration`, the member stays blocked until someone [resets their spend](#reset-a-team-members-spend) in the UI or through the API.

### Internal User

Set a personal budget for requests a user makes outside team scope. Spend from every key the user owns counts toward it.

:::info

For team-scoped requests, LiteLLM skips the personal cap unless `general_settings.apply_user_budget_to_team_keys` is `true`. Use a [team member budget](#team-members) to cap the user's spend within one team.

:::

Set `max_budget` on `/user/new` or `/user/update`. Without it, and without a [default budget](#set-default-budget-for-all-internal-users), the user has no personal cap. Add `budget_duration` to reset the user's spend on a schedule; without it the budget never resets.

```shell
curl --location 'http://localhost:4000/user/new' \
--header 'Authorization: Bearer <your-master-key>' \
--header 'Content-Type: application/json' \
--data-raw '{"models": ["azure-models"], "max_budget": 10, "budget_duration": "30d", "user_id": "krrish3@berri.ai"}'
```

[**See the API reference**](https://docs.litellm.ai/api-reference/#tag/Internal~20User~20management/new_user_user_new_post)

**Sample Response**

```json
{
    "key": "sk-YF2OxDbrgd1y2KgwxmEA2w",
    "expires": "2023-12-22T09:53:13.861000Z",
    "user_id": "krrish3@berri.ai",
    "max_budget": 10.0
}
```

#### Create new keys for existing user

Call `/key/generate` with the user's `user_id`. The user's budget is checked for this key, and spend on this key also updates the user's spend.

```bash
curl --location 'http://0.0.0.0:4000/key/generate' \
--header 'Authorization: Bearer <your-master-key>' \
--header 'Content-Type: application/json' \
--data '{"models": ["azure-models"], "user_id": "krrish3@berri.ai"}'
```

### Set default budget for ALL internal users

Use this to give a personal budget to every account created with [`user_role="internal_user"`](./self_serve.md#available-roles) that does not set its own `max_budget`, including accounts created at Admin UI or `lite login` sign-in and accounts whose role changes to `internal_user`. Users that JWT auth creates with `user_id_upsert` take their defaults from `default_internal_user_params` instead, as described in [Private network or no SCIM](./identity_provisioning.md#no-scim). To change an existing user's budget, use `/user/update` or the Internal Users page.

The personal cap applies outside team scope by default. See [Tiered SSO budgets](./identity_provisioning.md#tiered-sso-budgets) for SSO sessions and team-scoped requests.

1. Define the default budget in your config.yaml.

```yaml
model_list:
  - model_name: "{{openai_small}}"
    litellm_params:
      model: "{{openai_small}}"
      api_key: os.environ/OPENAI_API_KEY

litellm_settings:
  max_internal_user_budget: 0 # amount in USD
  internal_user_budget_duration: "1mo" # reset every month
```

2. Create an internal user without a `max_budget`. The response includes a key for that user.

```bash
curl -L -X POST 'http://0.0.0.0:4000/user/new' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-H 'Content-Type: application/json' \
-d '{"user_role": "internal_user"}'
```

3. Send a request with the returned key.

```bash
curl -L -X POST 'http://0.0.0.0:4000/chat/completions' \
-H 'Content-Type: application/json' \
-H 'Authorization: Bearer <key-from-step-2>' \
-d '{
    "model": "{{openai_small}}",
    "messages": [{"role": "user", "content": "Hey, how'"'"'s it going?"}]
}'
```

Expected Response:

```json
{
    "error": {
        "message": "ExceededBudget: User=<user_id> over budget. Spend=0.0, Budget=0.0",
        "type": "budget_exceeded",
        "param": null,
        "code": "422"
    }
}
```

### Virtual Key

Apply a budget on a key. Spend is recorded per key, requests fail once the key crosses its `max_budget`, and if `budget_duration` is set the spend resets at the end of each period. By default `max_budget` is `null` and is not checked.

#### Add budgets to keys

```bash
curl 'http://0.0.0.0:4000/key/generate' \
--header 'Authorization: Bearer <your-master-key>' \
--header 'Content-Type: application/json' \
--data-raw '{
  "max_budget": 10
}'
```

Pass `team_id` as well to have the key draw on a team's budget too.

Expected response from `/chat/completions` once the key has crossed its budget:

```json
{
  "error": {
    "message": "Budget has been exceeded! Key=key (sk-...abcd) Current cost: 7.2e-05, Max budget: 2e-07",
    "type": "budget_exceeded",
    "param": null,
    "code": "422"
  }
}
```

The message names the key by its alias, or `key` when it has none, followed by the key's masked name.

#### Add budget duration to keys

`budget_duration` resets the key's spend at the end of each period. If it is not set, the budget never resets.

```bash
curl 'http://0.0.0.0:4000/key/generate' \
--header 'Authorization: Bearer <your-master-key>' \
--header 'Content-Type: application/json' \
--data-raw '{
  "max_budget": 10,
  "budget_duration": "30d"
}'
```

#### Set multiple budget windows on a key

Apply multiple concurrent budget limits at different time scales on the same key, for example capping a key at **$10/day** AND **$100/month**. A single `budget_duration` window cannot stop a bad day from burning the whole month. Several windows let you block a runaway spike within the day while still allowing normal monthly spend, give coding-tool rollouts a daily guardrail (`24h`) under a monthly ceiling (`30d`), or layer hourly limits for bursty workloads on top of a weekly cap.

**Via API**

Pass `budget_limits` as a list of `{budget_duration, max_budget}` objects:

```bash
curl 'http://0.0.0.0:4000/key/generate' \
--header 'Authorization: Bearer <your-master-key>' \
--header 'Content-Type: application/json' \
--data-raw '{
  "budget_limits": [
    {"budget_duration": "24h",  "max_budget": 10},
    {"budget_duration": "30d",  "max_budget": 100}
  ]
}'
```

Each window is tracked independently and resets on its own schedule:

| `budget_duration` | Resets |
|---|---|
| `1h`  | Every hour |
| `24h` | Daily at midnight UTC |
| `7d`  | Every Monday at midnight UTC (or the configured reset time) |
| `30d` | 1st of every month at midnight UTC |

**Via Dashboard**

Open **Virtual Keys → Create New Key → Optional Settings → Budget Windows**.

<Image img={require('../../img/key_budget_window_1.png')} dark={require('../../img/key_budget_window_1_dark.png')} alt="Budget Windows section in the key form" />

Click **+ Add Budget Window** to add a row, choose the period from the dropdown, and enter the spend cap.

<Image img={require('../../img/key_budget_window_2.png')} dark={require('../../img/key_budget_window_2_dark.png')} alt="A budget window row with a period and spend cap" />

Add a second row for a different time period (e.g. monthly $100 on top of a daily $10).

<Image img={require('../../img/key_budget_window_3.png')} dark={require('../../img/key_budget_window_3_dark.png')} alt="Two budget windows with different periods" />

Each window shows the reset schedule below the input so it's always clear when spend resets.

<Image img={require('../../img/key_budget_window_4.png')} dark={require('../../img/key_budget_window_4_dark.png')} alt="Reset schedule shown below each budget window" />


### Virtual Key (Model Specific) {#-virtual-key-model-specific}

Set a separate budget for each model available to a virtual key. For example, one key can have a $0.0000001 daily budget for `{{openai_large}}` and a $10 budget every 30 days for `{{openai_small}}`.

<EnterpriseFeature />

Each `model_max_budget` entry uses the [per-model budget entry](#genericbudgetinfo) shape.

```bash
curl 'http://0.0.0.0:4000/key/generate' \
--header 'Authorization: Bearer <your-master-key>' \
--header 'Content-Type: application/json' \
--data-raw '{
  "model_max_budget": {"{{openai_large}}": {"budget_limit": "0.0000001", "time_period": "1d"}}
}'
```

**Via Dashboard**

To add a per-model budget to a new key, go to **Virtual Keys → Create New Key → Optional Settings → Per-Model Budgets**. To update an existing key, open the key's edit page and use the same section.

![Per-Model Budgets on the key form](https://raw.githubusercontent.com/yassin-berriai/litellm-pr-media/main/lit-5894/key-per-model-budget-empty.png)

Select **+ Add Model Budget**, choose a model, set the spending limit, and select the budget period. Each model has its own tracking and reset schedule. For example, a daily limit on one model does not affect a monthly limit on another. Limits can be less than $0.01.

![A per-model budget filled in](https://raw.githubusercontent.com/yassin-berriai/litellm-pr-media/main/lit-5894/key-per-model-budget-filled.png)

#### How LiteLLM matches model names

LiteLLM matches a budget against the model name in the request and its provider-prefixed form. For example, a budget for `claude-opus-4-8` applies to requests that use any of these names: `claude-opus-4-8`, `anthropic/claude-opus-4-8`, `bedrock/anthropic.claude-opus-4-8`, and `us.anthropic.claude-opus-4-8`.

Set the budget using the name configured in `model_list`. If you route the same model under multiple names, use the unprefixed model family name so that one budget applies to all supported variants.

#### View current usage

`/key/info` returns `model_max_budget_usage` together with `model_max_budget`. For each budgeted model, it reports the amount spent during the current budget period. LiteLLM uses the same usage value to enforce the budget, so the reported usage is consistent with enforcement. `/user/info` and `/team/info` return the same block for per-model budgets set on a user or a team.

```bash
curl -X GET 'http://0.0.0.0:4000/key/info?key=sk-...' \
--header 'Authorization: Bearer <your-master-key>'
```

```json
{
  "info": {
    "model_max_budget": {"{{openai_large}}": {"budget_limit": 0.0001, "time_period": "30d"}},
    "model_max_budget_usage": {
      "{{openai_large}}": {
        "current_spend": 0.0002,
        "budget_limit": 0.0001,
        "time_period": "30d",
        "budget_reset_at": "2026-11-14T09:30:12.418093+00:00"
      }
    }
  }
}
```

<SinceVersion v="1.107.0" /> Each entry also has `budget_reset_at`, first in `v1.107.0-rc.1`. It is the time the model's current budget window ends and its `current_spend` goes back to 0. A model that is over this limit accepts requests again at this time, unless another budget still blocks it, such as a per-model budget on the key, user, team, team member, or end user, or an overall budget like the key's `max_budget`. The value is an ISO 8601 timestamp in UTC. It is not the `budget_reset_at` at the top level of the same response, which belongs to the overall budget set with `budget_duration`.

A window opens when the first successful request on the model finishes, even one that costs $0, such as a cache hit or a request to a model priced at $0, and lasts for `time_period` from that moment, not from a calendar boundary. Later requests in the same window do not move `budget_reset_at`. For example, a `1d` window ends 24 hours after it opens. A `1mo` window ends at the same time on the same day of the next month in UTC, or on the last day of that month when it is shorter.

`budget_reset_at` is `null` when no window is open, which is the case before the first request on the model and after a window ends, until the next request opens a new one.

Before v1.109.0, without Redis, each proxy instance and each worker keeps its own windows. The same entry can then read `null` on one and a timestamp on another, or two different timestamps, depending on which one answers. <SinceVersion v="1.109.0" /> They share each key, user, and team window through the database. One that did not serve the request that opened the window reads `null` until the window has spend in the database, which usually takes up to about 20 seconds after a request that costs more than $0 with the default `proxy_batch_write_at` of 10 seconds. It takes longer with a larger `proxy_batch_write_at`, or when a [read replica](./db_read_replica) lags behind the primary database.

On `/team/info`, when a key has its own `budget_limit` for the model a request uses, that request is neither limited by nor charged to the team's entry under that model's name, with both names matched to the request's model name as described in [How LiteLLM matches model names](#how-litellm-matches-model-names). That entry's window then opens only with a request from a key that has no such budget.

If a model's `time_period` is missing or invalid, the model is omitted from `model_max_budget_usage` instead of being reported with zero usage.

#### Test the budget

With the small `{{openai_large}}` budget shown above, the first request should succeed. The second request should be rejected after the key exceeds the limit.

**[LangChain and OpenAI SDK usage examples](../proxy/user_keys#request-format)**

<Tabs>
<TabItem label="Successful call" value="allowed">

```shell
curl --location 'http://0.0.0.0:4000/chat/completions' \
--header 'Content-Type: application/json' \
--header 'Authorization: Bearer <sk-generated-key>' \
--data ' {
      "model": "{{openai_large}}",
      "messages": [
        {
          "role": "user",
          "content": "testing request"
        }
      ]
    }
'
```

</TabItem>
<TabItem label="Rejected call" value="not-allowed">

Send the same request again. LiteLLM rejects it after the key exceeds its `{{openai_large}}` budget.

```shell
curl --location 'http://0.0.0.0:4000/chat/completions' \
--header 'Content-Type: application/json' \
--header 'Authorization: Bearer <sk-generated-key>' \
--data ' {
      "model": "{{openai_large}}",
      "messages": [
        {
          "role": "user",
          "content": "testing request"
        }
      ]
    }
'
```

Expected response:

```json
{
    "error": {
        "message": "LiteLLM Virtual Key: 9769f3f6768a199f76cc29xxxx, key_alias: None, exceeded budget for model={{openai_large}}",
        "type": "budget_exceeded",
        "param": null,
        "code": "422"
    }
}
```

</TabItem>
</Tabs>

By default, LiteLLM returns a `budget_exceeded` error when a per-model budget is exceeded. To route the request to another model instead, see [Budget Fallbacks](./budget_fallbacks).

### Internal User (Model Specific)

Use an internal-user per-model budget to apply one limit across all keys owned by that user. This prevents a user from bypassing the limit by creating another key. For example, use this scope to give each engineer a $200 monthly Opus budget when engineers have multiple keys.

<EnterpriseFeature />

`model_max_budget` uses the same [per-model budget entry](#genericbudgetinfo) shape as the key-level setting. You can configure it with either `/user/new` or `/user/update`.

```bash
curl 'http://0.0.0.0:4000/user/new' \
--header 'Authorization: Bearer <your-master-key>' \
--header 'Content-Type: application/json' \
--data-raw '{
  "user_id": "engineer-1",
  "model_max_budget": {"{{anthropic_large}}": {"budget_limit": 200, "time_period": "1mo"}}
}'
```

Use `1mo` for a monthly budget. <SinceVersion v="1.107.0" /> The window opens with the user's first request on the model and resets one calendar month later in UTC, first in `v1.107.0-rc.1`, as described in [View current usage](#view-current-usage). After the user exceeds the limit, LiteLLM rejects requests made with any of the user's keys:

```json
{
    "error": {
        "message": "LiteLLM User: engineer-1, exceeded budget for model={{anthropic_large}}",
        "type": "budget_exceeded",
        "param": null,
        "code": "422"
    }
}
```

`/user/info` returns each model's spend for the current budget period in `model_max_budget_usage`, using the same format as `/key/info`, including when each window resets in `budget_reset_at`.

**Via Dashboard**

Go to **Internal Users**, select the user, and then open **Details → Edit → Per-Model Budgets**. For each existing budget, the dashboard shows the amount spent during the current period.

![Per-Model Budgets on an internal user](https://raw.githubusercontent.com/yassin-berriai/litellm-pr-media/main/lit-5894/user-per-model-budget.png)

User-level and key-level budgets are tracked independently. If a key has its own per-model budget, each request counts toward both the key budget and the owner's user budget. LiteLLM rejects the request when either limit is exceeded.

### Agents

Cap individual sessions of an agent registered with LiteLLM's [Agent Gateway](../a2a.md) with `max_iterations` (number of calls) and `max_budget_per_session` (dollars) in the agent's `litellm_params`. Session caps require `require_trace_id_on_calls_by_agent` so LiteLLM can track calls per session. Agent-level and per-session TPM and RPM limits are on [Rate limits](./rate_limits.md#set-rate-limits).

```bash
curl -X POST 'http://localhost:4000/v1/agents' \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "agent_name": "my-research-agent",
    "agent_card_params": {
      "name": "my-research-agent",
      "description": "A research agent",
      "url": "http://my-agent:8080",
      "version": "1.0.0"
    },
    "litellm_params": {
      "require_trace_id_on_calls_by_agent": true,
      "max_iterations": 25,
      "max_budget_per_session": 5.00
    }
  }'
```

When a session exceeds the limit, requests receive a **429 Too Many Requests** response. See the [Agent Iteration Budgets](../a2a_iteration_budgets) guide for full details.

### Customers

Budgets for your application's customers live on [Customers](./customers.md), and the legacy flow that reads a customer ID from the request's `user` field is on [Legacy end users](./legacy_end_users.md). A customer budget is global per deployment and does not cap the internal user or key that authenticates the request.

## Reset Budgets

Budgets on internal users, keys, teams, and team members reset at the end of their `budget_duration`. If it is not set, the budget never resets. See [Budget reset times and time zones](./budget_reset_and_tz.md) for when each window resets.

```bash
curl 'http://0.0.0.0:4000/key/generate' \
--header 'Authorization: Bearer <your-master-key>' \
--header 'Content-Type: application/json' \
--data-raw '{
  "max_budget": 10,
  "budget_duration": "30d"
}'
```

The same `budget_duration` field works on `/user/new`, `/user/update`, `/team/new`, and `/team/update`.

By default, the proxy checks for due resets about every 10 minutes to minimize DB calls. To change this, set `proxy_budget_rescheduler_min_time` and `proxy_budget_rescheduler_max_time` in seconds. For example, to check every second:

```yaml
general_settings:
  proxy_budget_rescheduler_min_time: 1
  proxy_budget_rescheduler_max_time: 1
```

## Fallback to 'free' models

If a key/user/team is at its budget limit, requests to models configured with `input_cost_per_token: 0` and `output_cost_per_token: 0` are still allowed. Budget checks are skipped entirely for zero-cost models.

This lets you configure free or self-hosted models as a fallback that budget-exhausted keys can still access.

To mark a model as free, set both cost fields explicitly to `0` in your `config.yaml`:

```yaml
model_list:
  - model_name: my-free-model
    litellm_params:
      model: ollama/llama3
      input_cost_per_token: 0
      output_cost_per_token: 0
```

**Note:** The cost fields must be explicitly set to `0`. If they are unset (`null`/missing), the model is not treated as free and budget checks still apply.

## Budget reservation

Budget reservation is enabled by default. It helps enforce budgets during concurrent traffic by accounting for a request before the provider processes it.

### How it works

1. LiteLLM estimates the request's maximum cost from the request body and the model's pricing.
2. It temporarily reserves that amount against the applicable budget.
3. If the reservation would exceed the budget, LiteLLM rejects the request before sending it to the provider.
4. After the response is priced, LiteLLM replaces the reservation with the actual cost.

When `max_tokens` or `max_completion_tokens` is present, LiteLLM uses that value in the estimate. Otherwise, it uses the model's configured limits. For routes without token pricing, such as some image and audio routes, LiteLLM cannot reserve a cost and instead enforces the budget using recorded spend.

### Disable budget reservation

Disable reservation only as a temporary mitigation if unreconciled reservations cause unexpected `BudgetExceededError` responses after the affected requests have completed:

```yaml
general_settings:
  disable_budget_reservation: true
```

:::warning

Disabling reservation can allow concurrent requests to exceed a configured budget because each request is evaluated only against spend already recorded.

:::

Requests are still rejected when the budget is already exhausted. LiteLLM also logs a warning for each request while reservation is disabled.

If a budget must remain a hard ceiling when Redis is unavailable or contains stale data, keep reservation enabled and also configure [`fail_closed_budget_enforcement`](#hard-budget-enforcement-fail-closed).

### Batch requests

Budget reservation cannot estimate the full cost of a batch job. A `POST /batches` request contains an `input_file_id` rather than the prompts in the file, so LiteLLM cannot price the complete workload at submission. The submission reservation is released after the submission response, and LiteLLM records the final cost when the batch completes.

Use [batch rate limiting](../batches#how-rate-limiting-for-batches-api-works) to control batch throughput, and monitor completed batch costs for budget reporting.

## Hard budget enforcement (fail closed)

Budget checks read current spend from a cross-pod counter in Redis, which keeps enforcement fast and consistent across workers and replicas. The counter is the source of truth on the hot path, and the database is reconciled in the background. If Redis restarts and reloads an older snapshot, the counter can come back lower than the spend already recorded in the database; on the hot path that stale value is trusted, which can let a key keep spending past its `max_budget` until the counter is corrected.

For deployments where a configured budget must be a hard ceiling even while Redis is degraded, set `fail_closed_budget_enforcement`:

```yaml
general_settings:
  fail_closed_budget_enforcement: true
```

With it enabled, every budgeted request validates spend against the authoritative database before being admitted (covering key, team, user, organization, end-user, tag, and per-window budgets), so a stale or missing Redis counter cannot under-report spend. The database read is coalesced and cached in-process for a few seconds, so the extra load is bounded to roughly one read per budgeted entity per cache window per worker rather than one read per request. If current spend can be verified against neither Redis nor the database, the request is rejected with a `503` instead of being admitted on an unverifiable budget.

Leave the setting off (the default) to keep healthy under-budget traffic entirely off the database; in the default mode the counter is still cross-checked against the database whenever it reads below the caller's last-known recorded spend, which catches the common stale-counter case without a per-request database read.

## API Specification

### Per-model budget entry {#genericbudgetinfo}

Each value in a `model_max_budget` map sets one model's budget.

| Field | Type | Meaning |
| --- | --- | --- |
| `budget_limit` | float | The maximum spend in USD for this model in each period. `max_budget` is accepted as the same field. |
| `time_period` | string | How long each budget period lasts. `budget_duration` is accepted as the same field. |

`time_period` takes seconds (`"30s"`), minutes (`"30m"`), hours (`"30h"`), days (`"30d"`), weeks (`"1w"`), or months (`"1mo"`).

```json
{
  "budget_limit": 0.0001,
  "time_period": "1d"
}
```
