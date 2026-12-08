---
description: Learn how to enable FIPS mode in LiteLLM, what it currently supports, and what's still being worked on.
---

# FIPS Mode (Work in Progress)

<SinceVersion v="1.109.0" />

:::danger[FIPS support is not yet complete]
FIPS mode is still under development. While LiteLLM can check whether it is running in a FIPS-enabled environment, not all cryptographic operations have been updated to use FIPS-approved algorithms. Some features may fail when FIPS mode is enabled.

**FIPS mode is intended for new deployments only.** Enabling it on an existing deployment is not supported. Existing passwords, encrypted secrets, and tokens will not be migrated.

LiteLLM itself is not FIPS 140-3 certified. Instead, it relies on FIPS 140-3 validated cryptographic modules provided by the underlying environment.
:::

## Enabling FIPS Mode

To enable FIPS mode, add the following to your LiteLLM configuration:

```yaml
general_settings:
  fips_mode: true
```

When enabled, LiteLLM checks the cryptographic environment during startup. The proxy will refuse to start if:

- Python's OpenSSL is not running with the FIPS provider enabled and `default_properties = fips=yes`.
- The `cryptography` library is not using a working FIPS provider.
- `fips_mode` is not set to a valid boolean, or references an environment variable that is missing.

If any of these checks fail, LiteLLM raises a `FipsModeError` explaining the issue.

## Known Limitations

FIPS support is still being implemented, so some functionality is not yet compatible with FIPS-enabled environments.

Currently, the following operations may fail:

- **Admin UI passwords:** Password hashing and verification still use `scrypt`, which is not available through the OpenSSL FIPS provider.
- **MCP authentication:** MCP gateway session tokens and OAuth bridge tokens derive their keys using `scrypt`.
- **MCP server creation:** Some Python builds, including Chainguard's FIPS-enabled Python, block the BLAKE2b hashing used when creating MCP servers through the API.

There is also a known issue with the startup check. It currently expects MD5 to be unavailable, but some FIPS environments allow MD5 for non-security purposes. As a result, the check rejects Chainguard FIPS images using their default `CHAINGUARD_LEGACY_ALLOWED=1` setting, even when the FIPS provider is enabled.

### PostgreSQL logins

SCRAM-SHA-256, the default Postgres password method, and MD5 compute their hashes outside the FIPS module in every database client LiteLLM uses: Prisma's engines, LiteLLM's Rust database pool, libpq for the migration lock at startup, and the in-container PgBouncer. For a FIPS deployment, have Postgres check LiteLLM's database user with the `password` method over TLS instead. The client then sends the password inside a TLS connection that the FIPS module encrypts, and computes no password hash of its own.

In `pg_hba.conf`, allow that user only over TLS:

```text
hostssl  litellm  litellm_user  all  password
host     litellm  litellm_user  all  reject
```

Then make `DATABASE_URL` verify the server's certificate, so the password only goes to your Postgres server. Prisma reads `sslcert` as the CA that signed the server's certificate:

```bash
DATABASE_URL="postgresql://<user>:<password>@<host>:5432/<dbname>?sslmode=require&sslcert=/path/to/ca.pem&sslaccept=strict"
```

TLS client certificates (`cert` in `pg_hba.conf` with `sslidentity` in `DATABASE_URL`) don't work yet. The migration lock connects through libpq without the certificate, so the proxy stops at startup with `connection requires a valid client certificate`. Also leave `LITELLM_PGBOUNCER_ENABLED` unset, because the in-container PgBouncer logs the workers in with SCRAM-SHA-256 and doesn't accept client certificates.

### Encrypted Redis client keys

When Redis requires a client certificate and `ssl_keyfile` is a PKCS#8 `ENCRYPTED PRIVATE KEY` unlocked by `ssl_password`, the FIPS build of LiteLLM decrypts that key inside the FIPS module. It refuses a key that the module can't decrypt as an approved service. That covers keys encrypted with `des-ede3-cbc` or `scrypt`, keys whose PBKDF2 uses `hmacWithSHA224`, and keys whose PBKDF2 uses a salt under 16 bytes, fewer than 1,000 iterations, or an `ssl_password` under 14 bytes.

OpenSSL 3.0 and 3.1 write an 8-byte salt by default, so re-encrypt their keys with OpenSSL 3.2 or newer and an `ssl_password` of at least 14 characters:

```bash
openssl pkcs8 -topk8 -v2 aes-256-cbc -v2prf hmacWithSHA256 -in client.key -out client-fips.key
```

LiteLLM still starts with a refused key and logs `Redis is not usable from the Rust stores, their state stays in memory` with the reason. Until you replace the key, the stores in LiteLLM's Rust layer, such as rate limits, spend counters, and router cooldowns, keep their state in each instance's memory instead of Redis, so each instance enforces its own limits.

### Operations that run outside the FIPS module

The following operations work with FIPS mode on, but part of their cryptography runs outside the FIPS 140-3 validated module. If your policy requires every cryptographic operation to use the module, don't use these features.

**AWS Signature Version 4.** LiteLLM signs some AWS requests in its Rust layer, including Bedrock calls on `/v1/messages` and S3 logging uploads. The SHA-256 hashes of those signatures run in the module, but the HMAC-SHA-256 steps run in a Rust implementation outside it. Bedrock calls on `/v1/chat/completions` are signed by the AWS SDK for Python (botocore), which computes each HMAC with Python's `hmac.new`. That HMAC runs in OpenSSL outside the FIPS provider's HMAC service.

**Google Cloud credentials sourced from AWS.** When `vertex_credentials` holds a Workload Identity Federation credential (`"type": "external_account"`) whose `credential_source` is AWS, LiteLLM signs an AWS `GetCallerIdentity` request with Signature Version 4 to get a Google access token. That signature, including its SHA-256 hashes, is computed outside the module.

**A dedicated LiteLLM FIPS Docker image is not available yet.**

## What's Next

We're working on a dedicated LiteLLM FIPS Docker image. We'll update this page when it's available.
