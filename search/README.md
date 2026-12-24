# Documentation search and Ask AI

Search retrieves matches through the same-origin `/api/docs/search` endpoint over current docs, integration guides, API operations, individual blog posts, and release notes from the site build. Each input change starts retrieval immediately, without a typing delay or a Jev request. The server loads the index once per instance and computes fresh results for every query. The browser downloads only the results, so it does not need the full search index. Ask AI retrieves from the same content and links to its sources. Short topics such as “codex subscription” work without adding “LiteLLM” to the question. The assistant can also help with general questions; there is no topic-rejection gate.

## Try Jev reranking locally

Run `npm run search:lab` and open [localhost:3347](http://localhost:3347/?q=entra) to compare **Jev ranking** and **Current ranking**. This experiment is local only and does not change the production search box. It reuses the search engine to retrieve up to 100 candidates, shows 25 initially, and offers **Show 25 more**. Each Jev result shows its previous rank and estimated first-result suitability. The toolbar shows server latency and gateway-reported model cost; these scores are not measured percentages of users.

Use Node 24 or later and the existing dependencies. Put `DOCS_AI_API_KEY` in `.env.local`, with access to `typesafe/jev-latest` on the existing `DOCS_AI_BASE_URL` gateway. To reuse an existing environment file, set `DOCS_AI_ENV_FILE` to its path when launching. Credentials stay on the server. Download a matching snapshot of the public search corpus once:

```bash
mkdir -p .cache-loader/jev-search
curl -fsSL https://docs.litellm.ai/search-index.json -o .cache-loader/jev-search/search-index.json
curl -fsSL https://docs.litellm.ai/search-documents.json -o .cache-loader/jev-search/search-documents.json
node search/page-structure.js
npm run search:lab
```

Alternatively, run `DOCS_SEARCH_CORPUS=build npm run search:lab` after building the site. The build generates all three corpus files, including `search-structure.json`, directly from rendered pages. Search waits for a 250 ms typing pause, and Jev starts after 450 ms. Enter searches immediately. Typing or changing filters cancels outdated requests. Successful rankings are cached in memory for 15 minutes, so repeat searches make no model calls. The server binds only to `127.0.0.1` and rejects other origins.

The structure precomputation fetches public pages once; no individual page fetches happen during a search. Jev receives the title, description, keywords, breadcrumbs, heading hierarchy, tab labels, link text and destinations, table headers, image descriptions and filenames, code example labels, callout titles, and table of contents. It also receives the full indexed page when its text is at most 12,000 characters. For longer pages, it receives the introduction, the original matched passage, and up to four query-relevant indexed passages, without further truncating those passages. A conservative UTF-8 byte budget keeps individual questions within the provider context window, preserving structural fields before body passages and recording any omissions.

Independent questions run in parallel batches of ten. If Jev rejects a batch with `max_tokens_exceeded`, reranking removes its last candidate and retries until the remaining prefix fits. Results stop at that cutoff in the original retrieval order, and Jev sorts only the retained candidates. Later batches already in flight may finish and incur cost, but their results are omitted and they do not retry after an earlier cutoff is known. If even the first candidate cannot fit, search uses the local results.

The gateway currently routes `typesafe/jev-latest` to Jev 1.13; it has no healthy `typesafe/jev-1.14.0` deployment. The UI reports the actual model returned. A failed or incomplete ranking leaves the original search results available. Candidate retrieval is still lexical: Jev cannot promote a page that was never retrieved. The prompt and evidence selection live in `search/rerank.js`; restart the server and refresh the page after changing them to clear both caches.

Verify with `node --no-experimental-require-module --test search/rerank.test.js`, then try a broad term and a qualified term, switch rankings, and repeat a query to check the cached cost of $0. Latency shown in the toolbar includes server retrieval and Jev requests but excludes the typing pause and browser network/rendering time. Model cost is summed from the gateway's response headers and excludes hosting.


## Try locally

Use Node 24 or later. From the repository root, install dependencies and build the site:

```bash
npm ci
npm run build
cp .env.example .env.local
```

Document search works without a model credential. To try Ask AI, set `LITELLM_PROXY_API_BASE` to your gateway HTTPS base URL and `LITELLM_PROXY_API_KEY` to a dedicated LiteLLM virtual key in `.env.local`. Use the existing gateway aliases:

```text
anthropic/claude-haiku-5-5
openai/gpt-6-luna
openai/gpt-6.1-sol
```

For a gateway protected by Cloudflare Access, also set `CF_ACCESS_CLIENT_ID` and `CF_ACCESS_CLIENT_SECRET`. These credentials authorize the server's network access; the virtual key still controls its model access and spending. Start the local server:

```bash
npm run search:serve
```

Open [localhost:3333/docs](http://localhost:3333/docs), select the navbar search icon or press **Cmd+K** on Mac or **Ctrl+K** on Windows/Linux. Search for “entra” and “end user”, then add a qualifier such as “entra group sync”. The dialog shows 25 matches initially; **Show 25 more** reveals the rest. Results appear as soon as the search API responds. Closing the dialog or switching to Ask AI cancels pending searches.

Search is available on docs, blogs, release notes, and other pages using the site navbar. Docs also keep the sidebar search button; mobile keeps it in the expanded navigation menu. Plain **K** does not open search. Select **Ask AI** and ask “How do I enable Redis caching in LiteLLM?” to check that the answer cites documentation. Ask “codex subscription” and check that it explains the ChatGPT subscription integration with a source link.

The server reads `.env.local`; the build and browser do not read the AI credential. Keep it out of `docusaurus.config.js`, public environment variables, and committed files. Plain `npm start` does not build the search index or run the API; use the built preview above

## Deploy on Vercel

## Changelog upgrade assistant

The changelog at `/release_notes` accepts two exact LiteLLM tags. `/api/docs/upgrade` resolves immutable commits, reads complete Git trees and changed migration/schema blobs, and sends their diff plus intervening published release-note Markdown to `anthropic/claude-haiku-5-5`. Incomplete Git trees and oversized ranges fail without generating a guide. Release notes live in this docs repository, not the code tags, so version-selected notes can include backports. The guide shows this coverage limitation and links every claim to a source. A citation validates source identity, not the model's interpretation.

Use the same AI key, origin and public enable flag as Ask AI. `DOCS_UPGRADE_GITHUB_TOKEN` is an optional server-only token with public repository read access. Unauthenticated GitHub API limits are too low for repeated comparisons. The built local server also serves both upgrade endpoints. Plain `npm start` does not serve the API.

Thumbs up and thumbs down are the only feedback inputs. Configure `DOCS_UPGRADE_REDIS_URL` and `DOCS_UPGRADE_REDIS_TOKEN` with a shared Upstash Redis REST database. The server stores its own generated guide under an unguessable ID for 30 days. The feedback endpoint accepts only that ID and a good/bad label, never replacement text or a browser-supplied guide. A new vote replaces the prior label for that generation. The latest 20 rated IDs are sampled for up to two good and two bad examples in the system prompt. Examples are bounded presentation hints, not evidence for another upgrade. Until users rate guides, no examples are fabricated. Stored guides and ratings contain no user identity. Anyone holding a guide ID can change its rating, so these are anonymous preferences, not verified expert labels.

If storage is absent or unavailable, comparisons still work and the feedback controls stay visible but disabled with a tooltip. Storage failures never report a vote as saved. Add shared edge rate limits for both endpoints before public rollout. Per-instance limits do not prevent distributed abuse or feedback manipulation.

Verify with `node --test search/upgrade*.test.js`, `npm run typecheck`, and `npm run build`.

## Vercel search deployment

The same-origin `/api/docs/search` function bundles only `build/search-index.json` and loads it once per function instance. `/api/docs/ask` bundles `build/search-*.json` for its research tools. Vercel uses `npm run build` and the `build` output directory. No separate API service or retrieval database is needed.

In the docs project's **Settings > Environment Variables**, configure these server-only variables for the intended environment. Use the existing models and a dedicated virtual key restricted to the aliases above, with gateway budget and rate limits. Do not use a master key or provider credential.

| Variable | Value |
| --- | --- |
| `LITELLM_PROXY_API_BASE` | The actual HTTPS inference base URL, such as `https://gateway.example.com/v1`. The server appends `/chat/completions`. |
| `LITELLM_PROXY_API_KEY` | The dedicated Docs AI virtual key. Store it as a sensitive variable. |
| `CF_ACCESS_CLIENT_ID` | The Cloudflare Access service-token client ID. Store it as a sensitive variable. |
| `CF_ACCESS_CLIENT_SECRET` | The matching service-token secret. Store it as a sensitive variable. |
| `DOCS_CHAT_PROVIDER` | `internal` to build the website with the gateway-backed Ask AI UI, including when `INKEEP_API_KEY` is still configured. |
| `DOCS_AI_PUBLIC_ENABLED` | `true` to enable Ask AI for this deployment. |
| `DOCS_ORIGIN` | The exact site origin. Production defaults to `https://docs.litellm.ai`; set it for a preview or another domain. |

The gateway's Cloudflare Access policy must accept the service token with **Service Auth**. Configure the models and key through the gateway's private management access if needed; Cloudflare service credentials do not grant management access. Keep the real endpoint and credentials in deployment configuration, outside source control, build settings, browser code, and PR text.

The endpoint and key switch together when either `LITELLM_PROXY_*` variable is set. Configure both: a partial switch does not reuse the previous endpoint or key. Existing `DOCS_AI_BASE_URL` and `DOCS_AI_API_KEY` settings remain supported when neither new variable is set. Cloudflare credentials require both token fields and an explicit base URL; incomplete credentials fail before a request. Gateways without Cloudflare can omit both token fields.

The website cutover preserves the authenticated bot's existing gateway and dedicated `DOCS_BOT_AI_API_KEY`. Keep existing `DOCS_AI_BASE_URL` and `DOCS_BOT_*` values when adding the website variables. To move the bot separately, follow the [bot service configuration](#slack-bot-service-route).

Set `DOCS_CHAT_PROVIDER=internal` before rebuilding; otherwise an existing `INKEEP_API_KEY` keeps the Inkeep UI active. Redeploy after setting the variables. Without the public enable flag, Ask AI returns 503 while document search still works. Before production activation, use a branch-specific preview and restricted preview credentials, set its exact `DOCS_ORIGIN`, and run the checks below. Do not expose production secrets to every preview branch.

After the gateway-backed website passes the checks below, remove its legacy `DOCS_AI_API_KEY` and, if no Inkeep fallback is needed, `INKEEP_API_KEY`. Keep `DOCS_BOT_SERVICE_TOKEN` and `DOCS_BOT_AI_API_KEY` for Slack.

Keyword search is available without model credentials or an enable flag. `POST /api/docs/search` accepts `{query, type}`, with a query of 1 to 500 characters and an optional `all`, `docs`, `sdk`, `blog`, or `release` filter. The `sdk` filter searches the Python SDK section, including agents, the Requests & Responses section, and the `completion/` guides. It returns up to 100 results, uses `Cache-Control: no-store`, and makes no model calls. The existing engine preserves ranking, snippets, filters, typo handling, and chronological browsing. The endpoint limits request bodies to 16 KB and four concurrent requests per instance. The old Jev request-rate allowance does not apply to keyword searches. The Jev comparison remains available only through `npm run search:lab`.

Verify that typing produces a 200 response from `/api/docs/search` and no browser request for `search-index.json`. A 503 indicates an unavailable index or search handler; 429 means all concurrency slots are busy. Search now requires the API connection for each query. A failed request shows an error with a retry action instead of downloading the index as a fallback.

Before enabling public Ask AI access, use a dedicated virtual key restricted to the needed aliases above, with gateway budget and rate limits. Each question can make several model calls, so website questions and virtual-key requests count different work. Keep the spending cap on the virtual key; hosting costs are separate.

Visitors can ask without signing in. A signed, HttpOnly, one-day anonymous cookie gives each visitor 20 valid questions per minute and three concurrent questions per instance. It contains no conversation or IP address. Rotating the gateway key invalidates these cookies. Each instance also retains its 300 attempts/minute and 20 concurrent-request limits. Invalid bodies count toward the instance allowance but not the visitor allowance. A 429 response includes `Retry-After`; the chat preserves the question for editing or retry.

Configure shared limits in the Vercel project's **Firewall > Configure > New Rule**, then **Review Changes > Publish**:

| Rule | Match | Fixed window | Response |
| --- | --- | --- | --- |
| Visitor allowance | `@vercel/firewall` rate limit ID `docs-ai-visitor`; the SDK supplies the signed visitor ID | 20 requests / 60 seconds | 429 |
| IP backstop | Request path matches `^/api/docs/ask/?$` and method equals `POST`, counted per IP | 240 requests / 60 seconds | 429 |

The larger IP allowance accommodates shared offices and VPNs and limits callers that discard cookies. These rules affect only public Ask AI; browsing, keyword search, and the authenticated Slack endpoint keep their existing behavior. Vercel counters are shared across instances within each region, not across all regions. Enable Vercel's automatic system environment variables: the SDK destination comes from `VERCEL_PROJECT_PRODUCTION_URL`, never a request header. If the shared check fails or its rule is missing, local limits remain active and the server logs a fixed warning. Verify both published rules in the Firewall dashboard before relying on shared enforcement. Origin checks and anonymous cookies do not authenticate a public caller.

After deploying, repeat the two local example questions through the public UI and try a follow-up. Check that answers stream to completion with working citations. Browser network requests must go to `/api/docs/ask` on the docs origin and contain no gateway or Cloudflare credentials. Confirm the requests and model usage in the gateway's private logs. Check that an unauthenticated request to the inference host is rejected by Cloudflare, and that management routes remain unavailable through its public route.

A 503 means the enable flag, key, or bundled index is missing. A 403 from the docs API indicates an origin mismatch. A 502 means the gateway configuration, Cloudflare authentication, model access, or model response failed; inspect private logs without copying secrets into diagnostics. A 429 means a request or concurrency limit was reached. To disable Ask AI during recovery, set `DOCS_AI_PUBLIC_ENABLED=false` and redeploy; keyword search remains available.

For another host, run `npm run search:serve` with `HOST=0.0.0.0`, `PORT`, `DOCS_ORIGIN`, and the same server secrets and enable flags behind HTTPS. Route `/api/docs/ask` and `/api/docs/search` to it on the docs origin, and deploy the site and index together.

## Ask AI conversation API

`POST /api/docs/ask` accepts a non-empty `question` and an optional `history` array in chronological order. Each history entry contains a non-empty `question` and an optional non-empty `answer`. Question-only callers remain supported. The browser sends every completed question and answer.

```json
{
  "question": "Can I reset just that team member's spend?",
  "history": [
    {
      "question": "Why was a team member blocked after I added a budget?",
      "answer": "Existing cycle spend counts against a budget added later."
    }
  ]
}
```

Public Ask AI accepts questions up to 16,000 characters and a total JSON request up to 512 KiB, including history. The byte limit applies to parsed bodies and streaming requests even without a reliable `Content-Length`. Oversized requests return 413 before model inference; the chat keeps the question for editing, and **New chat** clears history. The authenticated Slack endpoint keeps its existing input behavior. Neither endpoint silently shortens the conversation or model answers. These input limits do not bound the documentation the agent retrieves; a valid question can still produce a large model context. Prior answers are untrusted context for understanding follow-ups; the agent reads documentation again to verify product facts and produce fresh citations. Callers cannot supply system roles, tools, model settings, or documentation evidence.

The hosting platform's request-size limit and the model's context window still apply. A recognized provider context-window rejection returns HTTP 422 with a request to start a new conversation or send less context; after streaming starts, it sends the same explanation as an `error` event. The browser keeps the failed question for editing or retry, and **Clear** starts a new conversation. Request rate and concurrency controls, the five-second body-read timeout, and the 50-second answer deadline remain in place; the deployed Vercel function allows 60 seconds overall. These operational controls do not trim questions or history. The separate keyword-search endpoint retains its existing query validation.

## Model routing and caching

Every model call requests GPT-6.1 Sol with `reasoning_effort=low` and LiteLLM's native ordered fallbacks to Haiku 5.5 and GPT-6 Luna, both with `reasoning_effort=none`. The backend fixes the aliases and fallback parameters for both the website and Slack. The configured LiteLLM gateway supports Sol tool calls through its Chat Completions endpoint; verify this translation when changing gateways, since [direct OpenAI Sol tool calls require Responses](https://developers.openai.com/api/docs/models/gpt-6.1-sol). Sol can use the available model-call deadline. Fallbacks handle provider failures when time remains; the call and hosting deadlines still bound the entire operation. The agent chooses when to search, read, or write its answer. `search_docs` accepts one to three queries and returns results grouped by query, with each page title first. `read_docs` returns every indexed passage and first-party link from the selected pages without truncation, with requested passages first. This retains prerequisites and request examples that may appear under other headings. The `write_answer` tool carries the final answer and citations in the same call that ends research. It uses the full research conversation, including every passage read; search previews remain discovery context, not evidence. Only the decoded answer text streams to the user. Tool results, assistant preambles, and reasoning stay private.

Ask AI does not set `max_tokens` or `max_completion_tokens` for research, answering, or fallback models, and does not cap answer characters or response bytes. The gateway and provider use their configured defaults and model limits. `reasoning_effort=none` does not guarantee zero reasoning tokens on every provider. An interrupted or provider-truncated stream reports an error and does not save a partial answer. The gateway finish reason must confirm a complete answer before the API sends `done`.

Provider prompt-prefix caching reuses the processed instructions and documentation, while every request still searches and generates a fresh answer. Research and answering keep the question, history, and tool results in conversation order. An Anthropic ephemeral cache breakpoint marks the stable system instructions. GPT models use OpenAI's automatic prefix caching

The service has no answer cache and explicitly disables LiteLLM response-cache reads and writes. API responses use `Cache-Control: no-store`. Provider caching still requires an exact matching prefix that meets the provider's minimum token count; short prompts may be too small. Verify real prompt-cache use through provider usage fields such as `cache_creation_input_tokens` and `prompt_tokens_details.cached_tokens`, not by comparing answers or response times

## Search behavior and security boundaries

Search defaults to **All**, with **Docs**, **Blog**, and **Releases** filters. Each result and AI source identifies its content type; dated sources also show their publication date and release version. Integration guides belong to Docs. Archive, tag, listing, draft, unlisted, redirect, and noindex pages are excluded using Docusaurus article metadata and rendered HTML.

The Docs collection also includes every operation in the API reference's `static/openapi.json`. Each operation links to its API reference section and includes its description, parameters, request and response schemas, authentication definitions, and all referenced definitions. Recursive schemas retain references with each definition included once per operation. Website search, Ask AI, and the Slack bot share this build-generated corpus. `read_docs` reads a complete operation and its definitions without expanding unrelated endpoints. Updating the spec and rebuilding updates all three surfaces; the build fails on missing or unsupported references instead of silently omitting API evidence.

Ordinary feature and setup searches favor current docs. When a query names a specific topic, generic “gateway” and “AI Gateway” wording does not become a required match. Visual Studio Code, VS Code, and vscode resolve to the same editor name. Generic docs/page wording does not hide a named topic. Partial matches are discounted, and fuzzy title corrections cannot replace a query that already matches a passage. Benchmark and comparison queries can surface relevant articles, explicit blog queries search articles, and exact release versions match without fuzzy version substitution. “Latest stable release” lists the newest indexed stable notes; “latest blog posts” lists articles by publication date. This reflects the current site build, not an independent check of published packages. Separate search collections keep archive growth from changing the docs' term statistics. Titles, section headings, keywords, and paths all contribute to ranking.

Search shows translucent placeholder cards while a query is pending, with a reduced-motion alternative. Each input or filter change sends a keyword-search request without a debounce timer. The dialog publishes the returned results directly. Stale replies are ignored and pending requests are aborted on query/filter changes, closing the dialog, or switching modes. Enter opens the selected result, initially the first one, and does not navigate an outdated match while a new query or filter is pending. Select **Ask AI** to start a conversation.

In the separate lab, Jev estimates which page best serves the likely task. Bare product concepts favor their canonical documentation; broad external integrations favor direct setup guides; specific qualifiers take precedence. Scores are model judgments, not click analytics or measured user percentages. The candidate pool comes from lexical search, so reranking cannot recover a missing candidate. Explicit chronological browsing, such as “latest blog posts”, keeps its existing date/version ordering.

## Search ranking audit

Run `npm run build` and then `npm run test:search-rankings`. The audit loads the same `build/search-runtime.bin` that serves keyword search. It checks the two or three queries per page in `search/golden-queries.json`: a result for the page or one of its sections must appear in the top three, or top five where an ambiguous single-word query has an explicit `max_rank` of `5`.

On pull requests, the `search-rankings` CI job downloads the index from the Vercel preview for the exact head commit instead of building the site again.

The initial set covers the 100 most-visited live `/docs` pages from the December 2026 PostHog snapshot (30 days of pageviews). It combines observed searches with plausible ways to find each page. It skips the unavailable `/docs/proxy/enterprise` URL and uses the canonical budgets page, `/docs/proxy/budgets`, rather than the redirect at `/docs/proxy/users`.

To examine the actual ranks without enforcing the thresholds, run `node search/golden-queries.js search/golden-queries.json`. A `null` rank means the page did not appear in the 100 results returned by keyword search.

## Search analytics in PostHog

The search dialog sends events to the existing docs PostHog project when its SDK is available. No additional key is needed. Events include `schema_version`, `environment` (`production`, `preview`, or `local`), `surface: dialog`, the current page path, and a `search_session_id` for each dialog opening. Query events also share a `search_id`, normalized query, and content filter. Each non-empty query starts a request event immediately. Common email, API-token, and Bearer-token patterns are redacted from query text. These events do not include Ask AI questions or answers.

| Event | What it records |
| --- | --- |
| `docs_search_opened`, `docs_search_closed` | Opening method, initial mode, closing reason, and dialog duration |
| `docs_search_requested` | A keyword-search request starts for a non-empty query |
| `docs_search_results_shown` | The final result set, candidate/result counts, the first visible batch's URLs, displayed and original ranks, and model suitability scores |
| `docs_search_results_expanded` | Each additional batch of visible results after selecting Show 25 more |
| `docs_search_result_selected` | Selected URL, displayed/original rank, rank change, mouse/keyboard/middle-click method, and time to selection |
| `docs_search_finished` | Whether a result was selected or shown before a query/filter change, dialog close, page exit, or switch to Ask AI |
| `docs_search_failed` | Failure status and timing when the API cannot return search results |
| `docs_search_mode_changed` | Switching between Search and Ask AI |

The docs dialog records `ranking: lexical`, `ranking_version: lexical-v4`, and `cache_source: none`. Each query computes fresh results against the server's loaded index. `debounce_ms` is zero. `request_ms` includes the network round trip and response parsing; `corpus_load_ms` records function-instance initialization from the `Server-Timing` header, and `retrieval_ms` records the engine's search time. `time_to_results_ms` runs from the latest query/filter change to the next animation frame after results are committed; `render_ms` measures the final rendering step. These measurements overlap, so do not add them together. Existing model and reranking fields remain in the event schema for historical comparisons, with no model or gateway cost for keyword search.

When opening PostHog, filter these events to `environment = production` and `surface = dialog`. Use unique `search_id` counts to compare results shown with result selections, and break selections down by displayed rank, query, and ranking version. Plot p50/p95 `time_to_results_ms`, `request_ms`, `retrieval_ms`, and `render_ms`; track zero-result and failure rates separately. For query refinement and searches closed without a selection, use `docs_search_finished`, its `reason`, and `results_shown` flag to distinguish pending requests from searches people actually saw.

Events are best effort and may be missing when analytics are blocked or the page exits abruptly. A click is an engagement signal, not proof that the page solved the task. The current instrumentation does not assign randomized control groups, so rank changes and click rates alone cannot establish that Jev improves outcomes over the original ranking.

Ask AI receives source types, dates, and versions. It is instructed to use current docs for setup, attribute blog benchmarks to their measured conditions, and use release notes for version-specific changes. It must distinguish stable releases from prereleases and cannot infer first availability from a feature's mention in a release note.

Ask AI helps with LiteLLM and related model, provider, API, and infrastructure questions. It uses conversation context for short topics and follow-ups, and briefly redirects clearly unrelated tasks. This role lives in the system prompt; there is no separate scope classifier or output-verdict gate. Related conceptual answers can omit sources; LiteLLM-specific guidance uses retrieved evidence. Citation numbers and URLs are validated against read passages and their indexed first-party links. Source numbers stay stable during streaming and completion; an invalid citation reports an error without regenerating the answer. The renderer disables HTML and images and permits only the returned citation links

The API accepts a non-empty question, previous turns as `{question, answer?}` objects, and accepts but ignores legacy signed trace references. The public route enforces the question and request-size limits described above; history is preserved in full when the request fits. It rejects extra fields, caller-controlled roles, model settings, fallback overrides, tools, URLs as configuration, and caller-supplied documents. Prior questions, answers and retrieved docs are untrusted reference material. The model never receives the API key or access to environment variables, arbitrary network requests, or private files. Its tools only search and read the public corpus

Each question permits up to eight research rounds. The agent can call `write_answer` in any round; if all eight rounds retrieve documentation, a ninth call permits only `write_answer`. Each call allows up to three provider attempts through native fallbacks. The prompt does not require a particular number of searches. Reads have no character, passage, or linked-destination cap. Provider context limits still apply; exceeding them fails the request instead of silently dropping page content. Hosting payload limits and execution deadlines still apply. The public endpoint also bounds request rates and concurrent work. Redirects are disabled, errors are generic, and client disconnects cancel upstream requests. Static serving denies dotfiles, traversal, and symlinks outside the build directory

The model has no privileged actions or access to secrets, but its answers can still be wrong or influenced by malicious text. Topic restrictions are not a security boundary. A public endpoint can also be used to consume its budget. Model restrictions, gateway spending limits, shared ingress rate limits, and monitoring remain necessary. When configured, Lens receives questions, retrieved documentation, answers, model names, timing, and usage. Gateway retention follows its own configuration

## Streaming

The browser requests `Accept: text/event-stream`. The API sends brief progress statuses during research, source metadata before the answer, and `answer-delta` events only for the decoded `write_answer.answer` text. It never sends raw tool results to the browser. A terminal `done` event contains the same answer text and its cited sources. An `error` event or a connection ending without `done` offers Retry. There is no automatic answer rewrite or stream reset.

Each completed response has a **Copy** button that copies its Markdown. Its **N sources** control expands the cited links, with the same source numbers used in the answer. **Copy conversation** in the header copies all completed turns.

Stop or New chat cancels upstream work. Closing the Ask AI panel lets the current answer finish. The panel saves all completed turns in IndexedDB and restores them after a reload, with no turn-count cap. Session storage holds only the tab's conversation ID. Existing session-storage conversations migrate automatically; browsers without IndexedDB fall back to session storage.

Clients without the streaming Accept header retain the JSON response contract. After streaming headers are sent, failures are SSE error events with HTTP 200; consumers must check the terminal event. Proxies must allow streaming and respect `Cache-Control: no-transform`.

## Validation

`npm run test:search` checks extraction, ranking, grouped queries, repeated search/read cycles, citation validation, stable streaming, cancellation, request validation, caching, rate limits, and credential boundaries. To assess answer quality, use the local UI with questions from your workflow and follow the citations. The automated checks do not grade model answers


## Slack bot service route

`POST /api/docs/bot-ask` runs the same Ask AI engine, corpus, full-page research tools, models, fallbacks, answer generation, citations, streaming protocol as `/api/docs/ask`. It is intended for the [LiteLLM Docs Slack worker](https://github.com/BerriAI/litellm-docs-bot).

Website Ask AI and Slack final answers use a say-it style: one short, plain-English explanation, the smallest useful code example when relevant, and supporting documentation citations. They expand when the user asks or essential permissions, prerequisites, or caveats require it. This is a writing instruction, not an output-token limit. Research and evidence remain complete. Callers cannot supply a prompt or style override.

Configure `DOCS_BOT_SERVICE_TOKEN` with a random service secret and `DOCS_BOT_AI_API_KEY` with a dedicated LiteLLM virtual key, then redeploy the docs service. The bot uses `DOCS_BOT_AI_BASE_URL` when set, otherwise the existing `DOCS_AI_BASE_URL` or default gateway. Website `LITELLM_PROXY_*` and Cloudflare variables do not change its connection. Permit the same fixed model aliases and set the team's spending budget and capacity allocation on the bot key. The worker sends `Authorization: Bearer <DOCS_BOT_SERVICE_TOKEN>` and the existing `{question, history?, traceContext?}` request body. Keep both secrets server-side. The model key is never sent to the worker and never falls back to the website key.

To use Cloudflare Access for the bot, set its HTTPS `DOCS_BOT_AI_BASE_URL`, dedicated `DOCS_BOT_AI_API_KEY`, and both `DOCS_BOT_CF_ACCESS_CLIENT_ID` and `DOCS_BOT_CF_ACCESS_CLIENT_SECRET`. Keep these values server-side. Incomplete Access configuration fails before a model request. Existing bots that do not use Cloudflare need no new variables for the website cutover.

The bot route does not require `DOCS_AI_PUBLIC_ENABLED` and has no public per-IP, per-minute or four-request concurrency restriction. Authentication is mandatory, including on localhost. It retains body-read and answer deadlines, origin checks, client-disconnect cancellation, generic failures, the provider context-window error, and `Cache-Control: no-store`. The worker queues work and controls concurrency; its dedicated gateway key and hosting platform enforce the deployed capacity and budget.

Both Vercel and `npm run search:serve` expose the route. Vercel bundles the same build-generated index and documents into its function; a warm function instance reuses that corpus across requests. The Slack worker never loads an index. Missing either bot secret returns 503; an incorrect bearer credential returns 401. An authenticated empty JSON object returns 400 without calling a model, which the worker uses as a configuration preflight.

When Lens is enabled, the bot receives a signed `X-Docs-Trace-Context` header. Pass that value as `traceContext` on follow-ups to keep the conversation in one trace.

## Lens tracing

Tracing uses the same gateway endpoint, LiteLLM virtual key, and optional Cloudflare Access credentials as model calls. The server sends OTLP/HTTP protobuf to the gateway's `/v1/traces` route, preserving any gateway path prefix. Enable Lens forwarding on that gateway and permit trace ingestion for the agent's key. No separate Lens tracing key or exporter endpoint is needed. Set `OTEL_SDK_DISABLED=true` to turn off tracing.

The authenticated Slack bot route uses its own `DOCS_BOT_AI_BASE_URL`, `DOCS_BOT_AI_API_KEY`, and `DOCS_BOT_CF_ACCESS_*` settings. Website credentials never replace bot credentials.

After deploying this version in each Vercel environment, verify a website question and follow-up, then verify the Slack bot if enabled. Once those traces appear, remove `LITELLM_TRACING_KEY`, `DOCS_BOT_TRACING_KEY`, `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT`, and `LENS_USE_DOCS_CLOUDFLARE_ACCESS` from that environment and redeploy. Keep the inference, Cloudflare Access, and bot service credentials. Older deployments still need their previous tracing settings; removing variables from Vercel does not revoke the keys in Lens. Existing conversations start a new trace on their first turn after this change because trace references now use the gateway key for signing.

Ask “How do I list models on the LiteLLM proxy?” in Ask AI. In Lens, open the `litellm-docs-search` agent and check for the trace with its research and answer spans. Follow up in the same chat and check that both turns appear in the same trace. For Slack, repeat in the docs bot and check for the `docs.search.surface=slack` attribute. Export failures leave Ask AI available.

For a local receipt check, use your gateway configuration and built docs corpus. The command reads every exported span through the gateway and requires permission to view those traces. A successful export alone does not confirm storage. A `401` or `403` means authentication or read permission failed; a `501` export response means Lens forwarding is disabled, and `503` means Lens is unavailable.

```sh
node --env-file=.env.local search/verify-trace.js "How do I list models on the LiteLLM proxy?"
```
