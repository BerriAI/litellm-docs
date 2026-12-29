---
slug: rust-messages-native-gateway
title: "/v1/messages Runs End to End in Rust"
date: 2026-12-07T16:00:00
authors:
  - nate
description: "With LITELLM_RUST_FIRST=1, the native gateway serves /v1/messages in Rust with about 25x less CPU per request than the Python proxy, and hands everything else to Python on the same host."
image: ./cover.png
keywords: [litellm rust, rust gateway, anthropic messages, ai gateway performance]
tags: [rust, rust-migration, ai-gateway, performance, engineering]
hide_table_of_contents: false
---

import TrafficMix from './TrafficMix';

In October we [rerouted the Rust migration](/blog/rust-migration-rerouted) to put `/v1/messages` on a fast path first. That path is now live. Set `LITELLM_RUST_FIRST=1` and the native gateway answers `/v1/messages` end to end in Rust, using about 25x less CPU per request than the Python proxy. Anything it does not handle yet goes to the Python proxy running beside it on the same host, unchanged.

<SinceVersion v="1.112.0" /> The native gateway first served `/v1/messages` in the [v1.112.0 release](/release_notes/v1.112.0/v1-112-0). The admission scope will continue to widen so more configurations and paths will be blazingly fast.

{/* truncate */}

## Performance

![Grouped horizontal bars of CPU milliseconds per request. Unary request: Python proxy 16.1 ms, Rust gateway 0.70 ms, about 23x less CPU. 20-event stream: Python 25.2 ms, Rust 0.80 ms, about 31x less. 200-event stream: Python 34.2 ms, Rust 1.15 ms, about 30x less. Measured as process tree total against a mock upstream on 2 cores.](./cpu-per-request.svg)

On the new path, we're seeing between 20 and 30x less CPU than the Python process. What this CPU time translates to is a massive uptick in the throughput that the gateway can serve and, in addition, a massive reduction in latency. A request that sends the response all at once drops from 16.1 ms of CPU to 0.7 ms, and a larger stream drops from 34.2 ms to just 1.15. Similarly, we're seeing median latency on the order of 1.8 ms, as compared to 16 to 34 ms on the Python proxy.

We still have more to improve on performance. Our experimental branch that we ran the benchmarks on is using roughly half the CPU per request as current main, and a lot of that work is centralized in the pricing, log formatting, and request limiter. The fact that this compute is centralized and that the behavior is the same on the experimental branch means that we'll continue to improve the performance on this Rust-first path as it matures. 

## How the gateway runs beside Python

