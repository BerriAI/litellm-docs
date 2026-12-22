---
title: LTS pilot
description: LiteLLM is piloting a long-term support (LTS) line through December 31, 2026, starting with 1.108.
---

# LTS pilot

Starting the week of November 2, 2026, LiteLLM is piloting a long-term support (LTS) line for one month. The first LTS line is 1.108. {/* keep-version-note */}

**Update (November 30, 2026):** The LTS pilot is extended to the end of the year, through December 31, 2026.

**Update (December 22, 2026):** LTS is now official, and 1.108 is supported until at least mid-February 2027. The next LTS line is planned for late January 2027, which gives you at least two weeks to upgrade. See [the announcement](/blog/lts-official) for the support dates.

The LTS line is for deployments that want to stay on one version and keep getting fixes, without upgrading every week. It gets patch releases with LLM translation fixes, cost tracking fixes, and new endpoints.

Refer to the [Release cycle](../proxy/release_cycle.md) for the weekly release schedule and for the difference between minor and patch versions.

## Supported versions

While the pilot runs, LiteLLM supports the LTS line, the current stable line, and the current release candidate (rc). The [release notes](/release_notes) list the current stable and rc versions. Other lines do not get updates, and the [version support](./version_support.md) policy of patching the four most recent stable minor lines is paused.

## Stay on the latest LTS patch

The `lts` image tag always points to the latest LTS release, and it moves with every LTS patch. Before v1.111.0, the `litellm-database` and `litellm-non_root` images carried the same tag.

[LiteLLM v1.111.0](/release_notes/v1.111.0/v1-111-0) consolidated these variants into the standard image, which runs as non-root by default. For LTS releases from that version onward, use the standard image's `lts` tag. A legacy variant's `lts` tag can still point to an older release. See [which image to use for non-root by version](../proxy/docker_quick_start.md#non-root-docker-image).

```bash
docker pull docker.litellm.ai/berriai/litellm:lts
```

To control when you upgrade, pin a version such as `1.108.2` or `1.108.2-lts` instead. Both point to the same image as `lts` when that version is the latest LTS release.
