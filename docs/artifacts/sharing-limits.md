---
description: Set the widest audience for LiteLLM artifacts and check which limit applies to a page.
---

# Set sharing limits

<SinceVersion v="1.115.0" />

A proxy admin can set a default audience limit for the gateway and make exceptions for individual artifacts, users, teams, or organizations. Each limit controls how widely owners can [share a page](./sharing.md). It never shares a page by itself.

LiteLLM checks the artifact, its owner, the publishing team, the organization, and the gateway in order. The first limit it finds applies. A more specific rule can widen or narrow the inherited limit.

| `max_audience` | Widest permitted audience |
|---|---|
| `none` | Only the owner and proxy admins. |
| `users` | Invited people. |
| `team` | Invited people and the publishing team. |
| `org` | The above plus the page's organization. |
| `everyone` | All signed-in users, if the gateway allows sharing across organizations. |
| `public` | Anyone with the link, if `allow_public_links` is also enabled. |

## Check the effective limit

Use a proxy admin key from your environment in `LITELLM_ADMIN_KEY`. Set `LITELLM_BASE_URL` to the gateway URL without a trailing slash and `ARTIFACT_ID` to the ID returned when publishing.

```bash
curl -fsS "$LITELLM_BASE_URL/artifact/sharing_limit/effective?artifact_id=$ARTIFACT_ID" \
  -H "Authorization: Bearer $LITELLM_ADMIN_KEY"
```

The result gives the maximum audience and the level that set it. To check before publishing, pass `user_id` and the key's `team_id` in place of `artifact_id`.

## Set a gateway default and a team exception

This example restricts sharing across the gateway to individual invitations. It then lets one team share with its organization. Set `TEAM_ID` to that team's ID.

```bash
curl -fsS -X PUT "$LITELLM_BASE_URL/artifact/sharing_limit/gateway" \
  -H "Authorization: Bearer $LITELLM_ADMIN_KEY" -H "Content-Type: application/json" \
  -d '{"max_audience": "users"}'

curl -fsS -X PUT "$LITELLM_BASE_URL/artifact/sharing_limit/team/$TEAM_ID" \
  -H "Authorization: Bearer $LITELLM_ADMIN_KEY" -H "Content-Type: application/json" \
  -d '{"max_audience": "org"}'
```

Check the effective limit for a page published with the team's key. Expect `org` at the team level unless a user or artifact exception takes precedence. Other valid exception paths use `organization`, `user`, or `artifact` and the corresponding ID.

A tighter limit blocks new shares beyond it and suspends existing access that exceeds it. Lifting the limit restores those shares. Owners and proxy admins retain access.

## Remove an exception

Send `DELETE` to the same path to restore inheritance.

```bash
curl -fsS -X DELETE "$LITELLM_BASE_URL/artifact/sharing_limit/team/$TEAM_ID" \
  -H "Authorization: Bearer $LITELLM_ADMIN_KEY"
```

`GET /artifact/sharing_limit/list` returns up to 100 limits, most recently changed first. Increase `offset` by 100 while `has_more` is true. You can set up to 500 limits. Remove stale exceptions when you delete their targets, because reusing an ID also reuses its limit.
