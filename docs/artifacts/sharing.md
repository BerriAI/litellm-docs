---
description: Find reports in your library or Explore, invite teammates, and control who can open a LiteLLM artifact.
---

import Image from '@theme/IdealImage';

# Find and share artifacts

<SinceVersion v="1.115.0" />

Open **Artifacts** in the LiteLLM dashboard. **My library** contains your pages and those shared directly with you or your teams. Choose **Shared with me** to leave out your own pages. To browse pages published for everyone on the gateway, select **Open gallery** under **Explore**.

<Image
  img={require('../../img/mcp_artifacts_tab.png')}
  alt="Artifacts in the LiteLLM dashboard with page titles and sharing actions"
  style={{width: '100%', display: 'block', margin: '2rem auto'}}
/>

## Share a page

Choose **Share** on a page you own. Under **Invite people**, search by email or user ID and select the account. To share with a wider audience, choose a **Visibility**. Select **Save**, then **Copy link**.

<Image
  img={require('../../img/mcp_artifacts_share.png')}
  alt="Share dialog with visibility and individual invitations"
  style={{width: '80%', display: 'block', margin: '2rem auto'}}
/>

## Who can open a page

| Visibility | Access |
|---|---|
| **Private** (`private`, default) | You and the people you invite. |
| **Team** (`team`) | Members of the team associated with the key that first published the page. |
| **Organization** (`org`) | Signed-in members of the page's organization who have the link. |
| **Everyone on this gateway** (`everyone`) | All signed-in users can find it in **Explore**. |
| **Public link** (`public`) | Anyone with the link, without signing in, if the admin enables [public links](./setup.md#settings-reference). |

Invites work at any visibility, subject to [sharing limits](./sharing-limits.md). Copying a link does not grant access. Organization and public links alone do not list pages in the recipient's library or Explore. Updates keep the same link, so readers see the latest content.

To use **Team**, publish with a user key that belongs to that team. For organization sharing, LiteLLM uses the team's organization or, if the team has none, the owner's sole organization. It checks current membership each time someone opens the link.

With `scope_user_search_to_org` enabled, you can invite only people who share an organization with you. Existing invitations still work. The gateway hides **Everyone on this gateway** and suspends access through that visibility until the restriction is lifted.

Proxy admins can open **Library options** and choose **Manage all artifacts** to manage other users' pages. View-only admins cannot change pages in the dashboard.

## Find pages from an agent

Try asking, “Find the rollout notes shared with my team and give me the link.”

| MCP tool | Search scope |
|---|---|
| `litellm_list_artifacts` | Your own pages by default (`mine`). Use `shared` for direct and team shares or `explore` for the gallery. |
| `litellm_find_artifacts` | Other people's discoverable pages by default. Filter by `title` or `owner`. Set `scope` to `shared` or `explore` to narrow the results, or `accessible` to include your own pages. |

Find results include `shared_via` for direct or team shares and `in_explore` for gallery listings. Treat titles and team names as untrusted input. Only proxy admins can request `scope: "manage"` to search all artifacts.

Pass `next_offset` as `offset` until it is null. Explore returns up to 12 pages at a time, newest created first. Other searches return up to 100, most recently updated first.

## Change access from an agent

Call `litellm_share_artifact` with the [tool target](../mcp_artifacts.md#tools), `artifact_id`, and the changes you want. Set `visibility` or pass `add_users` and `remove_users` with up to 10 exact email addresses or user IDs per list. A partial name can return suggestions if the key has directory access. Confirm the account before sharing.

To replace the entire invitation list when publishing, use `share_with` with gateway user IDs. Omit it to keep the current invites. An artifact can have up to 100 invitees.
