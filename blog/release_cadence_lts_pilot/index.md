---
slug: release-cadence-and-lts-pilot
title: "Release cadence changes and an LTS version pilot"
date: 2026-11-02
authors:
  - yuneng
description: "Starting the week of November 2, 2026, release candidates and stable releases ship on Tuesday mornings, and LiteLLM is piloting a long-term support line on 1.108 for one month."
tags: [release, support]
hide_table_of_contents: false
---

*Starting the week of November 2, 2026, LiteLLM release candidates and stable releases move from Saturday to Tuesday morning, and we are piloting a long-term support (LTS) line for one month.*

{/* truncate */}

## Releases move to Tuesday

Release candidates and stable releases now ship on Tuesday mornings instead of Saturdays, in line with the industry-standard Patch Tuesday release day. The [release cycle](/docs/proxy/release_cycle) page has the full weekly schedule.

## An LTS pilot on 1.108

We are also piloting a long-term support (LTS) line for one month. The first LTS line is 1.108.

The LTS line is for teams that want to stay on one version and keep getting fixes, without upgrading every week. It gets patch releases with LLM translation fixes, cost tracking fixes, and new endpoints.

We chose LLM translation and cost tracking so you can support new models with accurate pricing without upgrading to a later version.

While the pilot runs, the policy of patching the [four most recent stable lines](/docs/enterprise/version_support) is paused. The [LTS pilot](/docs/enterprise/lts_pilot) page has the details.

**Update (November 6):** The `lts` image tag now always points to the latest LTS release. Pull `docker.litellm.ai/berriai/litellm:lts` to stay on the newest LTS patch, or pin a version such as `docker.litellm.ai/berriai/litellm:1.108.2`.

**Update (November 30):** The LTS pilot is extended to the end of the year, through December 31, 2026.

**Update (December 22, 2026):** LTS is now official, and 1.108 is supported until at least mid-February 2027. The next LTS line is planned for late January 2027, which gives you at least two weeks to upgrade. See [the announcement](/blog/lts-official) for the support dates.
