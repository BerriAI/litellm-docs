---
title: Long-term support (LTS)
description: Each LiteLLM LTS line gets security fixes, major LLM translation fixes, and major cost tracking fixes for at least three months. The current LTS line is 1.108.
---

# Long-term support (LTS)

Long-term support (LTS) is for deployments that want to stay on one version and keep getting fixes, without upgrading every week. The current LTS line is 1.108. {/* keep-version-note */}

## Support window

Each LTS line is supported for at least three months. When a new LTS line comes out, the previous LTS line gets at least two weeks of additional support to give teams time to upgrade.

The next LTS line is planned for late January 2027, and we currently expect it to be 1.120. The 1.108 LTS line will continue to be supported for at least two weeks after the next LTS line is released. {/* keep-version-note */}

## What LTS releases include

LTS focuses on security fixes, major LLM translation fixes, and major cost tracking fixes, including what's needed to support new models. New features, refactors, and performance improvements go into the weekly releases. Other changes are reviewed on a per-request basis. Reach out through your [support channel](./support.md) if there's something you need on LTS.

Refer to [Version support](./version_support.md) for the other lines that get patches, and to the [Release cycle](../proxy/release_cycle.md) for the weekly release schedule and the difference between minor and patch versions.

## Stay on the latest LTS patch

The `lts` image tag always points to the latest LTS release, and it moves with every LTS patch. When a new LTS line comes out, the tag moves to that line. Before v1.111.0, the `litellm-database` and `litellm-non_root` images carried the same tag.

[LiteLLM v1.111.0](/release_notes/v1.111.0/v1-111-0) consolidated these variants into the standard image, which runs as non-root by default. For LTS releases from that version onward, use the standard image's `lts` tag. A legacy variant's `lts` tag can still point to an older release. See [which image to use for non-root by version](../proxy/docker_quick_start.md#non-root-docker-image).

```bash
docker pull docker.litellm.ai/berriai/litellm:lts
```

To control when you upgrade, pin a version such as `1.108.2` or `1.108.2-lts` instead. Both point to the same image as `lts` when that version is the latest LTS release.
