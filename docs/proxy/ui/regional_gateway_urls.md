---
title: Regional Gateway URLs
description: Let users pick the gateway URL for their region after they create a key in the LiteLLM Admin UI.
---

import Image from '@theme/IdealImage';

# Regional Gateway URLs

<SinceVersion v="1.117.0" />

If you run LiteLLM proxies in more than one region, add the URL of each one in the Admin UI. After users create a key, they pick their region and see the gateway URL for it.

<Image img={require('../../../img/regional_gateway_urls_dialog.png')} alt="Save your Key dialog with EU selected as the region and the EU gateway URL shown" />

## Add the URLs

Sign in as a proxy admin and go to **Admin Settings** > **UI Settings** > **Gateway URLs**. Select **Add gateway URL**, enter a name such as `US` and the base URL of that region, and repeat for each region. Then select **Save**.

<Image img={require('../../../img/regional_gateway_urls_settings.png')} alt="Gateway URLs settings with US, AP, and EU entries" />

Each entry needs a name and one `http` or `https` URL. URLs with credentials, a query, or a fragment are rejected. The list applies to the whole deployment, and anyone who can reach the proxy can read it without signing in, so do not add a URL you want to keep private.

You can also save the list through the API:

```bash
curl -X PATCH "$PROXY_BASE_URL/update/ui_settings" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "gateway_urls": [
      {"name": "US", "url": "https://us.gateway.example.com"},
      {"name": "EU", "url": "https://eu.gateway.example.com"}
    ]
  }'
```

## What users see

The **Region** selector appears in the **Save your Key** dialog and in the last step of **Add New Agent**. The selected region sets the Gateway URL and every URL in the agent instructions, including the Claude Code and Codex base URLs.

The selector starts on the entry that matches the default gateway URL, or on the first entry when none matches. An Admin UI tab that is already open can take up to an hour to show a change to the list. Refresh the page to see it at once.

The selection only changes what the dialog shows. It does not restrict the key to a region or change how requests are routed. A key works in every region only when the proxies share a database.

When the list is empty, the dialog shows one URL, which you can set with [`LITELLM_GATEWAY_URL`](../config_settings#environment-variables---reference). When you are connected to a control plane worker, the dialog always shows the URL of that worker.
