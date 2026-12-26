---
description: url-date-slash-restore is a LiteLLM proxy callback that puts back URLs whose date path a model rewrote, such as /2025/11/19/ written as /2025-11-19/.
---

# url-date-slash-restore

:::tip

This is community maintained. Please make an issue at https://github.com/Harry-2546/url-date-slash-restore/issues if you run into a bug.

:::

[url-date-slash-restore](https://github.com/Harry-2546/url-date-slash-restore) is an MIT-licensed Python package for a copying error seen with Qwen models. When the model copies a URL that has a date in its path, it sometimes writes `https://example.org/news/2025/11/19/48217` as `https://example.org/news/2025-11-19/48217`, so the agent fetches or cites a link that does not exist. The package ships a `CustomLogger` callback for the LiteLLM proxy that compares each URL in the reply with the URLs in the request (tool results, system prompt and user messages) and copies the source spelling back when the two differ only in that way.

## Getting Started

Install the package into the same environment as the LiteLLM proxy.

```shell
pip install url-date-slash-restore
```

Register the callback in the proxy config.

```yaml
model_list:
  - model_name: qwen
    litellm_params:
      model: hosted_vllm/qwen
      api_base: http://127.0.0.1:8000/v1

litellm_settings:
  callbacks: url_date_slash_restore.litellm_callback.handler
```

The callback repairs `/chat/completions` responses, plain and streamed, in the message text and in tool-call arguments. A streamed URL is held back only while it is still being written. Other routes pass through unchanged.

## How a URL is matched

A URL in the reply is replaced only when it matches a URL from the request once `/` and `-` are treated as the same character, has the same host, and at least one of the swapped separators sits inside a date. URLs from tool results and the system prompt win over URLs from user messages. No match, or more than one match in the winning group, leaves the URL as the model wrote it. A URL the user typed can only be repaired from `-` back to `/`, so a broken link pasted by the user does not overwrite a good one. The assistant's own earlier turns are never used as sources.

Set `URL_DATE_SLASH_RESTORE_LOG=/path/repairs.jsonl` to log repairs and skipped near-matches (the log holds full URLs, query strings included), and `URL_DATE_SLASH_RESTORE_DISABLE=1` to turn the callback off without editing the config. For clients that use `/v1/responses` or the Anthropic `/v1/messages` route, the package also has a standalone reverse proxy, `url-date-slash-restore-proxy`, that you can put between LiteLLM and the model server. It needs the proxy extra:

```shell
pip install "url-date-slash-restore[proxy]"
```

{/* keep-version-note */}
