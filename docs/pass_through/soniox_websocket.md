# Soniox realtime WebSocket passthrough

<SinceVersion v="1.117.0" />

Connect to `wss://<proxy>/soniox?model=soniox-rt` via a LiteLLM virtual key that can call `soniox-rt`. Send the standard Soniox setup frame with the backend model name (e.g. `stt-rt-v6`) followed by the audio and control frames. LiteLLM provides its Soniox API key and passes on the transcript and terminal frames.

Send the virtual key in the `Authorization: Bearer <key>` header, in the `x-litellm-api-key` header, or in the header that `litellm_key_header_name` names. A browser client that cannot set headers can offer the subprotocol `openai-insecure-api-key.<key>` together with a non-secret subprotocol such as `soniox`. A key sent only in the setup frame's `api_key` field is refused with HTTP 403.

```yaml
model_list:
  - model_name: soniox-rt
    litellm_params:
      model: soniox/stt-rt-v6
```

Set `SONIOX_API_KEY` on the proxy. `SONIOX_REALTIME_API_BASE` sets the upstream WebSocket URL (defaults to `wss://stt-rt.soniox.com/transcribe-websocket`). These proxy settings define the upstream credential and URL for all native Soniox sessions. Deployment level `api_key` and `api_base` must match those settings if provided.

Use `?model=` to select a LiteLLM model group. If you don't specify one then LiteLLM picks the first group your key can use, preferring groups backed by a model with no scheduled deprecation and then the latest deprecation date. Among groups that rank the same it picks the one whose name sorts last, so pass `?model=` when more than one group fits. The setup frame must name the backend that is selected for that group.

Send the setup frame as the first message within 10 seconds of connecting. LiteLLM closes the socket with code `1008` if no setup frame arrives in time or if the first message is a keepalive or another control frame, so start keepalives after the setup frame.

## Helm split deployments

The Helm chart routes `/soniox` to the gateway on ALB and ingress-nginx. Azure Application Gateway allows 100 path rules per URL map, so on `ingress.controller: appgw` the chart leaves `/soniox` out and you add it yourself:

```yaml
ingress:
  extraPaths:
    - path: /soniox
      pathType: Exact
      service: gateway
```

If `ingress.extraPaths` already lists `/soniox` on any controller, the chart keeps your entry and adds no route of its own.

## Why the proxy refuses a connection

- The group must contain an eligible proxy-wide Soniox realtime deployment with a positive per-second price. Wildcard and team-only deployments are excluded. Model access, blocked deployment settings, endpoint restrictions, routing filters and region restrictions all still apply. The eligible deployments in the group must agree on the region, backend model and price.
- The route will not allow deployment specific concurrency limits, budgets, rate quotas or named credentials. This applies to `max_parallel_requests`, `max_budget`, `rpm`, `tpm`, `itpm`, `otpm`, `rpd`, `tpd` and `litellm_credential_name`. Router provider budgets and tag based deployment routing will also result in a refusal.
- If an applicable guardrail, moderation callback or policy is in place that the native relay cannot run then we'll refuse. This includes deployment-level guardrails and `default_on` guardrails that apply to the request. Check the proxy log for the reason for the refusal.
- A proxy wide parallel request limit or a key parallel limit imposed by the old limiter will result in a refusal. A supported virtual key parallel limit will close sessions after approximately 59 minutes. LiteLLM will close an active socket with code `4001` when that time is reached or when the virtual key or JWT has expired.

## Spend and setup limits

LiteLLM bills the longer of the upstream stream time (including idle time and keepalives) and the audio duration Soniox reports it processed, and records the charge when the stream ends. An open stream can therefore go over its budget before the spend is actually recorded. A virtual key's `tpm_limit` doesn't limit Soniox streams, since a stream records no tokens. Use `rpm_limit`, a parallel request limit, or a budget instead. The native route will not allow a setup with custom context, translation or agent text as Soniox charges separately for those. An empty context string is treated as no context.
