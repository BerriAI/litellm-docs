---
title: Version support
description: During the LTS pilot, LiteLLM supports the LTS line, the current stable line, and the current release candidate. Enterprise and open source use one image and one version number.
---

# Version support

:::info[Supported versions during the LTS pilot]

LiteLLM currently supports the LTS line, the current stable line, and the current release candidate (rc). Starting the week of November 2, 2026, the four-line policy below is paused while LiteLLM pilots a long-term support (LTS) line for one month. Refer to the [LTS pilot](./lts_pilot.md) for details.

**Update (November 30, 2026):** The LTS pilot is extended to the end of the year, so this policy stays paused through December 31, 2026.

**Update (December 22, 2026):** LTS is now official, and 1.108 is supported until at least mid-February 2027. The next LTS line is planned for late January 2027, which gives you at least two weeks to upgrade. See [the announcement](/blog/lts-official) for the support dates.

:::

LiteLLM supports the four most recent stable minor lines. Each of these lines gets patch releases. Older lines are at end of life and do not get updates.

Enterprise and open source use one image and one version number. The license key enables the Enterprise features. Thus this policy applies to Enterprise and to open source in the same way.

## How the window moves

LiteLLM releases a new stable minor line approximately each week. When a new line comes out, the oldest line goes out of the window and does not get more releases. To give longer coverage, LiteLLM is piloting a [long-term support (LTS) line](./lts_pilot.md) so deployments can pin one version and keep getting the security and bug fixes they need to use the core product. LiteLLM is still gathering feedback on the pilot. Enterprise customers who need longer coverage can reach out through their [support channel](./support.md).

This policy started on Monday, June 29, 2026. For example, in mid-June 2026 the supported lines were 1.86, 1.87, 1.88, and 1.89.

For a high-severity problem, LiteLLM can still release a fix outside the window. This does not occur frequently.

## Why four lines

A fix for each supported line is an additional release. The cost increases with the number of lines, not with the number of fixes. Four lines is the window that LiteLLM can maintain with full care.

## Find your status

1. Find the latest stable line in the [release notes](/release_notes).
2. Count back four lines from the latest stable line.
3. If your version is older than these four lines, plan an upgrade.

## Recommended upgrade practice

1. Pin your deployment to one minor line.
2. Install the latest patch for that line.
3. Move to a newer line before your line goes out of the window.

Refer to the [Release cycle](../proxy/release_cycle.md) for the weekly release schedule and for the difference between minor and patch versions.
