---
title: "Access control and workspace filters"
description: "Lens reuses your LiteLLM gateway users, teams and permissions. See who can read traces, enable tracing for teams and keys, and filter by organization, team, project or key."
slug: "/proxy/lens/rbac"
---

# Access control and workspace filters

{/* keep-version-note: The team and key controls and workspace filters ship independently. */}

:::info Workspace controls

Team and key tracing switches <SinceVersion v="1.113.0" />. The organization, team, project and key filters shown below are a preview. Lens 0.13.0 does not include those selectors.

:::

Connect Lens to your LiteLLM gateway and the permissions you already set up there apply in Lens. You do not create Lens users, map teams or define roles a second time. Your Gateway account determines which traces you can read, and that holds for every request that runs through the gateway.

## Use the permissions you already have {#gateway-permissions}

An administrator [connects Lens to LiteLLM](./deployment/litellm.md) once, with four environment variables on the gateway and two on Lens. From then on Lens asks the gateway who each person is and what they can see.

| Already set up in LiteLLM | What it does in Lens |
| --- | --- |
| Users and single sign-on (SSO) | People sign in to Lens with their LiteLLM login. Lens has no separate user list or identity provider setup. |
| Proxy administrator and administrator viewer roles | These roles read every trace. |
| Teams and team administrators | Traces belong to the team of the key that made the request. Team administrators read their team's traces. |
| Team member permissions | Members read their team's traces when the team grants `/spend/logs`, the same permission that shares its spend logs. |
| Virtual keys | Each trace records the key, user and team that sent it, so people see their own traffic without extra setup. |

Changes on the gateway carry over too. Add someone to a team or change a member permission in LiteLLM, and it applies in Lens the next time that person opens Lens or signs in. There is no matching change to make in Lens.

### Sign in with your LiteLLM login {#log-in-with-litellm}

