---
keywords: [cli, lite, lite cli, litellm cli, command line, terminal, lite claude, lite codex, lite opencode, lite login, coding agent cli]
description: Use the lite CLI to manage models, keys, teams, users, and credentials on your LiteLLM gateway, and to run Claude Code, Codex, or OpenCode through it.
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# lite CLI

The `lite` CLI is a command-line tool for managing your LiteLLM proxy
server and for running coding agents through it. It manages models, credentials,
API keys, teams, and users, runs chat and HTTP requests against the proxy,
migrates at-rest credential encryption, and launches coding agents (Claude Code,
Codex, OpenCode) with their LLM traffic routed through the proxy.

| Feature | What you can do | Try |
|---|---|---|
| [Coding Agents](#run-coding-agents-through-the-proxy) | Run Claude Code, Codex, OpenCode, or Copilot CLI through the proxy | `lite claude` |
| [Sign In](#authentication-using-cli) | Sign in with SSO, or use a virtual key | `lite login` |
| [Models Management](#models-management) | List, add, update, and delete models | `lite models list` |
| [Credentials Management](#credentials-management) | Manage provider credentials | `lite credentials list` |
| [Keys Management](#keys-management) | Generate, list, delete, and import API keys | `lite keys list` |
| [Teams Management](#teams-management) | List teams, list joinable teams, assign your key to a team | `lite teams available` |
| [User Management](#user-management) | Create, list, and delete users | `lite users list` |
| [Chat Completions](#chat-completions) | Run chat completions | `lite chat <model>` |
| [HTTP Requests](#general-http-requests) | Make custom HTTP requests to the proxy server | `lite http request` |
| [Encryption Migration](#encryption-migration) | Re-encrypt at-rest credentials to AES-256-GCM | `lite encryption migrate --check` |

`lite` connects to a gateway that is already running. It does not start one. To start a gateway, see [Quickstart (Docker)](./docker_quick_start) or [Quickstart (litellm CLI)](./quick_start).

## Quick Start

1. **Install the CLI**

   The `lite` client is a thin laptop install: it points at a LiteLLM proxy and runs your coding agents through it, with none of the proxy server runtime pulled in. The one-line installer needs only `curl`; it bootstraps [uv](https://github.com/astral-sh/uv) when it's missing and lets uv provision a compatible Python for you:

   ```shell
   curl -fsSL https://raw.githubusercontent.com/BerriAI/litellm/main/litellm/scripts/install-cli.sh | sh
   ```

   Already have uv and prefer to drive it yourself? Install the package directly:

   ```shell
   uv tool install 'litellm[cli]'
   ```

   Any of these gives you the `lite` command. A proxy server installed from `litellm[proxy]` ships it too, but that extra leaves out `keyring`, so its credential stays in a file instead of your OS keychain. Start by typing it in your terminal:

   ```shell
   lite
   ```

2. **Connect to your gateway**

   <Tabs>
   <TabItem value="self" label="I run the gateway" default>

   ```bash
   export LITELLM_PROXY_URL=http://localhost:4000
   export LITELLM_PROXY_API_KEY=sk-<your-litellm-api-key>   # your master key or a virtual key
   ```

   No gateway yet? Start one with the [Docker quick start](./docker_quick_start).

   </TabItem>
   <TabItem value="company" label="My company runs the gateway">

   ```bash
   lite config set base_url https://litellm.example.com
   lite login        # sign in with SSO
   ```

   No SSO? Use `export LITELLM_PROXY_API_KEY=sk-your-key` instead of `lite login`.

   </TabItem>
   </Tabs>

3. **Make your first request (list models)**

   ```bash
   lite models list
   ```

   You see the models that you can use.

4. **Troubleshooting**

   - **Connection refused on `localhost:4000`:** your local gateway is not running, or you use a company gateway and did not save its URL.
   - **The wrong gateway answers:** `LITELLM_PROXY_URL` in your shell overrides the saved URL. Unset it.
   - **SSO sign-in fails:** your admin needs to turn on CLI sign-in. See [Authentication using CLI](#authentication-using-cli).

## Authentication using CLI

You can use the CLI to authenticate to the LiteLLM Gateway. This is great if you're trying to give a large number of developers self-serve access to the LiteLLM Gateway.

:::info

For an indepth guide, see [CLI sign-in](./cli_sso).

:::

### Prerequisites

:::warning[Beta Feature - Required Environment Variable]

CLI sign-in is currently in beta. You must set this environment variable **when starting up your LiteLLM Proxy**:

```bash
export EXPERIMENTAL_UI_LOGIN="True"
litellm --config config.yaml
```

Or add it to your proxy startup command:

```bash
EXPERIMENTAL_UI_LOGIN="True" litellm --config config.yaml
```

:::

### Steps

1. **Set up the proxy URL**

   ```bash
   export LITELLM_PROXY_URL=http://localhost:4000
   ```

   *(Replace with your actual proxy URL)*

2. **Login**

   ```bash
   lite login
   ```

   This will open a browser window to authenticate. If you have connected LiteLLM Proxy to your SSO provider, you can login with your SSO credentials. Once logged in, you can use the CLI to make requests to the LiteLLM Gateway.

   To sign in through your system browser with OAuth authorization code and PKCE instead, run `lite login --pkce`. That credential renews itself with a refresh token, and `lite auth print-token` hands it to Claude Code, OpenCode, or any OpenAI-compatible client. See [Browser sign-in with PKCE](./cli_sso#browser-sign-in-with-pkce)

3. **Test your authentication**

   ```bash
   lite models list
   ```

   This will list all the models available to you.

## Run coding agents through the proxy

Launch a coding agent with all of its LLM traffic routed through your LiteLLM proxy. Each supported agent is its own command, so there is nothing to remember beyond the agent's name:

```bash
lite claude
lite codex
lite opencode
lite copilot
```

Anything after the agent name is forwarded to the agent untouched, so its own flags keep working:

```bash
lite claude --resume
lite codex exec "summarize the repo"
```

Each command resolves your LiteLLM key (logging in via SSO when none is stored and you are at a terminal; otherwise it reads `LITELLM_PROXY_API_KEY` or `--api-key`), checks the key against the proxy so bad credentials fail right away instead of deep inside the agent, exports the environment variables the agent reads, then replaces itself with the agent process.

The variables are chosen per agent. Claude Code gets `ANTHROPIC_BASE_URL` (the proxy root, so it appends `/v1/messages`) and `ANTHROPIC_AUTH_TOKEN`, with any stray `ANTHROPIC_API_KEY` cleared so the proxy token wins. Codex and OpenCode get `OPENAI_BASE_URL` (the proxy plus `/v1`) and `OPENAI_API_KEY`. Codex ignores `OPENAI_BASE_URL`, so it is additionally pointed at the proxy through a custom provider passed as `-c` config overrides (HTTP/SSE Responses transport, since the proxy does not speak the Responses WebSocket protocol).

GitHub Copilot CLI gets the proxy as its custom model provider so it doesn't need any GitHub sign in. Before launch, `lite copilot` fetches the chat models your key can see on `/v1/models` and writes up to 50 of them, with the context window and output cap the listing gives, to a `litellm-providers-<hash>.json` file in Copilot CLI's home (`~/.copilot`, or `COPILOT_HOME`), then points `COPILOT_PROVIDERS_CONFIG` at it. The `/model` picker then lists them as `litellm/<model>`, so you can switch models inside a session. The file stops at 50 models because Copilot CLI repeats the whole list in every request; when your key can see more, `lite copilot` says so and `--model` still starts on any of them. Models past the 50 are added when a saved Copilot CLI session runs on one, so `/resume` keeps working, or when a custom agent (in Copilot CLI's home, or `.github/agents` or `.claude/agents` in your repo) or Copilot CLI's `settings.json` names one as `litellm/<model>`. A session another terminal starts on such a model after your launch needs a relaunch before you can resume it. The output cap only tells Copilot CLI when to summarize a long session and is not sent as `max_tokens`. The file holds no key (Copilot CLI reads it through `printenv COPILOT_PROVIDER_API_KEY`, which the wrapper exports for the session only), and generated files older than a week are removed on the next launch. Requests go to the proxy's `/v1/chat/completions`.

Copilot CLI won't start on a custom provider without a model, so `lite copilot` starts on the first listed chat model unless you pass `--model my-proxy-model` or export `COPILOT_MODEL`. You can write the proxy's own model name; the wrapper turns it into `litellm/my-proxy-model` and adds it to the file when the listing lacks it, as with a model behind a wildcard route. `--model auto` or `COPILOT_MODEL=auto` starts on the first listed chat model unless the proxy lists a model named `auto`. When the proxy lists none, `lite copilot` says it ignored `auto`; if the proxy serves an `auto` it does not list, such as a hidden alias, start on it with `--model litellm/auto`. On the environment provider described below, Copilot CLI refuses `auto` as a model name, so a proxy model named `auto` needs another name there.

Copilot CLI ignores every `COPILOT_PROVIDER_*` variable once a providers file is named. So when you export one yourself (other than `COPILOT_PROVIDER_API_KEY_COMMAND`), such as `COPILOT_PROVIDER_TYPE=anthropic` to run on `/v1/messages` or `COPILOT_PROVIDER_WIRE_API=responses` for `/v1/responses`, `lite copilot` writes no file and keeps Copilot CLI on the environment provider: it exports `COPILOT_PROVIDER_BASE_URL`, `COPILOT_PROVIDER_TYPE` and your key as both `COPILOT_PROVIDER_API_KEY` and `COPILOT_PROVIDER_BEARER_TOKEN`, the `/model` picker lists no proxy models, and `COPILOT_MODEL` and `--model` take the proxy's model name as is. Launches on Windows, on a Copilot CLI older than 1.0.113, or on one whose `copilot --version` cannot be read stay on the environment provider too. A `COPILOT_PROVIDER_API_KEY_COMMAND` or `COPILOT_PROVIDERS_CONFIG` already in your environment is dropped for the launch, as Copilot CLI would use either one in place of the proxy. When the model list cannot be fetched, or with `--skip-verify`, set `COPILOT_MODEL` or pass `--model` yourself.

`--skip-verify` skips the pre-launch key check, which helps offline or with non-standard auth. It belongs to the wrapper, so put it before the agent's own flags:

```bash
lite claude --skip-verify --resume
```

To pin the model, pass the agent's own model flag (`lite claude --model my-proxy-model`, `lite codex -m my-proxy-model`, or `lite copilot --model my-proxy-model`) or export the variable the agent reads (`ANTHROPIC_MODEL` / `ANTHROPIC_SMALL_FAST_MODEL` for Claude Code, `COPILOT_MODEL` for Copilot CLI); the wrapper preserves anything you already set. Whatever model the agent requests must exist on the proxy, since requests land on the proxy's `/v1/messages` (Anthropic) or `/v1/chat/completions` and `/v1/responses` (OpenAI) endpoints.

To run against a zero-config local proxy with no Docker or database, pass `--local` (and optionally `--local-port <port>`) to `lite claude`, `lite codex`, `lite opencode`, `lite copilot`, or `lite up`. `lite` attaches to an already-running `litellm --local` instance, or auto-spawns one when `litellm[proxy]` is installed, and opens an interactive model picker when no `--model` is passed. See [Local Quickstart](./local_quick_start.md).

### Connect a Claude subscription

<SinceVersion v="1.117.0" />

A proxy admin can add a Claude subscription to the proxy as models with one command. Claude Code must be installed on the computer you run it from.

```bash
lite claude connect
```

It runs the official `claude setup-token`, which signs you in through your browser, stores the token on the proxy as a `claude_subscription` credential named `claude-subscription`, and adds three models on it: `claude-subscription-haiku`, `claude-subscription-sonnet` and `claude-subscription-opus`. When it cannot read the token, it asks you to paste it. Pass `--paste` to skip the sign-in and paste a token made with `claude setup-token` on another computer.

`connect` and `reconnect` need an `https://` proxy URL, since the token works like a password. Plain `http://` works only for a proxy on the same computer.

```bash
lite claude connect work --model claude-sonnet-5-6   # choose the name, and add a model under its own name instead
lite claude status                                   # list subscriptions, their models and expiry
lite claude reconnect work                           # replace the token, keep the models
lite claude disconnect work                          # remove the credential and its models
```

`--model NAME` adds the Claude model called NAME under that name in place of the three defaults, and `--model NAME=CLAUDE_MODEL` adds another Claude model under NAME, as in `--model fast=claude-haiku-5-5`. Repeat the flag for several models. Connect a second account under another name to share the same model names, and the router balances between them like any other deployments.

From `v1.117.0`, an Anthropic deployment can name the subscription credential and also carry its own API key. LiteLLM then spends the subscription first. When Anthropic answers 429 on the subscription, the request is sent again with the deployment's API key, and the subscription is skipped until the time in the 429's `retry-after` or `anthropic-ratelimit-unified-reset` header, or for 60 seconds when neither is present. One wildcard deployment then covers every Claude model on both.

```yaml title="config.yaml"
model_list:
  - model_name: "anthropic/*"
    litellm_params:
      model: "anthropic/*"
      api_key: os.environ/ANTHROPIC_API_KEY
      litellm_credential_name: claude-subscription
```

Only a 429 from Anthropic moves a request to the API key; a 401 or 5xx on the subscription is returned as is. The pause is kept in memory, so each proxy worker learns of a 429 on its own.

The token lasts one year, so run `reconnect` before the expiry `status` shows. `disconnect` does not revoke the token at Anthropic. Revoke it in your Claude account.

Point a client at one of the models, for example `lite claude --model claude-subscription-sonnet`. To pass one of these words to Claude Code as a prompt, put `--` first, as in `lite claude -- status`. To run Claude Code on your own subscription without storing a token on the proxy, see [Claude subscription through gateway](../tutorials/claude_code_gateway.md#claude-subscription).

### The `lite login` credential

The token minted by `lite login` is a short-lived, per-session agent credential, not a managed virtual key. It is scoped to the user and team you authenticated as, inherits that user's and team's models and budgets, and is enforced on the proxy exactly like a virtual key on the same team (guardrails, routing, logging, spend). Spend is tracked against the shared team and user budgets, so running several agents (or logging in more than once) does not give each session its own budget; they all draw down the same team and user allowance, and there is no separate per-session cap.

The credential is intentionally short lived (default 24h, configurable via `LITELLM_CLI_JWT_EXPIRATION_HOURS`) and you'll need to run `lite login` again to refresh it. A change to the user or team's settings will be reflected in the credential with no need for a new sign in <SinceVersion v="1.103.0" />. It won't appear in the Keys UI and can't be rotated mid-session (an admin would end it as per [End a user's session as an admin](./cli_sso#end-a-users-session-as-an-admin)). `lite claude`, `lite codex`, `lite opencode` and `lite copilot` will all work with it on a default deployment. If you do need a long lived, rotatable key that does show up in the Keys UI then you should create a dedicated virtual key in the dashboard and pass that via `--api-key` or `LITELLM_PROXY_API_KEY` instead.

`lite login` keeps the credential in your OS keychain (macOS Keychain, Windows Credential Manager, or Linux Secret Service) under the service `litellm-cli` and the account `credential`. Only the non-secret half lands in `~/.litellm/token.json`: the gateway URL, your user id, email, and role, the auth header name, and the sign-in timestamp. That file is created `0600` inside a `0700` directory. Reaching the keychain needs the `keyring` package, which ships with the `cli` extra, so install with `pip install 'litellm[cli]'` rather than a bare `pip install litellm` or `pip install 'litellm[proxy]'` if you want keychain storage. Code that reads the credential back through `litellm.get_litellm_gateway_api_key()` needs `keyring` for the same reason: without it the call cannot see a keychain entry and returns `None`, even though `lite login` stored one

A machine with no keychain, a headless Linux box for example, keeps the credential in that same owner-only file instead, and so do installs missing `keyring` and shells that set `LITELLM_CLI_DISABLE_KEYRING` to `1`, `true`, `yes`, or `on`, which turns keychain storage off entirely. `lite login` prints where the credential ended up either way. A credential written into `token.json` in plaintext by an older `lite` still authenticates: the next command that reads it moves it into the keychain and takes it out of the file

A credential from `lite login --pkce` also comes with a refresh token: the CLI renews the key on its next use, `lite auth print-token` hands the current key to other tools, and `lite logout` revokes the refresh token on the proxy. Each renewed key goes to the keychain like the one before it, and so does the refresh token that bought it. See [Browser sign-in with PKCE](./cli_sso#browser-sign-in-with-pkce)

When you authenticate to a team during login, or want to move your stored key onto a different team afterward, use `lite teams assign-key` (see [Teams Management](#teams-management)). Inspect or clear the stored credential with:

```bash
lite whoami             # show the authenticated user and the token age
lite auth print-token   # print the current key, renewing a --pkce credential first when needed
lite logout             # clear the keychain entry and the token file, and revoke a --pkce refresh token
```

`lite logout` clears both stores. When the keychain refuses to release the entry, or cannot be reached to check, it warns you and tells you what to do rather than reporting a clean logout

## Main Commands

### Models Management

- List, add, update, get, and delete models on the proxy.
- Example:

  ```bash
  lite models list
  lite models add {{openai_large}} --param model=openai/{{openai_large}} --param api_key=sk-your-key --param max_tokens=2048
  lite models update <model-id> -p rpm=100 -p tags='["prod"]' -i id=<model-id>
  lite models delete <model-id>
  ```

- `lite models add` requires `-p model=<provider>/<model>`, the upstream model the name routes to, and exits with an error without it <SinceVersion v="1.118.0" />.
- On `add` and `update`, a `-p` value that reads as a number, as `true` or `false`, or as a JSON list or object is stored as that type, so `-p max_tokens=2048` stores a number and `-p tags='["prod"]'` stores a list. A parameter that takes text, such as `user`, keeps what you typed as text. To send text that looks like a number for any other parameter, wrap the value in double quotes, like `-p guardrailVersion='"1"'`. A chat parameter that takes only `true` or `false`, like `store`, also takes an environment reference, so `-p store=os.environ/MY_STORE` stores that text and the proxy reads the variable when it loads the model <SinceVersion v="1.118.0" />. A bare `null` is refused.

  [API used (OpenAPI)](https://docs.litellm.ai/api-reference/#tag/model~20management)

### Credentials Management

- List, create, get, and delete credentials for LLM providers. Names can't change, so `update` only sets or clears the display name
- Example:

  ```bash
  lite credentials list
  lite credentials create azure-prod \
    --info='{"custom_llm_provider": "azure"}' \
    --values='{"api_key": "sk-123", "api_base": "https://prod.azure.openai.com"}' \
    --display-name="Azure (prod)"
  lite credentials update azure-prod --display-name="Azure EU (prod)"
  lite credentials update azure-prod --clear-display-name
  lite credentials get azure-cred
  lite credentials delete azure-cred
  ```

  [API used (OpenAPI)](https://docs.litellm.ai/api-reference/#tag/credential~20management)

### Keys Management

- List, generate, delete, and import API keys. To look up a single key, filter `lite keys list` by `--key-alias` or `--key-hash`.
- Example:

  ```bash
  lite keys list
  lite keys generate \
    --models={{openai_large}} \
    --spend=100 \
    --duration=24h \
    --key-alias=my-key
  lite keys list --key-alias my-key
  lite keys delete --keys sk-key1,sk-key2 --key-aliases alias1,alias2
  ```

  `lite keys import` copies keys from another LiteLLM instance into this one. Add `--dry-run` to preview without writing, and `--created-since` (`YYYY-MM-DD` or `YYYY-MM-DD_HH:MM`) to limit the import by creation date:

  ```bash
  lite keys import \
    --source-base-url https://old-proxy.example.com \
    --source-api-key sk-source-admin \
    --created-since 2026-01-01
  ```

  [API used (OpenAPI)](https://docs.litellm.ai/api-reference/#tag/key~20management)

### User Management

- List, create, get info, and delete users.
- Example:

  ```bash
  lite users list
  lite users create \
    --email=user@example.com \
    --role=internal_user \
    --alias="Alice" \
    --team=team1 \
    --max-budget=100.0
  lite users get --id <user-id>
  lite users delete <user-id>
  ```

  [API used (OpenAPI)](https://docs.litellm.ai/api-reference/#tag/Internal~20User~20management)

### Teams Management

- List the teams you belong to, list teams available to join, and assign your current CLI key to a team.
- Example:

  ```bash
  lite teams list
  lite teams available
  lite teams assign-key --team-id team123
  ```

  Running `lite teams assign-key` without `--team-id` prompts you to pick a team interactively.

  [API used (OpenAPI)](https://docs.litellm.ai/api-reference/#tag/team~20management)

### Chat Completions

- Start an interactive streaming chat session with a model on the proxy server. Omit the model to pick one interactively.
- `lite chat` sends a temperature of 0.7 unless you pass `--temperature`, and reasoning models that only accept 1 reject it, so the examples pass `--temperature 1`.
- Example:

  ```bash
  lite chat {{openai_large}} --temperature 1
  lite chat {{openai_large}} --temperature 1 --system "You are a helpful coding assistant"
  ```

  [API used (OpenAPI)](https://docs.litellm.ai/api-reference/#tag/chat~2Fcompletions)

### General HTTP Requests

- Make direct HTTP requests to the proxy server.
- Example:

  ```bash
  lite http request \
    POST /chat/completions \
    --json '{"model": "{{openai_large}}", "messages": [{"role": "user", "content": "Hello"}]}'
  ```

  [All APIs (OpenAPI)](https://docs.litellm.ai/api-reference/#tag/)

### Encryption Migration

- Re-encrypt at-rest credentials into the AES-256-GCM (`v2:gcm:`) format. This is an admin operation; start the proxy with `general_settings.encryption_algorithm: aes-256-gcm` first. The migration is idempotent and resumable, so it is safe to re-run after an interruption.
- Example:

  ```bash
  lite encryption migrate --check    # read-only residual scan, no writes
  lite encryption migrate --dry-run  # run the walkers without writing changes
  lite encryption migrate            # perform the migration
  ```

  `--check` reports how many legacy values remain; a residual of `0` means everything is on the new format.

## Environment Variables

- `LITELLM_PROXY_URL`: Base URL of the proxy server
- `LITELLM_PROXY_API_KEY`: API key for authentication

## Examples

1. **List all models:**

   ```bash
   lite models list
   ```

2. **Add a new model:**

   ```bash
   lite models add {{openai_large}} --param model=openai/{{openai_large}} --param api_key=sk-123
   ```

3. **Create a credential:**

   ```bash
   lite credentials create azure-prod \
     --info='{"custom_llm_provider": "azure"}' \
     --values='{"api_key": "sk-123", "api_base": "https://prod.azure.openai.com"}'
   ```

4. **Generate an API key:**

   ```bash
   lite keys generate \
     --models={{openai_large}} \
     --spend=100 \
     --duration=24h \
     --key-alias=my-key
   ```

5. **Interactive chat:**

   ```bash
   lite chat {{openai_large}} \
     --temperature 1 \
     --system "You are a helpful coding assistant"
   ```

6. **Custom HTTP request:**

   ```bash
   lite http request \
     POST /chat/completions \
     --json '{"model": "{{openai_large}}", "messages": [{"role": "user", "content": "Hello"}]}'
   ```

## Error Handling

The CLI will display error messages for:

- Server not accessible
- Authentication failures
- Invalid parameters or JSON
- Nonexistent models/credentials
- Any other operation failures

Use the `--debug` flag for detailed debugging output.

For full command reference and advanced usage, see the [CLI README](https://github.com/BerriAI/litellm/blob/main/litellm/proxy/client/cli/README.md).
