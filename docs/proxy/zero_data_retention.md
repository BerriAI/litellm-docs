---
title: Zero Data Retention
---

<SinceVersion v="1.114.0" />

LiteLLM Zero Data Retention (ZDR) applies provider-specific controls on supported inference requests and disables LiteLLM's response cache for those requests. Logging callbacks receive redacted request and response content with usage, cost, model, and call identifiers intact. Spend logs record `zdr: true` and `zdr_controls`. In-process streaming guardrails still receive content so they can evaluate it. Your provider account, project, models, and features must still meet the provider's retention requirements.

## Apply the policy to every deployment

```yaml
litellm_settings:
  zdr: true
```

In a database-backed dashboard, open **Router Settings → General**, turn on **Zero Data Retention**, and click **Update** on that row. LiteLLM saves the setting in the database. Other workers pick it up through their settings refresh. Use `GET /zdr/status` to check the effective gateway setting.

When the gateway setting is on, deployments cannot turn it off. A value of `zdr: false` on a deployment does not override it. LiteLLM rejects routed requests on endpoints outside the policy and deployments without a known control or an explicit administrator attestation. It also rejects provider pass-through and provider resource creation, including RAG ingestion, file uploads, batches, vector stores, and fine-tuning jobs. Open WebSocket relays close with a policy violation before forwarding another client frame once gateway ZDR takes effect.

## Apply the policy to one deployment

```yaml
model_list:
  - model_name: elevenlabs-eu
    litellm_params:
      model: elevenlabs/eleven_multilingual_v2
      api_base: https://api.eu.residency.elevenlabs.io
      api_key: os.environ/ELEVENLABS_API_KEY
      zdr: true
```

In the dashboard, open **Models + Endpoints**. Use **Zero Data Retention** when adding or editing a deployment. If gateway ZDR is on, the switch already shows on with **Inherited from gateway setting**. Only a proxy admin can set or retain an explicit deployment attestation. For providers that depend on an account-level agreement, verify eligibility before setting it.

## Provider controls

| Provider | What LiteLLM applies | What you configure with the provider |
| --- | --- | --- |
| ElevenLabs | Sends `enable_logging=false` on HTTP speech (including streaming) and batch transcription. The configured EU hostname is preserved. | [Zero Retention Mode](https://elevenlabs.io/docs/overview/administration/zero-retention-mode) requires eligible Enterprise access; [EU residency](https://elevenlabs.io/docs/overview/administration/data-residency) is separate. |
| OpenAI | Sends `store: false` on Chat Completions and Responses, and rejects prompt cache retention other than the default in-memory mode. | [Approved ZDR for the organization or project](https://platform.openai.com/docs/guides/your-data). The request field alone does not remove abuse-monitoring retention. |
| Azure OpenAI | Sends `store: false` on Chat Completions and Responses, and rejects prompt cache retention other than the default in-memory mode. | Check [modified abuse monitoring](https://learn.microsoft.com/en-us/legal/cognitive-services/openai/data-privacy) and deployment eligibility. |
| Vertex AI and Gemini | Rejects explicit context caching and Google Search or Maps grounding on covered generation routes with HTTP 400. | Check [Vertex AI ZDR prerequisites](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/vertex-ai-zero-data-retention). Vertex AI and Gemini API have separate terms. |
| Anthropic | Adds no request field. Requires `litellm_params.zdr: true` as an administrator attestation. | Verify [Anthropic's organization-level ZDR and exclusions](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention). |

## Validate a response

LiteLLM does not follow upstream redirects, mirror prompts to silent experimental deployments, or accept request-level destination overrides for ZDR requests. ZDR also rejects background Responses requests before allocating polling state.

Successful ZDR-enforced responses include `x-litellm-zdr: enforced`, `x-litellm-zdr-controls` (for example, `elevenlabs:enable_logging=false`), and an Ed25519-signed compact JWS in `x-litellm-zdr-receipt`. If LiteLLM cannot verify the outbound provider request, it returns an error instead of an unsigned success. The receipt includes `scope: "outbound_request_controls"` and binds the call ID, model, provider, applied control, timestamp, and SHA-256 of the outbound URL and body. The hash input is the byte length of the UTF-8 URL as an eight-byte big-endian integer, the URL bytes, then the body bytes. A receipt does not verify provider-side deletion, abuse-monitoring retention, or project eligibility. In particular, an OpenAI receipt can verify `store: false` without verifying whether the project has approved ZDR.

Set `LITELLM_ZDR_SIGNING_KEY` to the contents of an unencrypted Ed25519 PEM private key. Use the same key on all workers if they must verify each other's receipts. If it is unset, each process generates its own key and logs a warning; those keys do not survive restarts.

GET `/zdr/public_key` returns the public keys. POST `/zdr/verify` with `{"receipt": "<RECEIPT>"}` to check a receipt against the current key. An invalid signature returns HTTP 400. To verify offline with a trusted public key response and Python's `cryptography` package:

```python
import base64
import json

from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey

def decode(part):
    return base64.urlsafe_b64decode(part + "=" * (-len(part) % 4))

def verify(token, trusted_jwks):
    protected, payload, signature = token.split(".")
    header = json.loads(decode(protected))
    if header["alg"] != "EdDSA":
        raise ValueError("Unexpected receipt algorithm")
    key = next(jwk for jwk in trusted_jwks["keys"] if jwk["kid"] == header["kid"])
    public_key = Ed25519PublicKey.from_public_bytes(decode(key["x"]))
    public_key.verify(decode(signature), f"{protected}.{payload}".encode("ascii"))
    return json.loads(decode(payload))
```
