---
description: Learn how to enable FIPS mode in LiteLLM, what it currently supports, and what's still being worked on.
---

# FIPS Mode (Work in Progress)

<SinceVersion v="1.110.0" />

:::danger[FIPS support is not yet complete]
FIPS mode is still under development, and some of the changes on this page aren't in a stable release yet. Some setups aren't supported with FIPS mode on, and a few features run part of their cryptography outside the FIPS module. Both are listed under [Known Limitations](#known-limitations).

**FIPS mode is intended for new deployments only.** Enabling it on an existing deployment is not supported. Existing passwords, encrypted secrets, and tokens will not be migrated: password rows and secrets stored without FIPS mode can't be read with it on.

LiteLLM itself is not FIPS 140-3 certified. Instead, it relies on FIPS 140-3 validated cryptographic modules: the OpenSSL FIPS provider of the environment for Python, and the AWS-LC FIPS module that the FIPS build compiles into LiteLLM's Rust layer.
:::

## Enabling FIPS Mode

To enable FIPS mode, add the following to your LiteLLM configuration:

```yaml
general_settings:
  fips_mode: true
```

<SinceVersion v="1.113.3" /> You can also set `LITELLM_FIPS_MODE=true` in the process environment. Only `true` (case-insensitive, surrounding spaces ignored) enables it, and setting another value never disables `general_settings.fips_mode: true`. Prefer `LITELLM_FIPS_MODE=true` in the process environment when startup makes AWS calls before the config file is loaded, such as fetching a config from S3, KMS decryption, AWS Secrets Manager reads during config load, or RDS IAM login tokens. Both the proxy and the Rust gateway read `LITELLM_FIPS_MODE`; in Helm or Terraform deployments that configure each component separately, set it on both so they derive the same at-rest encryption keys.

When enabled, LiteLLM checks the cryptographic environment during startup. The proxy will refuse to start if:

- Python's OpenSSL is not running with the FIPS provider enabled and `default_properties = fips=yes`.
- The `cryptography` library is not using a working FIPS provider.
- `LITELLM_SALT_KEY` is not set or is shorter than 14 bytes. FIPS mode derives its encryption keys from it, and never from the master key.
- `fips_mode` is not set to a valid boolean, or references an environment variable that is missing.

If any of these checks fail, LiteLLM raises a `FipsModeError` explaining the issue.

The master key must also be at least 14 characters. Startup doesn't check it, but FIPS mode signs Admin UI login cookies, invite links, and other HS256 tokens with it, and they fail with `general_settings.fips_mode is on and needs an HMAC key of at least 112 bits` when it is shorter.

## What Changes in FIPS Mode

With FIPS mode on, Admin UI passwords are hashed with PBKDF2, and logins are checked one at a time, so a burst of logins queues. Stored secrets are encrypted with AES-256-GCM, whatever `encryption_algorithm` says, under keys derived with KBKDF from `LITELLM_SALT_KEY`. MCP session and OAuth bridge keys are derived with KBKDF too, so rotating `LITELLM_SALT_KEY` ends open MCP sessions. <SinceVersion v="1.113.3" /> MCP OAuth bridge (`dcr_bridge: true`) grants are also sealed with the FIPS provider's AES-256-GCM; bridge tokens issued before upgrading are refused with 401 and clients must sign in again. HS256 tokens are signed with the FIPS provider's HMAC.

<SinceVersion v="1.113.3" /> AWS Signature Version 4 signing runs inside the FIPS module for both LiteLLM's Rust signer (via `aws-sigv4` on the AWS-LC FIPS module) and Python botocore (`v4`, `v4-query`, `s3v4`, and `s3v4-query`, replacing `awscrt` with OpenSSL's one-shot HMAC). Botocore signing requires an AWS secret access key of at least 10 characters; shorter keys fail with `fips_mode needs an AWS secret access key of at least 10 characters`.

Outbound TLS from Python uses TLS 1.2 or newer without RSA key exchange or ChaCha20. If `SSL_SECURITY_LEVEL` leaves no TLS 1.2 cipher, only TLS 1.3 is offered and servers that only speak TLS 1.2 fail. The Rust layer's TLS runs in the AWS-LC FIPS module and ignores `SSL_ECDH_CURVE=X25519` and ChaCha20 cipher suites. In the FIPS build, JWT authentication refuses RSA keys under 2048 bits or with an odd number of bits.

### UI plugin keys

In FIPS mode, the proxy derives each [UI plugin](./plugins.md)'s session-claim key with KBKDF in the FIPS module, not with the `HMAC-SHA256(LITELLM_SALT_KEY, plugin_name)` key on the plugins page. On v1.112.0 and later, compute the plugin's key on the proxy host with this command, replacing `my-plugin` with the plugin's name, and give the result to the plugin as `PLUGIN_AUTH_KEY`:

