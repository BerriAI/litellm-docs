# Soniox realtime WebSocket passthrough

<SinceVersion v="1.115.0" />

Connect to `wss://<proxy>/soniox?model=soniox-rt` via a LiteLLM virtual key that can call `soniox-rt`. Send the standard Soniox setup frame with the backend model name (e.g. `stt-rt-v6`) followed by the audio and control frames. LiteLLM provides its Soniox API key and passes on the transcript and terminal frames.

```yaml
model_list:
  - model_name: soniox-rt
    litellm_params:
      model: soniox/stt-rt-v6
```

Set `SONIOX_API_KEY` on the proxy. `SONIOX_REALTIME_API_BASE` sets the upstream WebSocket URL (defaults to `wss://stt-rt.soniox.com/transcribe-websocket`). These proxy settings define the upstream credential and URL for all native Soniox sessions. Deployment level `api_key` and `api_base` must match those settings if provided.

Use `?model=` to select a LiteLLM model group. If you don't specify one then LiteLLM prefers a group which is backed by a model that has no scheduled deprecation. If there are multiple groups that are equally valid then you must explicitly name the group. The setup frame must name the backend that is selected for that group.

## Why the proxy refuses a connection

- The group must contain an eligible proxy-wide Soniox realtime deployment with a positive per-second price. Wildcard and team-only deployments are excluded. Model access, blocked deployment settings, endpoint restrictions, routing filters and region restrictions all still apply. The eligible deployments in the group must agree on the region, backend model and price.
- The route will not allow deployment specific concurrency limits, budgets, rate quotas or named credentials. This applies to `max_parallel_requests`, `max_budget`, `rpm`, `tpm`, `itpm`, `otpm`, `rpd`, `tpd` and `litellm_credential_name`. Router provider budgets and tag based deployment routing will also result in a refusal.
- If an applicable guardrail, moderation callback or policy is in place that the native relay cannot run then we'll refuse. This includes deployment-level guardrails and `default_on` guardrails that apply to the request. Check the proxy log for the reason for the refusal.
- A proxy wide parallel request limit or a key parallel limit imposed by the old limiter will result in a refusal. A supported virtual key parallel limit will close sessions after approximately 59 minutes. LiteLLM will close an active socket with code `4001` when that time is reached or when the virtual key or JWT has expired.

## Spend and setup limits

LiteLLM bills for upstream stream time (including idle time and keepalives) and records the charge when the stream ends. An open stream can therefore go over its budget before the spend is actually recorded. The native route will not allow a setup with custom context, translation or agent text as Soniox charges separately for those. An empty context string is treated as no context.
