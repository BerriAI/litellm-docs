---
slug: mcp-tools-list-performance
title: "LiteLLM cuts MCP tool discovery latency"
date: 2026-12-09T01:00:00
authors:
  - ishaan
image: ./hero.png
image_alt: "Median MCP tools/list latency fell from 876 ms to 342 ms in a benchmark with 10 servers and 500 tools"
description: "LiteLLM cuts AI Gateway tool discovery latency from 876 ms to 342 ms at 500 tools. See the MCP benchmark and which permission checks stay fresh."
tags: [mcp, performance, engineering, ai-gateway]
hide_table_of_contents: true
---

*Last Updated: December 2026*

An MCP client can call `tools/list` before it makes its first tool call. At 10 upstream servers with 50 tools each, LiteLLM returned that catalog in **342 ms at p50, down from 876 ms**. That is **61% lower end-to-end latency** in our local benchmark. The upstreams took about 176 ms in both runs; measured gateway overhead fell from **701 ms to 166 ms**, a 76% reduction.

[PR #56880](https://github.com/BerriAI/litellm/pull/56880) is on LiteLLM main and is slated for the upcoming **v1.114.0** release. No new configuration is required.

{/* truncate */}

## What we measured in the AI Gateway

![Before and after lines show that median tools/list latency fell in all eight cases. At 10 servers with 50 tools each, the median dropped from 876.4 ms to 341.6 ms.](./latency.png)

![Before and after lines show that median gateway overhead fell in all eight cases. At 10 servers with 50 tools each, overhead fell from 700.8 ms to 165.9 ms.](./overhead.png)

Median latency fell in all eight cases. The biggest absolute drop came at 20 servers with 20 tools each: the median fell from 1,062.9 ms to 447.0 ms. The tail did not improve everywhere: at five servers with 10 tools each, p99 rose from 347.3 ms to 400.0 ms in this run.

| Servers × tools per server | Proxy p50 before → after (ms) | Gateway overhead before → after (ms) | Proxy p99 before → after (ms) |
| --- | ---: | ---: | ---: |
| 1 × 10 | 204.0 → 196.0 | 40.0 → 32.0 | 253.6 → 216.3 |
| 1 × 50 | 228.8 → 205.8 | 64.0 → 40.9 | 333.2 → 314.1 |
| 5 × 10 | 276.1 → 237.0 | 109.2 → 70.1 | 347.3 → 400.0 |
| 5 × 20 | 310.7 → 240.1 | 143.8 → 72.8 | 400.4 → 385.1 |
| 5 × 50 | 439.8 → 251.7 | 271.8 → 82.8 | 537.3 → 288.2 |
| 10 × 10 | 407.1 → 293.4 | 238.0 → 124.0 | 538.3 → 401.0 |
| 10 × 50 | 876.4 → 341.6 | 700.8 → 165.9 | 1,230.1 → 430.3 |
| 20 × 20 | 1,062.9 → 447.0 | 882.6 → 267.8 | 1,384.4 → 634.5 |

## Where the listing spent its time

The gateway already fetched catalogs from multiple MCP servers concurrently. While it assembled the response, it still built a guardrail payload and ran the scan path for each scannable tool, even when no guardrail applied. It also rebuilt the registered-server prefix map as it registered each tool's supported spellings. Both costs grew as servers returned more tools.

Admission reads added another cost. The PR's earlier profiling found about 30 permission SELECTs per listing at five servers, including repeated reads of the same state. That query count comes from the PR's profiling, not from the latency sweep above.

## What changed in the list path

LiteLLM now checks whether a description scan is needed before entering the per-tool path. When no guardrail applies, it skips that work. The gateway also builds the prefix map once per tool registration batch and reuses it for every spelling, still matching the longest valid server prefix first.

The listing shares team, object-permission and user-permission reads during admission. Once upstream results arrive, the gateway bypasses that snapshot and rechecks entitlements before it returns the tools. That matters if a permission changes while a slow server is still responding. The gateway also still awaits the list success logging handler, as it did before the patch.

## Benchmark methodology

We ran `84d432dd43b`, the first parent of the merge, and `15afa2aaeac`, the merge commit, back to back on the same eight-vCPU Intel Xeon Linux VM. Each revision ran one Uvicorn worker against the same PostgreSQL 14 and Redis 8.12 instances. Each case registered only its own servers, used a team-scoped virtual key with a database-backed object-permission grant, and configured no guardrails.

Each local Streamable HTTP upstream waited 120 ms before returning its tool list. For each case we initialized one client session against the gateway, ran 10 warmups, then timed 100 sequential `tools/list` requests and verified that each returned the expected number of tools. We also sent the same calls directly to all upstreams in parallel over warm connections. Gateway overhead is proxy p50 minus direct p50 for the same case and revision. With 100 requests, the reported p99 is sensitive to a few slow samples; the run measures warm sequential latency, not concurrent throughput.

## Key Takeaways

- At 10 servers and 500 tools, median list latency fell 61% and measured gateway overhead fell 76%.
- The AI Gateway skips unused guardrail work and reuses request-local admission reads and batch-local prefix data.
- Fresh post-fetch permission checks and awaited success logging stay in the list path.

## Frequently Asked Questions

### Does this turn off guardrails for MCP tool descriptions?

No. The fast path skips the scan when the gateway determines it is not needed. The benchmark had no configured guardrails, so it does not estimate the gain for catalogs with active guardrails.

### Does a faster listing cache who can access tools?

The optimization shares reads only within the admission phase of one listing. The gateway rechecks access after it fetches the upstream catalog, before it returns tools to the client.

### Is this available in LiteLLM OSS?

Yes. The fix is in the open-source MCP Gateway on main and is slated for LiteLLM v1.114.0. [LiteLLM Enterprise](https://litellm.ai/enterprise) provides additional controls and support for production deployments.

## Conclusion

When tool catalogs grow, repeated gateway work can cost more than the upstream list calls themselves. Removing that work makes discovery faster while preserving the checks that keep the AI Gateway reliable in production. For deployment support and additional access controls, see [LiteLLM Enterprise](https://litellm.ai/enterprise).

## Recommended Reading

[MCP Gateway overview](/docs/mcp), [grant MCP server access](/docs/mcp_grant_access), and [apply MCP guardrails](/docs/mcp_guardrail).

[See open roles at LiteLLM](https://jobs.ashbyhq.com/litellm).