```bash
python -c 'import base64,os; from cryptography.hazmat.primitives import hashes; from cryptography.hazmat.primitives.kdf.kbkdf import KBKDFHMAC, CounterLocation, Mode; \
print(base64.urlsafe_b64encode(KBKDFHMAC(hashes.SHA256(), Mode.CounterMode, 32, 4, 4, CounterLocation.BeforeFixed, b"litellm-plugin:session-claim:", b"my-plugin", None).derive(os.environ["LITELLM_SALT_KEY"].encode())).decode())'
```

The plugin decrypts its claims the same way as without FIPS mode.

## Known Limitations

FIPS support is still being implemented, so some setups aren't supported yet.

### PostgreSQL logins

FIPS mode doesn't support SCRAM-SHA-256 or MD5 Postgres logins. SCRAM-SHA-256 is the default Postgres password method, and every database client LiteLLM uses computes these hashes outside the FIPS module: Prisma's engines, LiteLLM's Rust database pool, libpq for the migration steps at startup, and the in-container PgBouncer.

The only supported login is the `password` method over TLS. The client sends the password inside a TLS connection that the FIPS module encrypts, and computes no password hash of its own. In `pg_hba.conf`, allow LiteLLM's database user only over TLS:

```text
hostssl  litellm  litellm_user  all  password
host     litellm  litellm_user  all  reject
```

`DATABASE_URL` must verify the server's certificate, so the password only goes to your Postgres server. Prisma reads `sslcert` as the CA that signed the server's certificate:

```bash
DATABASE_URL="postgresql://<user>:<password>@<host>:5432/<dbname>?sslmode=require&sslcert=/path/to/ca.pem&sslaccept=strict"
```

TLS client certificates (`cert` in `pg_hba.conf` with `sslidentity` in `DATABASE_URL`) aren't supported. The migration lock connects through libpq without the certificate, so the proxy stops at startup with `connection requires a valid client certificate`. The in-container PgBouncer (`LITELLM_PGBOUNCER_ENABLED`) isn't supported either, because it logs the workers in with SCRAM-SHA-256.

### Encrypted Redis client keys

When Redis requires a client certificate and `ssl_keyfile` is a PKCS#8 `ENCRYPTED PRIVATE KEY` unlocked by `ssl_password`, the FIPS build of LiteLLM decrypts that key inside the FIPS module. It refuses a key that the module can't decrypt as an approved service. That covers keys encrypted with `des-ede3-cbc` or `scrypt`, keys whose PBKDF2 uses `hmacWithSHA224`, and keys whose PBKDF2 uses a salt under 16 bytes, fewer than 1,000 iterations, or an `ssl_password` under 14 bytes.

OpenSSL 3.0 and 3.1 write an 8-byte salt by default, so re-encrypt their keys with OpenSSL 3.2 or newer and an `ssl_password` of at least 14 characters:

```bash
openssl pkcs8 -topk8 -v2 aes-256-cbc -v2prf hmacWithSHA256 -in client.key -out client-fips.key
```

LiteLLM still starts with a refused key and logs `Redis is not usable from the Rust stores, their state stays in memory` with the reason. Until you replace the key, the stores in LiteLLM's Rust layer, such as rate limits, spend counters, and router cooldowns, keep their state in each instance's memory instead of Redis, so each instance enforces its own limits.

### Operations that run outside the FIPS module

The following operations work with FIPS mode on, but part of their cryptography runs outside the FIPS 140-3 validated module. If your policy requires every cryptographic operation to use the module, don't use these features.

**AWS Signature Version 4.** <SinceVersion v="1.113.3" /> LiteLLM's Rust SigV4 signer (Bedrock calls on `/v1/messages`, ElastiCache IAM tokens for Redis, STS role assumption, and `s3_v2` signing) and Python botocore SigV4 (Bedrock calls on `/v1/chat/completions`, the `s3` logging callback, Secrets Manager, KMS, STS, and RDS IAM tokens) now run inside the FIPS module. The remaining AWS signing and checksum paths that still run outside the module are: `s3_v2` `Content-MD5` upload checksums, SigV4a (S3 Multi-Region Access Points, which stays in `awscrt`), `requests_aws4auth` (Bedrock knowledge-base ingestion), Bedrock realtime signing, and startup AWS calls signed before config load when FIPS mode is set only via `general_settings.fips_mode: true` instead of `LITELLM_FIPS_MODE=true` in the process environment.

**Google Cloud credentials sourced from AWS.** When `vertex_credentials` holds a Workload Identity Federation credential (`"type": "external_account"`) whose `credential_source` is AWS, LiteLLM signs an AWS `GetCallerIdentity` request with Signature Version 4 to get a Google access token. On routes the Rust layer serves, such as Vertex AI calls on `/v1/messages`, that signature, including its SHA-256 hashes, is computed outside the module. On other routes, Google's Python auth library computes its HMAC with `hmac.new`, the same way botocore does.

## What's Next

We're working on publishing a prebuilt LiteLLM FIPS Docker image. We'll update this page when it's available.
