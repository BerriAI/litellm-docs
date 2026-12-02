# Budgets and spend limits

Budgets cap spend across the proxy. You can attach a budget to any of the scopes an LLM request falls under: the key that made the call, the user who owns the key, the team or project or organization that key belongs to, the end user (customer) sent in the `user` field, a request tag, or a model access group.

Each scope that falls under a request is checked independently. The first one over its cap rejects the request. There is no parent-caps-child math, parents and children are independent checks that share the hierarchy only through spend tracking.

## The shared budget object

Every budget the proxy stores is a row in `LiteLLM_BudgetTable`. A scope can either inline its own `max_budget`, `soft_budget`, `budget_duration`, and `model_max_budget`, or point at a shared budget row through its `budget_id` foreign key and inherit those fields.

| Scope | Can inline budget fields | Can attach a shared `budget_id` |
|---|---|---|
| Organization | no | yes (required) |
| Team | yes | no |
| Project | no | yes |
| Key | yes | yes |
| User | yes | no |
| End user (customer) | no | yes |
| Tag | no | yes |
| Model access group | no | yes |
| User-in-team membership | no | yes |
| User-in-org membership | no | yes |

Team and user are the only scopes that cannot share a budget row with other scopes. Everywhere else, one `litellm_budget` can back many objects.

## Scope families

Scopes split into three families:

**Hierarchical scopes** (the organization graph). Organization contains teams, teams contain projects, projects and teams contain keys. The key is where a request is attributed on the wire. A key may skip project or team or both and attach straight to the organization.

**Person scopes**. A user can have a global budget, a per-team budget (through `LiteLLM_TeamMembership`), and a per-organization budget (through `LiteLLM_OrganizationMembership`). The same user can have three different caps at once.

**Metadata scopes**. End users (customers), tags, and model access groups are matched on fields of the request itself rather than on the key that made it. They apply on top of whatever hierarchical scope the key sits in.

## Default budgets

Proxy-wide defaults set a budget on every new object of a given scope. They're in `config.yaml` under `litellm_settings`:

| Default | Applies to | Set via |
|---|---|---|
| `DEFAULT_SOFT_BUDGET` (50.0 USD) | Every new key's soft budget | built-in |
| `default_key_max_budget_alert_emails` | Every new key's alert addresses | `litellm_settings` |
| `max_user_budget` | Every user's hard cap | `litellm_settings` |
| `default_max_internal_user_budget` | Every internal user's hard cap | `litellm_settings` |
| `internal_user_budget_duration` | Every internal user's reset cadence | `litellm_settings` |
| `max_end_user_budget` | Every end user (customer) hard cap | `litellm_settings` |
| `max_end_user_budget_id` | Shared budget row attached to every end user | `litellm_settings` |
| `tag_budget_config` | Per-tag budgets in config, bypasses the DB table | `litellm_settings` |
| `max_ui_session_budget` (1.0 USD) | Dashboard playground + test-connection cap per session | `litellm_settings` |

A default sets the value on object creation. Overriding it on a specific object does not clear the default for new objects.

## Next

- [When a budget is exceeded](./budget_exceeded) covers the response code, graceful degrade, fail-closed enforcement, and rollover at reset.
- [Budget fallbacks](./budget_fallbacks) covers the per-key per-model reroute chain.
- [Per-model sub-caps](./model_max_budget) covers `model_max_budget`.
- [Roles and permissions](./budget_roles_permissions) covers who can set, change, and raise budgets.
