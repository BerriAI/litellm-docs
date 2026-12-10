# AWS Key Management (KMS)

<EnterpriseFeature />

LiteLLM has two ways to keep secrets encrypted with AWS KMS. [Startup decryption (v2)](#startup-decryption-v2) decrypts environment variables when the proxy starts, and it is the one to use for new deployments. [Hosted keys (v1)](#hosted-keys-v1) decrypts selected `os.environ/` references from `config.yaml`.

## Startup decryption (v2)

You store each secret as a KMS ciphertext in the proxy's environment. When the proxy starts, it decrypts every value marked for KMS and writes the plaintext back into its own environment before it reads the config, connects to the database, or starts workers. Anything that reads an environment variable after that point sees the plaintext, including `DATABASE_URL`, `LITELLM_MASTER_KEY`, `LITELLM_SALT_KEY`, provider keys, and `os.environ/<NAME>` references in `config.yaml`.

### Requirements

The proxy needs an Enterprise license in `LITELLM_LICENSE`, or the license itself encrypted as `LITELLM_SECRET_AWS_KMS_LITELLM_LICENSE`. Without either, the proxy does not start.

The proxy's AWS identity needs `kms:Decrypt` on the key, and whoever encrypts the values needs `kms:Encrypt`. LiteLLM uses the standard boto3 credential chain, so an instance role, an IRSA or ECS task role, a profile, or `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` / `AWS_SESSION_TOKEN` all work. If the proxy cannot get credentials or a decrypt fails, it exits at startup.

Use a symmetric KMS key and encrypt without an encryption context. LiteLLM sends only the ciphertext to KMS, so a value encrypted with a context does not decrypt.

### 1. Encrypt each secret

The environment value is the base64 `CiphertextBlob`, which is what the AWS CLI prints.

```bash
aws kms encrypt \
  --region us-west-2 \
  --key-id alias/litellm \
  --plaintext fileb://<(printf %s "$LITELLM_MASTER_KEY") \
  --query CiphertextBlob \
  --output text
```

Repeat this for each secret. `printf %s` keeps a trailing newline out of the encrypted value.

### 2. Set the environment

```bash
export USE_AWS_KMS="True"
export AWS_REGION_NAME="us-west-2"
export LITELLM_LICENSE="<your-license>"

export LITELLM_SECRET_AWS_KMS_LITELLM_MASTER_KEY="AQICAHh..."
export LITELLM_SECRET_AWS_KMS_DATABASE_URL="AQICAHh..."
export LITELLM_SECRET_AWS_KMS_ANTHROPIC_API_KEY="AQICAHh..."
```

`USE_AWS_KMS` must be the exact string `True`, and `AWS_REGION_NAME` must be the key's region. A variable named `LITELLM_SECRET_AWS_KMS_<NAME>` is decrypted into `<NAME>`, so the example above sets `LITELLM_MASTER_KEY`, `DATABASE_URL` and `ANTHROPIC_API_KEY`. Keep the underscore after `KMS`. You can also keep the original name and prefix the value with `aws_kms/`, for example `ANTHROPIC_API_KEY="aws_kms/AQICAHh..."`.

Only mark values that are KMS ciphertexts. If one marked value fails to decode or decrypt, the proxy does not start. A plaintext that is exactly `True` or `False` also stops startup in current releases, so encrypt string secrets such as keys, URLs and passwords.

### 3. Reference the secrets and start the proxy

Decrypted provider keys are read like any other environment variable.

```yaml
model_list:
  - model_name: claude
    litellm_params:
      model: anthropic/claude-opus-5-5
      api_key: os.environ/ANTHROPIC_API_KEY
```

```bash
litellm --config config.yaml
```

Decryption runs once in the `litellm` command, before uvicorn, gunicorn, hypercorn or granian start, so every worker inherits the plaintext values. If you serve the ASGI app another way, nothing is decrypted. Because values are decrypted only at startup, disabling or revoking the KMS key does not affect a proxy that is already running. It takes effect at the next restart.

## Protect stored MCP credentials with KMS

LiteLLM encrypts every MCP credential it writes to the database with a key derived from `LITELLM_SALT_KEY`. This covers server credentials such as `auth_value` and OAuth client secrets, BYOK keys, per-user environment variables, per-user OAuth tokens, and stored auth profiles. LiteLLM does not send each credential to KMS. To put these credentials under a KMS key, encrypt the salt key with [startup decryption (v2)](#startup-decryption-v2).

```bash
export USE_AWS_KMS="True"
export AWS_REGION_NAME="us-west-2"
export LITELLM_LICENSE="<your-license>"
export LITELLM_SECRET_AWS_KMS_LITELLM_SALT_KEY="AQICAHh..."
```

Remove any plaintext `LITELLM_SALT_KEY` from the environment. Stored credentials then decrypt only in a proxy that could call `kms:Decrypt` at startup. A proxy with no AWS credentials does not start, and a copy of the database is unreadable without the salt key.

For an existing deployment, encrypt the salt key you already use. LiteLLM cannot re-encrypt stored credentials under a new salt key, so changing its value makes every stored credential unreadable. Rotating or replacing the KMS key is safe, because only the ciphertext of the same salt key changes.

MCP servers defined in `config.yaml` are never written to the database. Encrypt their tokens directly and reference them with `os.environ/`.

```yaml
mcp_servers:
  github:
    url: https://api.githubcopilot.com/mcp
    transport: "http"
    auth_type: "bearer_token"
    auth_value: os.environ/GITHUB_MCP_TOKEN
```

```bash
export LITELLM_SECRET_AWS_KMS_GITHUB_MCP_TOKEN="AQICAHh..."
```

## Hosted keys (v1)

Store an encrypted value in the environment and list it in `hosted_keys`. LiteLLM decrypts it with KMS when it resolves the `os.environ/` reference.

```bash
export LITELLM_MASTER_KEY="djZ9xjVaZ..." # ENCRYPTED KEY
export AWS_REGION_NAME="us-west-2"
```

```yaml
general_settings:
  key_management_system: "aws_kms"
  key_management_settings:
    hosted_keys: ["LITELLM_MASTER_KEY"] # WHICH KEYS ARE STORED ON KMS
```

v1 does not decrypt values that LiteLLM reads straight from the environment, such as `LITELLM_SALT_KEY`. Use v2 for those.
