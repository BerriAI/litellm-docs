import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import Image from '@theme/IdealImage';

# MCP - AWS SigV4 Auth

LiteLLM can sign requests to an MCP server on Amazon Bedrock AgentCore Runtime or to an AgentCore Gateway that exposes tools backed by Lambda. MCP clients authenticate to LiteLLM with a LiteLLM key. LiteLLM signs the upstream request with its AWS credentials.

## Why SigV4?

AWS services authenticate requests using [Signature Version 4](https://docs.aws.amazon.com/general/latest/gr/signature-version-4.html), a per-request signing protocol that includes the request body in the cryptographic signature. This works differently from static-header auth types (`api_key`, `bearer_token`, etc.), which send the same header on every request.

LiteLLM's `aws_sigv4` auth type handles this automatically: every outgoing MCP request is signed with your AWS credentials before it's sent.

## Quick Start

The configuration below uses an AgentCore Runtime invocation URL. If your function is a Lambda target behind AgentCore Gateway, follow [Call a GPU-backed Lambda tool from Moyai](#gpu-backed-lambda-tool) for the gateway URL and IAM permissions.

<Tabs>
<TabItem value="ui" label="LiteLLM UI">

1. Navigate to **MCP Servers** and click **Add New MCP Server**
2. Set the transport to **Streamable HTTP**
3. Select **AWS SigV4** as the authentication type
4. Fill in your AWS credentials:

<Image
  img={require('../img/mcp_aws_sigv4_ui.png')}
  style={{width: '80%', display: 'block', margin: '0'}}
/>

<br/>

| Field | Required | Description |
|-------|----------|-------------|
| **AWS Region** | Yes | AWS region for SigV4 signing (e.g., `us-east-1`) |
| **AWS Service Name** | No | Defaults to `bedrock-agentcore` |
| **AWS Access Key ID** | No | Falls back to boto3 credential chain if blank |
| **AWS Secret Access Key** | No | Required if Access Key ID is provided |
| **AWS Session Token** | No | Only needed for temporary STS credentials |
| **AWS Role ARN** | No | IAM role ARN for STS AssumeRole (e.g., `arn:aws:iam::123456789012:role/MyRole`). If set, LiteLLM assumes this role before signing |
| **AWS Session Name** | No | Session name for the AssumeRole call — appears in CloudTrail. Auto-generated if omitted |

Once created, LiteLLM will sign every outgoing MCP request with SigV4. The server's tools appear automatically in the MCP Tools list.

**Editing credentials:** When editing an existing SigV4 server, leave credential fields blank to keep the current values. Only fields you fill in will be updated.

</TabItem>
<TabItem value="config" label="config.yaml">

### 1. Set AWS credentials

```bash
export AWS_ACCESS_KEY_ID="AKIA..."
export AWS_SECRET_ACCESS_KEY="..."
export AWS_REGION_NAME="us-east-1"
```

### 2. Add your AgentCore MCP server to config.yaml

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY

mcp_servers:
  my_agentcore_mcp:
    url: "https://bedrock-agentcore.us-east-1.amazonaws.com/runtimes/<url-encoded-ARN>/invocations"
    transport: "http"
    auth_type: "aws_sigv4"
    aws_role_name: os.environ/AWS_ROLE_ARN          # IAM role to assume (recommended)
    aws_session_name: "litellm-prod"                 # optional — for CloudTrail auditing
    aws_region_name: "us-east-1"
    aws_service_name: "bedrock-agentcore"
```

:::info[URL encoding]

The AgentCore runtime ARN must be URL-encoded in the `url` field. For example:

```
arn:aws:bedrock-agentcore:us-east-1:123456789012:runtime/my-mcp-server
```

becomes:

```
arn%3Aaws%3Abedrock-agentcore%3Aus-east-1%3A123456789012%3Aruntime%2Fmy-mcp-server
```

:::

### 3. Start the proxy

```bash
litellm --config config.yaml
```

</TabItem>
</Tabs>

## Use the MCP tools

Once configured, your AgentCore MCP tools are available through LiteLLM like any other MCP server:

```bash title="List available tools"
curl http://localhost:4000/mcp-rest/tools/list \
  -H "Authorization: Bearer $LITELLM_API_KEY"
```

```bash title="Call a tool"
curl http://localhost:4000/mcp-rest/tools/call \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "server_id": "my_agentcore_mcp",
    "name": "my_agentcore_mcp-your_tool_name",
    "arguments": {"key": "value"}
  }'
```

See [MCP REST API](./mcp_rest_api.md) for tool naming, `server_id` formats, and common mistakes.

## Call a GPU-backed Lambda tool from Moyai {#gpu-backed-lambda-tool}

The Moyai agent can run on a CPU Lambda MicroVM while a separate Lambda function runs the GPU workload. If your team already exposes the tool through an IAM-authorized AgentCore Gateway, start at step 2.

### 1. Expose the Lambda function as an MCP tool

Deploy a [GPU-accelerated Event Function on Lambda Managed Instances](https://docs.aws.amazon.com/lambda/latest/dg/lambda-managed-instances-gpu-getting-started.html). Create an AgentCore Gateway with IAM inbound authorization (`AWS_IAM`). Add the function as a Lambda target with a tool name, description, and input schema that matches the handler. The handler receives the tool arguments and returns a JSON result. [Lambda target setup and example tool schemas](https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/gateway-add-target-lambda.html)

| AWS identity | Required permission |
| --- | --- |
| IAM role LiteLLM uses to sign requests | `bedrock-agentcore:InvokeGateway` on this gateway ARN. [Gateway caller policy](https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/gateway-inbound-auth.html) |
| AgentCore Gateway service role | `lambda:InvokeFunction` on the target function ARN. For a cross-account function, also grant this role access in the function's resource policy. [Lambda target permissions](https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/gateway-prerequisites-permissions.html) |

### 2. Register the gateway in LiteLLM

Get the exact MCP endpoint with the AWS CLI. Set `AWS_REGION` and `GATEWAY_ID` to the Region and ID of your AgentCore Gateway. [AWS CLI `get-gateway`](https://docs.aws.amazon.com/cli/latest/reference/bedrock-agentcore-control/get-gateway.html)

```bash
aws bedrock-agentcore-control get-gateway \
  --region "$AWS_REGION" --gateway-identifier "$GATEWAY_ID" \
  --query gatewayUrl --output text
```

In **MCP Servers → Add New MCP Server**, name the server `gpu_tools`, paste the returned URL (including `/mcp`), choose **Streamable HTTP** and **AWS SigV4**, and enter the gateway's Region. The equivalent `config.yaml` entry below uses the proxy's AWS credential chain. Replace the sample URL and Region with yours.

```yaml
mcp_servers:
  gpu_tools:
    url: "https://<gateway-id>.gateway.bedrock-agentcore.us-east-1.amazonaws.com/mcp"
    transport: "http"
    auth_type: "aws_sigv4"
    aws_region_name: "us-east-1"
    aws_service_name: "bedrock-agentcore"
```

### 3. Verify the user's key, then call the tool from Moyai

[Grant the server and tool to the user's LiteLLM virtual key or team](./mcp_grant_access.md). With that user's key in `LITELLM_API_KEY` and the proxy's base URL in `LITELLM_URL` (for example, `https://litellm.example.com`), list the tools the user can call.

```bash
curl --fail-with-body "$LITELLM_URL/mcp-rest/tools/list?server_id=gpu_tools" \
  -H "Authorization: Bearer $LITELLM_API_KEY"
```

Copy the tool's `name` from the response. AgentCore includes the target name in it. For example, a target named `textures` with a tool named `histogram` can expose `textures___histogram`. If its schema accepts `asset_id`, test it with an asset the handler can read. Substitute the name and arguments from your own tool.

```bash
curl --fail-with-body "$LITELLM_URL/mcp-rest/tools/call" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"server_id":"gpu_tools","name":"textures___histogram","arguments":{"asset_id":"sample"}}'
```

In Moyai, open **Settings → Connections** and connect the LiteLLM proxy URL with that same virtual key. For an existing connection, click **Refresh capabilities**. Select the connection in a private chat and ask, for example, “Use the histogram tool on asset `sample` and return its result.” If the tool lacks the MCP `readOnlyHint` annotation or sets it to `false`, turn off **Read only** for the connection and review the approval before the call. [Moyai gateway connections](https://github.com/BerriAI/moyai/blob/main/docs/litellm-gateway.md)

If discovery fails, check the LiteLLM grant, the value of `gatewayUrl`, the signing Region, and the caller role's `InvokeGateway` permission. If the tool appears but the call fails, check the Gateway service role's permission to invoke the Lambda target, the arguments against the tool schema, and the function logs.

## Config Reference

| Field | Required | Description |
|-------|----------|-------------|
| `url` | Yes | AgentCore Runtime invocation URL (with URL-encoded runtime ARN), or the `gatewayUrl` returned by AgentCore Gateway (ends in `/mcp`) |
| `transport` | Yes | Must be `"http"` |
| `auth_type` | Yes | Must be `"aws_sigv4"` |
| `aws_access_key_id` | No | AWS access key. Supports `os.environ/VAR_NAME`. Falls back to boto3 credential chain if omitted |
| `aws_secret_access_key` | No | AWS secret key. Supports `os.environ/VAR_NAME`. Falls back to boto3 credential chain if omitted |
| `aws_region_name` | Yes | AWS region (e.g., `us-east-1`) |
| `aws_service_name` | No | AWS service name for signing. Defaults to `bedrock-agentcore` |
| `aws_session_token` | No | AWS session token for temporary credentials. Supports `os.environ/VAR_NAME` |
| `aws_role_name` | No | IAM role ARN for STS AssumeRole. Supports `os.environ/VAR_NAME`. When set, LiteLLM calls `sts:AssumeRole` to get temporary credentials before signing |
| `aws_session_name` | No | Session name for the AssumeRole call (appears in CloudTrail). Auto-generated if omitted. Supports `os.environ/VAR_NAME` |

## How It Works

LiteLLM uses an `httpx.Auth` subclass (`MCPSigV4Auth`) that hooks into the HTTP request lifecycle:

1. For every outgoing MCP request, the auth handler computes a SHA-256 hash of the request body
2. It creates a SigV4 signature using your AWS credentials, the request URL, headers, and body hash
3. The signed `Authorization` and `x-amz-date` headers are added to the request
4. AWS validates the signature and processes the MCP request

This happens automatically, with no manual token management.

## Using Temporary Credentials (STS)

If you use AWS STS temporary credentials (e.g., from IAM roles or SSO), include the session token:

```yaml title="config.yaml with STS credentials" showLineNumbers
mcp_servers:
  my_agentcore_mcp:
    url: "https://bedrock-agentcore.us-east-1.amazonaws.com/runtimes/<url-encoded-ARN>/invocations"
    transport: "http"
    auth_type: "aws_sigv4"
    aws_access_key_id: os.environ/AWS_ACCESS_KEY_ID
    aws_secret_access_key: os.environ/AWS_SECRET_ACCESS_KEY
    aws_session_token: os.environ/AWS_SESSION_TOKEN
    aws_region_name: "us-east-1"
    aws_service_name: "bedrock-agentcore"
```

## Using IAM Role Assumption (AssumeRole)

For production environments where your LiteLLM instance authenticates via an IAM role (e.g., EKS pod role, EC2 instance profile), you can configure `aws_role_name` to have LiteLLM call `sts:AssumeRole` before signing MCP requests:

```yaml title="config.yaml with AssumeRole" showLineNumbers
mcp_servers:
  my_agentcore_mcp:
    url: "https://bedrock-agentcore.us-east-1.amazonaws.com/runtimes/<url-encoded-ARN>/invocations"
    transport: "http"
    auth_type: "aws_sigv4"
    aws_role_name: "arn:aws:iam::123456789012:role/BedrockAgentCoreRole"
    aws_session_name: "litellm-prod"    # optional
    aws_region_name: "us-east-1"
    aws_service_name: "bedrock-agentcore"
```

LiteLLM uses the ambient credentials (pod role, instance profile, or env vars) to call `sts:AssumeRole`, then signs MCP requests with the assumed role's temporary credentials.

You can also combine `aws_role_name` with explicit access keys. The keys are then used as the source identity for the AssumeRole call:

```yaml title="config.yaml with AssumeRole + explicit source keys" showLineNumbers
mcp_servers:
  my_agentcore_mcp:
    url: "https://bedrock-agentcore.us-east-1.amazonaws.com/runtimes/<url-encoded-ARN>/invocations"
    transport: "http"
    auth_type: "aws_sigv4"
    aws_role_name: os.environ/AWS_ROLE_ARN
    aws_access_key_id: os.environ/AWS_ACCESS_KEY_ID
    aws_secret_access_key: os.environ/AWS_SECRET_ACCESS_KEY
    aws_region_name: "us-east-1"
```

:::tip
For most Kubernetes deployments, you only need `aws_role_name` and `aws_region_name`; the pod's IAM role provides the source credentials automatically.
:::

## Troubleshooting

### 403 Forbidden from AWS

- Verify your AWS credentials are valid and not expired
- Check that `aws_region_name` matches the region in your AgentCore URL
- Ensure `aws_service_name` is set to `bedrock-agentcore`
- If using STS credentials, confirm `aws_session_token` is set and not expired

### AssumeRole AccessDenied

If you get `AccessDenied` when using `aws_role_name`:

- Verify the role ARN is correct
- Check that the trust policy on the target role allows your source identity to assume it
- If running on EKS, ensure the pod's service account is annotated with the correct IAM role
- Check CloudTrail for the failed `sts:AssumeRole` call to see the exact error

### Health check errors on startup

SigV4-authenticated MCP servers skip the standard health check on proxy startup. This is expected, and the proxy will still sign requests correctly when tools are invoked.

### "botocore not found" error

Install the `botocore` package:

```bash
uv add botocore
```

`botocore` is used for SigV4 credential handling and is required when using `aws_sigv4` auth.
