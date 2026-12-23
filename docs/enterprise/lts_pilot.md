---
title: Long-term support (LTS)
description: A new LiteLLM long-term support (LTS) line comes out every 12 weeks and gets patches for about 14 weeks. The current LTS line is 1.108.
---

# Long-term support (LTS)

The LTS line is for deployments that want to stay on one version and keep getting fixes, without upgrading every week. Its patches focus on security fixes, major LLM translation fixes, and major cost tracking fixes, including support for selected new models and endpoints.

We plan to release a new LTS line every 12 weeks. When a new one comes out, we'll keep supporting the previous line for 2 more weeks so you have time to upgrade. That's about 14 weeks of support for each line.

The current LTS line is 1.108, and we plan to support it until around February 10, 2027. The next one is 1.120, planned for around January 26, 2027. See [the announcement](/blog/lts-official). {/* keep-version-note */}

Refer to the [Release cycle](../proxy/release_cycle.md) for the weekly release schedule and for the difference between minor and patch versions.

## Supported versions

LiteLLM supports the current LTS line, the previous LTS line for 2 weeks after a new one comes out, and the four most recent stable minor lines. Other lines do not get updates. Refer to [version support](./version_support.md) for the policy. The [release notes](/release_notes) list the current stable and rc versions.

## Stay on the latest LTS patch

The floating `lts` image tag tracks the newest patch on the newest LTS line. When a new LTS line comes out, the tag moves to it and stays there, even if the previous line gets another patch. To stay on the previous line while it's still supported, pin a patch on that line and update the pin as new patches ship. Before v1.111.0, the `litellm-database` and `litellm-non_root` images carried the same tag.

[LiteLLM v1.111.0](/release_notes/v1.111.0/v1-111-0) consolidated these variants into the standard image, which runs as non-root by default. For LTS releases from that version onward, use the standard image's `lts` tag. A legacy variant's `lts` tag can still point to an older release. See [which image to use for non-root by version](../proxy/docker_quick_start.md#non-root-docker-image).

```bash
docker pull docker.litellm.ai/berriai/litellm:lts
```

To control when you upgrade, pin a version such as `1.108.2` or `1.108.2-lts` instead. Both point to the same image as `lts` when that version is the latest LTS release.
