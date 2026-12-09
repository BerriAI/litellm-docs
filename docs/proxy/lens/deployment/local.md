---
title: "Start Lens"
description: "Start Lens with one Docker Compose file, sign in, and look at traces. No LiteLLM gateway, Kubernetes, or Git checkout is needed."
slug: "/proxy/lens/deployment/local"
---

# Start Lens

Start Docker, then run this in an empty folder:

```sh
curl -fsSLO https://raw.githubusercontent.com/BerriAI/lens/main/deploy/lens/compose.yaml && docker compose up --wait && docker compose logs -n1 credentials
```

When the services are ready, the command prints the address to open and your setup token:

```
credentials-1  | Open http://localhost:4318/ui/ and paste this setup token: <your token>
```

Open [http://localhost:4318/ui/](http://localhost:4318/ui/), open **Admin token**, paste the token into the field, and select **Sign in**. To look around without a token, select **Explore demo data** on the same page.

![Lens sign-in page with the Admin token section open.](/img/lens/quickstart-signin.webp)

You need Docker with Docker Compose 2.24 or newer, and Docker must be running. You do not need Git, LiteLLM, Kubernetes, PostgreSQL, or a model key. The command downloads one [Compose file](https://github.com/BerriAI/lens/blob/main/deploy/lens/compose.yaml) and starts Lens and ClickHouse from published images. Lens generates its credentials on the first start and saves them in `.env` beside that file, where the token is `LENS_ADMIN_TOKEN`.

## See traces

Turn on **Demo data** in the top right, then select **Developer** in the view switch beside it. Lens opens **Traces** with sample runs to look around. A new installation starts in the **Executive** view, which shows sample company usage with **Demo data** on. To record your own agent, follow [Send your first trace](../first-trace.md).

![The Lens Traces page in the Developer view with Demo data turned on, listing sample agent runs.](/img/lens/traces-list-demo.png)

Select a run to see its conversation. **Steps** shows each model and tool call with its input and output.

![A sample run open beside the Traces list, showing the user's question and the agent's answer in Thread view.](/img/lens/quickstart-demo-trace.png)

Stop Lens with `docker compose down`. Your data is kept; adding `--volumes` deletes it.

Next: [Coding agent sessions](../coding-agents.md), [run Lens on a server](./server.md), or [add Lens to LiteLLM](./litellm.md). If the start fails, see [Troubleshooting](./configuration.md#troubleshooting).
