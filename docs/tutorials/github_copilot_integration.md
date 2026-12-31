import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# GitHub Copilot / VS Code

This tutorial shows two ways to use LiteLLM Proxy from VS Code's chat. The [LiteLLM extension](#option-1-litellm-extension-for-vs-code) adds your gateway as a language model provider, so the chat model picker lists the models your key can reach, with each model's price and a reasoning effort control. The [Copilot proxy override](#option-2-route-github-copilot-through-litellm) instead points GitHub Copilot's own traffic at the proxy.

:::info

The proxy override section is based on [Sergio Pino's guide](https://dev.to/spino327/calling-github-copilot-models-from-openhands-using-litellm-proxy-1hl4) for calling GitHub Copilot models through LiteLLM Proxy.

:::

## Benefits of using VS Code chat with LiteLLM

When you use VS Code chat with LiteLLM you get the following benefits:

**Developer Benefits:**
- Universal Model Access: Use any LiteLLM supported model (Anthropic, OpenAI, Vertex AI, Bedrock, etc.) from the VS Code chat model picker.
- Higher Rate Limits & Reliability: Load balance across multiple models and providers to avoid hitting individual provider limits, with fallbacks to ensure you get responses even if one provider fails.

**Proxy Admin Benefits:**
- Centralized Management: Control access to all models through a single LiteLLM proxy instance without giving your developers API Keys to each provider.
- Budget Controls: Set spending limits and track costs across all VS Code usage.

## Prerequisites

Before you begin, ensure you have:
- A running LiteLLM Proxy instance
- A LiteLLM Proxy API key, or a gateway where users [sign in through SSO](#sign-in-with-sso-instead-of-a-virtual-key)
- VS Code 1.115 or newer with the GitHub Copilot Chat extension (the chat view and model picker come from it)

## Option 1: LiteLLM extension for VS Code

The extension lives in the LiteLLM repository under [`vscode-extension/`](https://github.com/BerriAI/litellm/tree/main/litellm/vscode-extension). It reads the gateway's `GET /model_group/info` for the SSO sign-in or key you use, so the picker shows exactly the chat models that key can use, each with its input and output price per 1M tokens. Models whose gateway entry lists `supported_reasoning_efforts` get a Reasoning Effort option in the model picker, and the effort you pick is sent as `reasoning_effort` on every request to that model. Requests go to `POST /v1/chat/completions` as streaming chat completions with tools and images passed through, so routing, fallbacks, guardrails, and spend tracking all apply as usual.

### Step 1: Build and install the extension

```bash
git clone https://github.com/BerriAI/litellm.git
cd litellm/litellm/vscode-extension
npm ci
npm run package
code --install-extension litellm-vscode-*.vsix
```

Every push to `main` that touches the extension also builds a `litellm-vscode` artifact on the [VS Code Extension workflow](https://github.com/BerriAI/litellm/actions/workflows/test-vscode-extension.yml), which you can download and install the same way.

### Step 2: Connect to your gateway

Version 2.0.0 of the extension signs in to the gateway from VS Code. Run `LiteLLM: Sign In` from the Command Palette, or click **Sign in** on the Get started page that opens after the install. Enter the gateway URL (for example `https://litellm.example.com`) when VS Code asks for it, then finish the sign-in.

These user settings control the sign-in. They are machine-wide, so a workspace cannot change them.

| Setting | Default | Description |
| --- | --- | --- |
| `litellm.gatewayUrl` | empty | Address of the gateway. `LiteLLM: Sign In` asks for it when it is empty |
| `litellm.signIn` | `sso` | `sso` signs in through the browser. `key` asks for a LiteLLM virtual key |
| `litellm.connectCopilotSeat` | `true` | After you sign in, offers to connect your GitHub Copilot seat when the gateway has models that run on one |

The status bar then shows the budget that runs out first. Click it for budget details, to refresh the models, or to sign out. `LiteLLM: Sign Out` also revokes an SSO sign-in on the gateway.

To add a second gateway or a second key, run `Chat: Manage Language Models`, click **Add Models**, select **LiteLLM**, and enter a name, the gateway URL, and a virtual key. The key is stored in VS Code's secret storage. If **LiteLLM** is missing, check in the Extensions view that the extension is installed and enabled in the current profile, then run `Developer: Reload Window`.

### Sign in with SSO instead of a virtual key

With `litellm.signIn` set to `sso`, `LiteLLM: Sign In` opens the gateway's sign-in page in your browser, where you sign in at your identity provider and pick the team to attribute requests to. The extension keeps the sign-in in VS Code's secret storage and renews it in the background, so developers paste no key. The picker lists the chat models that user and team can reach, and spend is logged against the signed-in user.

SSO sign-in needs a gateway that serves `/.well-known/litellm-cli-auth` (LiteLLM v1.99.0 or newer) at an `https` URL. Plain `http` works only for a gateway on `localhost`. On an older gateway, the extension asks for a virtual key instead. In VS Code in the browser, such as Codespaces, SSO sign-in cannot finish, so set `litellm.signIn` to `key` there. To cut off a developer's access as an admin, see [End a user's session as an admin](../proxy/cli_sso#end-a-users-session-as-an-admin).

### Connect a GitHub Copilot seat

Models that run on each developer's own [GitHub Copilot](../providers/github_copilot.md) seat need that seat connected to the gateway. Run `LiteLLM: Connect GitHub Copilot Seat`. The extension copies a code and opens GitHub's device page, where you paste the code and authorize. The gateway must run LiteLLM <SinceVersion v="1.107.0" /> or newer.

When the seat is not connected and the gateway answers from a fallback model, the extension shows a warning. Set `expose_fallback_errors_to_caller: true` in the proxy's `general_settings` so the warning can give the exact reason.

### Set the gateway for every developer

Platform admins can push one JSON policy with an MDM tool, so developers never type a URL. Policy values win over the user's own settings.

| OS | Location |
| --- | --- |
| macOS | File `/Library/Application Support/LiteLLM/vscode-policy.json` |
| Windows | Registry value `Policy` (REG_SZ) under `HKLM\SOFTWARE\Policies\LiteLLM\VSCode`, holding the same JSON |
| Linux | File `/etc/litellm/vscode-policy.json` |

```json title="vscode-policy.json"
{
  "litellm.gatewayUrl": "https://litellm.example.com",
  "litellm.signIn": "sso",
  "litellm.lockConnection": true,
  "litellm.connectCopilotSeat": true,
  "litellm.organization": "Platform Engineering"
}
```

`litellm.lockConnection` limits the extension to that gateway and turns off provider groups that developers add by hand. It needs `litellm.gatewayUrl`. `litellm.organization` is the name the extension shows as the source of the gateway setting. A policy that is not valid JSON, or has a bad value for one of these keys, stops the extension from sending any request until an admin fixes it. In Remote-SSH, WSL, and dev container windows the extension runs on the remote machine, so put the policy there too. VS Code's built-in models stay in the picker, so hide them through your GitHub Copilot organization policy.

### Step 3: Pick a model and its reasoning effort

Open the chat view and click the model name in the toolbar. The gateway's models are listed with their price per 1M tokens, and hovering a model shows its context limits and the reasoning efforts it supports. After picking a model that supports reasoning efforts, the model picker shows a Reasoning Effort option whose choices are the efforts the gateway reports for that model plus `Gateway default`, which sends no `reasoning_effort` and lets the proxy's own default apply.

### Keeping the list current

Run `LiteLLM: Refresh Models` after the gateway's model list or pricing changes. To rotate the key of a connection you added by hand, use the gear on its row in the Language Models editor and pick `Update API Key`; `Delete` removes the connection, and `Open in Language Models (JSON)` opens the entry to change its URL. If the stored key is ever lost, the editor shows a `missing its API key` row for that connection until you update the key.

## Option 2: Route GitHub Copilot through LiteLLM

This route keeps GitHub Copilot's own model picker and sends Copilot's traffic through the proxy instead. It needs a GitHub Copilot subscription (Individual, Business, or Enterprise) on top of the prerequisites above.

### Step 1: Install LiteLLM

Install LiteLLM with proxy support:

```bash
uv tool install litellm[proxy]
```

### Step 2: Configure LiteLLM Proxy

Create a `config.yaml` file with your model configurations:

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: {{openai_large}}
      api_key: os.environ/OPENAI_API_KEY
  
  - model_name: {{anthropic}}
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

### Step 3: Start LiteLLM Proxy

Start the proxy server:

```bash
litellm --config config.yaml --port 4000
```

### Step 4: Configure GitHub Copilot

Configure GitHub Copilot to use your LiteLLM proxy. Add the following to your VS Code `settings.json`:

```json
{
  "github.copilot.advanced": {
    "debug.overrideProxyUrl": "http://localhost:4000",
    "debug.testOverrideProxyUrl": "http://localhost:4000"
  }
}
```

### Step 5: Test the Integration

Restart VS Code and test GitHub Copilot. Your requests will now be routed through LiteLLM Proxy, giving you access to LiteLLM's features like:
- Request/response logging
- Rate limiting
- Cost tracking
- Model routing and fallbacks

## Advanced

### Use Anthropic, OpenAI, Bedrock, etc. models from VS Code

Both options route to whatever the proxy config lists, so you can reach any provider by configuring different models in your LiteLLM Proxy config:

<Tabs>
<TabItem value="anthropic" label="Anthropic">

Route requests to Claude Sonnet:

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: {{anthropic}}
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

</TabItem>
<TabItem value="openai" label="OpenAI">

Route requests to `{{openai_large}}`:

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: {{openai_large}}
      api_key: os.environ/OPENAI_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

</TabItem>
<TabItem value="bedrock" label="Bedrock">

Route requests to Claude on Bedrock:

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: bedrock-claude
    litellm_params:
      model: bedrock/us.anthropic.{{anthropic}}
      aws_access_key_id: os.environ/AWS_ACCESS_KEY_ID
      aws_secret_access_key: os.environ/AWS_SECRET_ACCESS_KEY
      aws_region_name: us-east-1

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

</TabItem>
<TabItem value="multi-provider" label="Multi-Provider Load Balancing">

All deployments with the same model_name will be load balanced. In this example we load balance between OpenAI and Anthropic:

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: {{openai_large}}
      api_key: os.environ/OPENAI_API_KEY
  - model_name: {{openai_large}}  # Same model name for load balancing
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY

router_settings:
  routing_strategy: simple-shuffle

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

</TabItem>
</Tabs>

With this configuration, VS Code chat requests are routed through LiteLLM to your configured provider(s) with load balancing and fallbacks.

## Troubleshooting

If you encounter issues:

1. **No LiteLLM models in the picker**: the picker only lists model groups whose mode is `chat` and that the configured key can access; check `GET /model_group/info` with that key, then run `LiteLLM: Refresh Models`. A window in Restricted Mode shows "Models unavailable" until you trust the workspace
2. **`missing its API key` row in the Language Models editor**: the stored key was lost; use the gear on the connection's row and pick `Update API Key`
3. **GitHub Copilot not using proxy**: Verify the proxy URL is correctly configured in VS Code settings and that LiteLLM proxy is running
4. **Authentication errors**: Ensure your master key is valid and API keys for providers are correctly set
5. **Connection errors**: Check that your LiteLLM Proxy is accessible at `http://localhost:4000`

## Credits

The proxy override route is based on the work by [Sergio Pino](https://dev.to/spino327) from his original article: [Calling GitHub Copilot models from OpenHands using LiteLLM Proxy](https://dev.to/spino327/calling-github-copilot-models-from-openhands-using-litellm-proxy-1hl4). Thank you for the foundational work! 
