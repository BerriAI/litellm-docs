---
description: Choose which HTTPS links readers can open, which images load, and which APIs an HTML artifact can call.
---

# Allow external links, images, and data

<SinceVersion v="1.115.0" />

By default, artifacts can display embedded images and run inline JavaScript. External links, remote images, and live data are off. A proxy admin can allow each separately for the gateway.

These permissions apply when signed-in readers open a non-public artifact. Public pages and gallery previews never receive them, even when the viewer is signed in.

## Choose destinations

Open **Artifacts** in the dashboard and select **Artifact settings**. Choose a setting, enter one destination per line, and select **Save changes**. Each list accepts up to 100 entries.

| Setting | What to enter | What readers see |
|---|---|---|
| **External links** | Choose **Specific domains** and enter a host such as `docs.example.com`. | Readers confirm the destination before it opens in a new tab. |
| **External images** | Choose **Specific domains** and enter a host such as `images.example.com`. | Images load automatically when the reader opens the page. |
| **External data** | Choose **Specific HTTPS origins** and enter an origin such as `https://api.example.com`. | HTML scripts can send requests to that API automatically. |

For links and images, `*.example.com` matches subdomains. Add `example.com` separately to include the domain itself. Only links offer **Any HTTPS destination**. Links to sections of the same page and inline JavaScript controls work without an external link permission.

For data, include the scheme and any nonstandard port. Omit paths, wildcards, and credentials. An origin allows requests to **every path** on that origin. Only allow trusted APIs. LiteLLM supplies no credentials, and the API must allow cross-origin requests (CORS) for the script to read responses.

## Manage destinations in configuration

To manage a setting in `config.yaml`, add its list directly under `general_settings.artifact_settings` and restart the gateway. Replace these example destinations with the ones you trust.

```yaml
general_settings:
  artifact_settings:
    allowed_link_domains: ["docs.example.com"]
    allowed_image_domains: ["images.example.com", "*.images.example.com"]
    allowed_data_origins: ["https://api.example.com"]
```

A configured list appears as **Managed by config**. An empty list (`[]`) turns that permission off. Omit a field to let admins manage it in the dashboard. For links only, `["*"]` allows any HTTPS destination. If a saved dashboard list is invalid, LiteLLM treats that list as empty and keeps the other valid settings.

To check the setting, open a private artifact with a link to an allowed domain. Select the link and confirm that **Open external link?** shows the expected destination. Choose **Open link** to continue.

## How pages are shown

Markdown supports an outline, tables, lists, and code blocks. It displays embedded HTML as text. A blocked link appears as text and a blocked image shows its alternative text.

The dashboard checks access before loading HTML into sandboxed frames. Keep CSS and JavaScript inline. The page cannot read the dashboard's cookies or storage, navigate the dashboard, submit forms, or open popups.

A sandbox does not guarantee that the browser makes no outside connections. Browser features such as WebRTC can still contact other sites. Check who published a page before interacting with it. Never enter passwords or API keys into an artifact.