![One host or container. A supervisor started by LITELLM_RUST_FIRST=1 has two child processes: the Rust gateway, which owns the public port, and the unchanged Python proxy on a private loopback listener. The client talks to the Rust gateway. Admitted requests go straight to the providers, Anthropic, Azure AI, Bedrock and Vertex AI, and carry the response header x-litellm-gateway: rust. Requests that are not admitted are forwarded unchanged to Python, and Python's answer returns through Rust with x-litellm-gateway: python; reason=body. Python sees the real client address, signals and exit status pass through as with Python alone, and if the gateway cannot start, Python serves the public port alone.](./supervisor.svg)

Setting `LITELLM_RUST_FIRST=1` makes the LiteLLM command spin up a small
supervisor that starts different children. If you had 4 workers normally in your
Python configuration, this will spin up 1 Rust process and then 3 Python
workers. The Rust gateway is the one that takes the public port, and then the
Python proxy starts as usual but instead listens on a private loopback socket,
which the supervisor opens. 

The idea behind this structure is that the Rust gateway looks at every request
that's coming in and decides if it is able to handle it. If the Rust gateway can
handle it, it does so and then returns the response quickly. For everything
else, including the LiteLLM UI and the various management endpoints (in addition
to translation endpoints that have not yet been ported), it forwards the request
to Python and then proxies the response back so that it is invisible to the
end user. The Rust worker communicates with the other Python workers through the
same shared Postgres and Redis that would normally be used. 

The majority of the Python code doesn't have to know or care that it's sitting
behind a Rust gateway. The supervised Python worker is only different in two
small ways: that it listens on the private socket, and that it restores the
client address as though the Rust gateway wasn't there. This makes it so that
the IP allowlists and trusted proxies work exactly as they would have if the
client had connected directly. 

## What a forwarded request costs

The fast path only matters if the slow path does not get much slower. A
forwarded request now takes one extra hop over loopback, from the Rust gateway
to the Python worker beside it, and in our measurements that extra cost is
almost entirely negligible, measuring around 100µs.  Turning on
`LITELLM_RUST_FIRST=1` should never make the traffic that stays on Python worse.

Still, the overall speedup you see depends on how much of your traffic Rust serves. Drag the slider to your mix:

<TrafficMix />

Even a partial mix moves the median a long way, because the median request is on
the fast path once more than half your traffic is. The tail stays where Python
is until the share that falls back gets small, which is why widening admission
matters as much as making the fast path faster.

## What it takes to be served by Rust

![Three gates run top to bottom, cheapest first. Head checks the route is POST /v1/messages, the config settings Rust honors and the request headers, with no auth and no body read; it can forward with reason settings, route or headers. Caller runs after authentication and admits the master key, virtual keys whose only limits are rpm, tpm, tpd, parallel requests and per-model limits, and JWT callers with a team or user; keys holding a team, owner, organization or project go to Python, with reason credential or headers. Body and model runs after reading the body and checks the body fields Rust reads and that the model group and every group it can fall back to use Anthropic, Azure AI, Bedrock, Bedrock Mantle or Vertex AI, with reason body or model. Requests that pass all three are served by Rust. A later gate never runs for a request an earlier gate sent to Python.](./admission-stages.svg)

Admission is a step in the Rust-first gateway that decides whether Rust can
answer the request perfectly. It's designed to be as cheap as possible, as often
as possible. It'll first check if the endpoint is one that Rust is even capable
of serving, and then after that, we'll check various details about the limits on
the virtual key JWT callers, authorization, etc. Finally, it will check that the
request can only end up going to supported providers, even after fallbacks. 


Today the gateway serves the master key, virtual keys whose only limits are rpm,
tpm, tpd, parallel request and per-model limits, and JWT callers that belong to
a team or name a user. The model group, and every group it can fall back to, has
to be on Anthropic, Azure AI, Bedrock, Bedrock Mantle or Vertex AI. If one
deployment in a group is something Rust does not serve, the whole group goes to
Python, because the router picks a deployment only after admission.

| | Served by Rust today | Forwarded to Python for now |
|---|---|---|
| Route | `POST /v1/messages` | Every other route |
| Caller | Master key, virtual keys with rate limits, JWT team and user callers | Keys that hold a team, owner, organization or project; the team header |
| Model | Anthropic, Azure AI, Bedrock, Bedrock Mantle, Vertex AI, including fallbacks | Any group with a deployment on another provider |
| Config and body | Settings and body fields the gateway honors | Settings not ported yet, such as hooks; top-level `cache_control`; hosted tools |

Unsupported features fall back to Python, and we keep widening the set of
features the gateway serves itself.

## How a feature crosses over

In order for a feature to crossover, we need to make sure that the Rust gateway
is able to serve every permutation there perfectly. Right now, some of the
features are scoped to what is necessary to support the providers we chose in V1
messages. For example, the extent to which cost calculation is done in Rust is
limited to the factors that come into play for pricing message requests. By
doing it this way, you can also take advantage of less by having the agent here.
When we introduce additional endpoints, we'll also have to make sure that the
cost calculation is able to support them. 

We're trying to prioritize which features to port based on demand. If you have a
configuration option that we don't support that is holding you back from using
Rust first, please reach out, and we'll be happy to take your feedback into
consideration as we plan our path forwards. 

## What's next

In the upcoming 2 months, the emphasis will be on fleshing out our support for
V1 messages in the Rust-first mode, Making sure that decisions in System 1 are
fully handled in Rust and also expanding many of the supporting LiteLLM features
around configurations, callbacks, logging, observability, and more for the Rust
gateway.

Progress is public at
[docs.litellm.ai/rust-migration](https://docs.litellm.ai/rust-migration), with
weekly updates in [discussion
#48869](https://github.com/BerriAI/litellm/discussions/48869).