Select **Lens** in the LiteLLM dashboard sidebar to open Lens with your current gateway session. On the Lens address itself, select **Log in with LiteLLM** on the sign-in page. The gateway signs you in, through SSO when you use it, and returns you to Lens with your gateway permissions. [Offer Log in with LiteLLM](./deployment/litellm.md#log-in-with-litellm) covers the one extra setting for the Lens sign-in page.

![The Lens sign-in page shows the Log in with LiteLLM button above the Admin token option.](/img/lens/rbac/log-in-with-litellm.png)

Team members do not enter separate Lens integration credentials for each key. Workspace filters narrow the traces you can already read. Selecting another organization, team, project or key does not grant access.

Lens also runs without a gateway. Standalone Lens has one admin token and no per-team permissions, so connect a gateway when different people need different access.

Org and Project menus need configured entities and permission to list them. Organization management follows the Gateway's Enterprise licensing. Those management permissions do not grant trace access.

## Understand the hierarchy

Common traffic grouping:

```mermaid
flowchart TD
    Organization["Organization"] --> Team["Team"]
    Team --> Project["Project (optional)"]
    Project --> Key["Gateway key"]
    Team -. "Without a project" .-> Key
    Key --> Traces["Requests and traces"]
```

A key can belong to a team without a project. A personal key can also have no team. For organization filters, an explicit organization on a key takes precedence; otherwise Lens uses the key's team's organization. These assignments group traffic, but do not define a separate permission grant.

## Who can read traces

Lens uses the Gateway's existing trace permissions. Nothing in this table is configured in Lens:

| Reader | Visible traces |
| --- | --- |
| Proxy administrator or administrator viewer | All traces. |
| Team administrator | Their own user-owned traces, plus traces from teams they administer or have permission to view. |
| Other users, including team members | Their own user-owned traces, plus traces from teams that share logs with them. |
| Organization administrator or project owner | The same user/team rules. Organization or project ownership alone does not grant all related traces. |
| Non-admin key without a user identity | No trace reads; the request returns `403`. |

When **Run analysis for** under **Settings > Background analysis** is **Company usage only**, the Lens UI and Lens service's public trace API limit non-admin readers to their own traces. Proxy administrators and administrator viewers can still read all traces. LiteLLM's own trace API continues to honor the gateway's team permissions. Lens selects **Company usage only** when an admin finishes **Set up models** in a new workspace. Switch to **Agent development only** or **Both experiences** to restore permitted team traces in Lens. See [Background analysis](./index.md#background-analysis).

To share a team's traces, open **Teams**, select the team, then select **Member Permissions**. Grant the `/spend/logs` permission. A team administrator can read that team's traces without this member grant. See [Share a team's traces](./api.md#trace-access) for the API and default-team configuration.

Dedicated Lens tracing keys upload telemetry and check their own delivery receipts; they do not read traces. See [Upload traces](./api.md#upload).

## Enable Lens for a team and key

### Set the team default

Open **Teams**, select your team, and open its **Lens** tab. Set the switch to **On** to enable tracing for keys that inherit the team setting. **Default for team keys** identifies this control.

![The team's Lens tab shows the On switch and Open Lens button.](/img/lens/rbac/team-lens-enabled.png)

### Check the key

Open **Virtual Keys**, select the key, and open **Lens**. **On** enables tracing for that key. **Use team setting** removes a custom key override and restores inheritance.

![The key's Lens tab shows tracing On, a custom setting, Use team setting and Open Lens.](/img/lens/rbac/key-lens-enabled.png)

A key's explicit On or Off setting takes precedence over its team unless the key's owner has opted out or a proxy admin has excluded them. Without a user restriction or key override, the team setting applies. If neither sets a value, collection defaults to On when Lens is configured. After enabling Lens, verify trace delivery.

## Manage user collection privacy {#user-collection-privacy}

On gateway versions with Lens user privacy controls, an opt-out or admin exclusion stops new collection through the gateway for all keys assigned to that user, including keys created later. Either restriction takes precedence over a key explicitly set to **On**. When neither restriction applies, the order is explicit key setting, team default, then **On** when Lens is configured.

Gateways with export-time privacy caching remember each user's collection setting for 60 seconds by default. Each worker stores Lens decisions in a separate memory cache, so filling it leaves cached API keys, users, and teams in place. To change that window, set `general_settings.user_api_key_cache_ttl` in seconds. A worker clears the cached setting when it saves a change and broadcasts the update when cache invalidation is configured. With `litellm_settings.enable_redis_auth_cache: true` and a configured Redis connection, workers also share cached decisions through Redis. A worker that reads a decision from Redis keeps a local copy for the configured interval, starting at the time of that read.

A worker that misses the update can still send telemetry after an opt-out, or keep dropping it after an opt-in, until its cached entry expires. If Redis still holds the old decision because eviction failed, another worker can copy it just before Redis expires it. In that case the old decision can last nearly two cache intervals, or about two minutes at the default. This can also happen during a rolling upgrade if an older worker saves a preference without clearing the shared entry.

Proxy admins can turn on **Allow users to opt out of Lens collection** under **Admin Settings > UI Settings**. It is off by default. When it is on, users can open their account menu and switch on **Opt out of Lens collection**. Turning off self-service hides the switch but keeps existing opt-outs.

Under **Admin Settings > Lens Settings**, a proxy admin can enter a **User ID** and choose **Add exclusion**, or choose **Remove** next to an excluded user. **Excluded by an admin** appears separately from the user's preference in the account menu. Removing the exclusion does not clear the user's own opt-out.

These controls do not change trace access or hide or delete existing traces, logs, or analysis results already stored in Lens. They do not apply to telemetry sent directly to Lens.

### Route a collector through the gateway

Connect [Lens to LiteLLM](./deployment/litellm.md), then configure the collector to forward OTLP traces to the gateway's `/v1/traces` and logs to `/v1/logs`. Preserve the originating user's LiteLLM virtual key in the authorization header when forwarding each export. Assign each key to its actual user in LiteLLM. If the collector replaces user keys with a shared key, the gateway applies that shared key's policy instead.

Verify that a test user's traces and logs arrive in Lens. With the same collector setup, opt the user out or exclude them, allow two cache intervals if you are testing missed evictions, and send fresh exports with their existing and newly created keys. Check that neither key's new telemetry appears and that another user's exports still arrive. The gateway acknowledges dropped OTLP exports successfully, so the collector's response status alone does not prove delivery. If you require the policy on all telemetry, route Lens-bound traffic through the gateway and remove or restrict any direct-to-Lens ingest route.

## Segment traffic in Lens

Select **Open Lens** from the key's Lens tab to open **Traces** in Lens. Lens 0.13.0 does not preselect the key or team. To filter the loaded runs, type `key:`, `team:`, or `user:` in the Traces search. In the Executive view, proxy administrators and administrator viewers can also choose a team or person in the scope dropdown. The selectors below are the preview.

![Lens shows organization, team, project and key selectors, with the searchable Team menu open.](/img/lens/rbac/hierarchy-selectors.png)

| Select | Inspect |
| --- | --- |
| **Organization** | Traffic from keys assigned to that organization, including inherited team assignments. |
| **Team** | Traffic recorded for that team. |
| **Project** | Traffic from keys currently assigned to that project. |
| **Key** | Traffic recorded with that specific key. |

For example, select your organization, choose a team, then select a project to compare that application's traffic. Select a key to isolate one integration or service. Choosing **All keys** keeps the parent filters. Changing a parent clears its descendants and any open trace; selecting a key fills in its parents. **No project** means that key has no project assignment.

Selected filters combine with AND and remain within your authorized rows. A mismatched combination returns no results. Trace details, spans, conversation history, pagination, copied trace queries and shared links retain the selection. Trace SQL uses the same scope; see [Query traces with SQL](./api.md#query-traces).

These selectors filter trace views and trace SQL. They do not automatically filter Datasets or Evals, or grant access to those objects.

Organization and project filters use current key assignments, not a historical snapshot. Scopes that match more than 2,048 keys require a narrower team, project or key selection. Organization filters also stop at 2,048 candidate teams. The Gateway returns an error instead of silently omitting matching keys.

If no traces appear, check the time range, tracing policy and connection, then follow [Send your first trace](./first-trace.md).
