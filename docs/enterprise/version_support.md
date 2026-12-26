---
title: Version support
description: LiteLLM supports the four most recent stable minor lines and the current LTS line with patch releases. Enterprise and open source use one image and one version number.
---

# Version support

:::info[Long-term support (LTS)]

**Update (December 22, 2026):** LTS is now official. A new LTS line comes out every 12 weeks. The next one is 1.120, planned for around January 26, 2027, and we plan to support 1.108 until around February 10, 2027. See [the announcement](/blog/lts-official).

:::

LiteLLM supports the four most recent stable minor lines and the current LTS line. Each of these lines gets patch releases. When a new LTS line comes out, the previous one keeps getting patches for 2 more weeks. The current release candidate (rc) also gets fixes until it becomes stable. Older lines are at end of life and do not get updates.

Enterprise and open source use one image and one version number. The license key enables the Enterprise features. Thus this policy applies to Enterprise and to open source in the same way.

## How the window moves

LiteLLM releases a new stable minor line approximately each week. When a new line comes out, the oldest line goes out of the window and does not get more releases. For longer coverage, pin the [long-term support (LTS) line](./lts_pilot.md). Enterprise customers who need longer coverage can reach out through their [support channel](./support.md).

This policy started on Monday, June 29, 2026. For example, in mid-June 2026 the supported lines were 1.86, 1.87, 1.88, and 1.89.

For a high-severity problem, LiteLLM can still release a fix outside the window. This does not occur frequently.

## LTS support

We plan to release a new LTS line every 12 weeks. When a new one comes out, we'll keep supporting the previous line for 2 more weeks so you have time to upgrade. That's about 14 weeks of support for each line.

LTS patches focus on security fixes, major LLM translation fixes, and major cost tracking fixes, including support for selected new models and endpoints. Other new features, refactors, and performance improvements go into the weekly releases.

## Why four lines

A fix for each supported line is an additional release. The cost increases with the number of lines, not with the number of fixes. Four lines is the window that LiteLLM can maintain with full care.

## Find your status

1. If you're on the current LTS line (1.108), or on the previous LTS line within 2 weeks of a new one coming out, your line is supported. Install its latest patch.
2. If you're not on either of those LTS lines, find the latest stable line in the [release notes](/release_notes).
3. Check the four most recent stable lines, including the latest.
4. If your version is older than these four lines, plan an upgrade.

## Recommended upgrade practice

1. Pin your deployment to one minor line.
2. Install the latest patch for that line.
3. Move to a newer line before your line goes out of the window.

Refer to the [Release cycle](../proxy/release_cycle.md) for the weekly release schedule and for the difference between minor and patch versions.
