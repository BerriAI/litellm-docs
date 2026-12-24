---
title: "Provider Error Guides"
description: "Troubleshoot common LLM provider errors from AWS Bedrock, OpenAI, Anthropic, Azure OpenAI, and Vertex AI with LiteLLM retries, cooldowns, and automatic fallbacks."
sidebar_label: "Provider Error Guides"
slug: /errors
keywords:
  [
    llm error codes,
    provider errors,
    litellm troubleshooting,
    rate limit fallback,
    automatic failover,
  ]
---

{/* keep-version-note */}

# Provider Error Guides

When an upstream LLM provider rejects a request, LiteLLM normalizes the failure into an OpenAI-compatible exception class and preserves the provider name (`<Provider>Exception`) in `error.message`. These guides explain how to diagnose specific provider errors, distinguish upstream failures from gateway limits, and configure automatic retries, deployment cooldowns, and cross-provider fallbacks in both the LiteLLM AI Gateway (`config.yaml`) and the Python SDK (`Router`).

If you are not sure whether an error came from LiteLLM or an upstream provider, start with [Diagnosing Errors](/docs/proxy/error_diagnosis). For the full HTTP payload schema, response headers, and streaming error behavior, see the [Error Reference](/docs/proxy/error_reference) and [Exception Mapping](/docs/exception_mapping).

## AWS Bedrock

| Error | Status | LiteLLM Exception | Guide |
|---|---|---|---|
| `ThrottlingException` | 429 | `litellm.RateLimitError` | [AWS Bedrock ThrottlingException](/docs/errors/bedrock/throttling-exception) |
| `AccessDeniedException` | 403 | `litellm.PermissionDeniedError` | [AWS Bedrock AccessDeniedException](/docs/errors/bedrock/access-denied-exception) |
| `ValidationException` | 400 | `litellm.BadRequestError` / `ContextWindowExceededError` | [AWS Bedrock ValidationException](/docs/errors/bedrock/validation-exception) |
| `ServiceUnavailableException` / `ModelTimeoutException` | 503 / 408 | `litellm.ServiceUnavailableError` / `Timeout` | [AWS Bedrock ServiceUnavailable & Timeouts](/docs/errors/bedrock/service-unavailable-timeout) |

## OpenAI

| Error | Status | LiteLLM Exception | Guide |
|---|---|---|---|
| `RateLimitError` / `insufficient_quota` | 429 | `litellm.RateLimitError` | [OpenAI 429 RateLimitError](/docs/errors/openai/rate-limit-error) |
| `context_length_exceeded` | 400 | `litellm.ContextWindowExceededError` | [OpenAI context_length_exceeded](/docs/errors/openai/context-length-exceeded) |
| `invalid_api_key` | 401 | `litellm.AuthenticationError` | [OpenAI 401 invalid_api_key](/docs/errors/openai/invalid-api-key) |
| `content_policy_violation` | 400 | `litellm.ContentPolicyViolationError` | [OpenAI content_policy_violation](/docs/errors/openai/content-policy-violation) |
| `server_error` / `server_is_overloaded` | 500 / 503 | `litellm.InternalServerError` / `ServiceUnavailableError` | [OpenAI 500 & 503 Server Errors](/docs/errors/openai/server-error) |

## Anthropic

| Error | Status | LiteLLM Exception | Guide |
|---|---|---|---|
| `overloaded_error` | 529 | `litellm.InternalServerError` | [Anthropic 529 overloaded_error](/docs/errors/anthropic/overloaded-error) |
| `rate_limit_error` | 429 | `litellm.RateLimitError` | [Anthropic 429 rate_limit_error](/docs/errors/anthropic/rate-limit-error) |
| `invalid_request_error` | 400 | `litellm.BadRequestError` / `ContextWindowExceededError` | [Anthropic 400 invalid_request_error](/docs/errors/anthropic/invalid-request-error) |
| `authentication_error` / `permission_error` | 401 / 403 | `litellm.AuthenticationError` / `PermissionDeniedError` | [Anthropic 401 & 403 Auth Errors](/docs/errors/anthropic/authentication-error) |
| `content filtering policy` | 400 | `litellm.ContentPolicyViolationError` | [Anthropic Content Filtering Policy](/docs/errors/anthropic/content-filtering-policy) |

## Azure OpenAI

| Error | Status | LiteLLM Exception | Guide |
|---|---|---|---|
| `ResponsibleAIPolicyViolation` / `content_filter` | 400 | `litellm.ContentPolicyViolationError` | [Azure OpenAI Content Filter Error](/docs/errors/azure/content-filter) |
| `DeploymentNotFound` | 404 | `litellm.NotFoundError` | [Azure OpenAI 404 DeploymentNotFound](/docs/errors/azure/deployment-not-found) |
| `RateLimitError` (PTU & PayGo) | 429 | `litellm.RateLimitError` | [Azure OpenAI 429 RateLimitError](/docs/errors/azure/rate-limit-error) |
| `Unauthorized` / RBAC errors | 401 / 403 | `litellm.AuthenticationError` / `APIError` (403) | [Azure OpenAI 401 & 403 Auth Errors](/docs/errors/azure/authentication-error) |

## Google Vertex AI & Gemini

| Error | Status | LiteLLM Exception | Guide |
|---|---|---|---|
| `RESOURCE_EXHAUSTED` | 429 | `litellm.RateLimitError` | [Vertex AI 429 RESOURCE_EXHAUSTED](/docs/errors/vertex-ai/resource-exhausted) |
| `PERMISSION_DENIED` / `UNAUTHENTICATED` | 403 / 401 | `litellm.BadRequestError` / `PermissionDeniedError` / `AuthenticationError` | [Vertex AI 403 PERMISSION_DENIED & Auth](/docs/errors/vertex-ai/permission-denied) |
| `INVALID_ARGUMENT` | 400 | `litellm.BadRequestError` / `ContextWindowExceededError` | [Vertex AI 400 INVALID_ARGUMENT](/docs/errors/vertex-ai/invalid-argument) |
| `NOT_FOUND` | 404 | `litellm.NotFoundError` | [Vertex AI 404 NOT_FOUND](/docs/errors/vertex-ai/not-found) |
