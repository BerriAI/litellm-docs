---
description: Turn on FIPS mode so LiteLLM runs its cryptography in FIPS 140-3 validated modules, and see what it changes and what it doesn't cover.
---

# FIPS Mode

<SinceVersion v="1.110.0" />

FIPS mode makes LiteLLM run its cryptography in FIPS 140-3 validated modules: the OpenSSL FIPS provider of the environment for Python, and the AWS-LC FIPS module that the FIPS build compiles into LiteLLM's Rust layer. LiteLLM itself is not FIPS 140-3 certified. This page shows how to turn FIPS mode on, what it changes, and which setups and operations it doesn't cover.

:::warning[New deployments only]
Turn FIPS mode on for a new deployment. Turning it on for an existing deployment isn't supported: passwords, encrypted secrets, and tokens stored without FIPS mode can't be read with it on, and nothing migrates them.
:::

## Turn on FIPS mode

Set `fips_mode` in `config.yaml`:

```yaml
general_settings:
  fips_mode: true
```

<SinceVersion v="1.113.3" /> You can set `LITELLM_FIPS_MODE=true` in the process environment instead. Use it when startup makes AWS calls before the config file is read, such as fetching the config from S3, KMS decryption, AWS Secrets Manager reads during config load, or RDS IAM login tokens. Only `true` turns it on, in any letter case, and no value of it turns off `fips_mode: true` in the config. The proxy and the Rust gateway both read it, so in Helm or Terraform deployments that configure each component separately, set it on both, or they derive different keys for stored secrets.

FIPS mode also needs a salt key and a master key of at least 14 bytes each:

```shell
export LITELLM_SALT_KEY="sk-$(openssl rand -hex 32)"
export LITELLM_MASTER_KEY="sk-$(openssl rand -hex 32)"
```

FIPS mode derives its encryption keys from `LITELLM_SALT_KEY`, and never from the master key, so keep the salt key stable and backed up. The master key signs Admin UI login cookies, invite links, and other HS256 tokens. With a shorter one, they fail with `general_settings.fips_mode is on and needs an HMAC key of at least 112 bits`.

## Startup checks

With FIPS mode on, the proxy checks the cryptographic environment at startup. It refuses to start with a `FipsModeError` that says what to fix when:

| Check | Refuses to start when |
|---|---|
| Python's OpenSSL | The FIPS provider isn't enabled with `default_properties = fips=yes` |
| `cryptography` library | It isn't using a working FIPS provider |
| `LITELLM_SALT_KEY` | It isn't set, or is shorter than 14 bytes |
| `fips_mode` | It isn't a boolean, or references an environment variable that is missing |

Startup doesn't check the master key's length.

## What FIPS mode changes

| Area | With FIPS mode on |
|---|---|
| Admin UI passwords | Hashed with PBKDF2. Logins are checked one at a time, so a burst of logins queues |
| Stored secrets | Encrypted with AES-256-GCM whatever `encryption_algorithm` says, under keys derived with KBKDF from `LITELLM_SALT_KEY` |
| MCP sessions | Keys derived with KBKDF from `LITELLM_SALT_KEY`, so rotating it ends open MCP sessions |
| MCP OAuth bridge | Keys derived with KBKDF from `LITELLM_SALT_KEY`. <SinceVersion v="1.113.3" /> Grants with `dcr_bridge: true` are sealed with the FIPS provider's AES-256-GCM, and bridge tokens issued before the upgrade are refused with 401, so clients sign in again |
| HS256 tokens | Signed with the FIPS provider's HMAC |
| AWS Signature Version 4 | <SinceVersion v="1.113.3" /> Signed inside the FIPS module, by LiteLLM's Rust signer and by botocore. botocore needs an AWS secret access key of at least 10 characters, and fails with `fips_mode needs an AWS secret access key of at least 10 characters` otherwise |
| Outbound TLS from Python | TLS 1.2 or newer, without RSA key exchange or ChaCha20. If `SSL_SECURITY_LEVEL` leaves no TLS 1.2 cipher, only TLS 1.3 is offered, and servers that only speak TLS 1.2 fail |
| TLS in the Rust layer | Runs in the AWS-LC FIPS module, and ignores `SSL_ECDH_CURVE=X25519` and ChaCha20 cipher suites |
| JWT authentication | Refuses RSA keys under 2048 bits or with an odd number of bits |
| UI plugin session claims | Encrypted with a key derived with KBKDF, see [UI plugin keys](#ui-plugin-keys) |

### UI plugin keys

In FIPS mode, the proxy derives each [UI plugin](./plugins.md)'s session-claim key with KBKDF in the FIPS module, not with the `HMAC-SHA256(LITELLM_SALT_KEY, plugin_name)` key on the plugins page. On v1.112.0 and later, compute the plugin's key on the proxy host with this command, replacing `my-plugin` with the plugin's name, and give the result to the plugin as `PLUGIN_AUTH_KEY`:

```bash
python -c 'import base64,os; from cryptography.hazmat.primitives import hashes; from cryptography.hazmat.primitives.kdf.kbkdf import KBKDFHMAC, CounterLocation, Mode; \
print(base64.urlsafe_b64encode(KBKDFHMAC(hashes.SHA256(), Mode.CounterMode, 32, 4, 4, CounterLocation.BeforeFixed, b"litellm-plugin:session-claim:", b"my-plugin", None).derive(os.environ["LITELLM_SALT_KEY"].encode())).decode())'
```

The plugin decrypts its claims the same way as without FIPS mode.

## Setups FIPS mode doesn't support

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

## Operations outside the FIPS module

These operations work with FIPS mode on, but part of their cryptography runs outside the FIPS 140-3 validated module. If your policy requires every cryptographic operation to use the module, don't use them.

### AWS signing

From v1.113.3, LiteLLM signs AWS Signature Version 4 requests inside the module, with these exceptions:

- **Startup calls with config-only FIPS mode.** With `fips_mode: true` only in `config.yaml`, AWS calls made before the config is read, such as fetching the config from S3, KMS decryption, and RDS IAM login tokens, are signed outside the module. Set `LITELLM_FIPS_MODE=true` to cover them.
- **SigV4a.** Requests to S3 Multi-Region Access Points are signed by `awscrt`.
- **Bedrock knowledge-base ingestion and Bedrock realtime.** They sign with their own code, `requests_aws4auth` for knowledge-base ingestion.
- **`s3_v2` uploads.** The `s3_v2` logging callback computes each upload's `Content-MD5` checksum outside the module.

Before v1.113.3, every AWS signature, from LiteLLM's Rust layer and from botocore, was computed outside the module.

### Google Cloud credentials sourced from AWS

When `vertex_credentials` holds a Workload Identity Federation credential (`"type": "external_account"`) whose `credential_source` is AWS, LiteLLM signs an AWS `GetCallerIdentity` request to get a Google access token. On routes the Python layer serves, Google's Python auth library computes that signature's HMAC with `hmac.new`, outside the FIPS provider's HMAC service. Before v1.113.3, routes the Rust layer serves, such as Vertex AI calls on `/v1/messages`, also signed it outside the module.

To keep Vertex AI logins inside the module, use a service account key in `vertex_credentials`, or a Workload Identity Federation credential whose `credential_source` is a `file` or `url` holding an OIDC token from a non-AWS identity provider, with or without `service_account_impersonation_url`. Neither signs an AWS request.
