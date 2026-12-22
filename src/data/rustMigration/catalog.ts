import type {ComponentDeclaration, IsoDay, RouteId, Target, TermId} from './shared';

// Every piece of work in the move to a Rust gateway, grouped by component, and
// the goals and plans over it. This is the only file to edit when work ships.
// model.ts builds the tree the page draws from it and fails the build when it
// drifts out of shape. Percentages are always derived, never entered.
//
// Progress is size-weighted: a piece of work counts 0.8 of its size once it is
// `partial` and all of it once it is `done`, as LEVELS in shared.ts describes.
// When work ships, add `partial` or `done` with its RC. Never change or remove
// one that is already there.
//
// Sizes are rough engineer-weeks and only matter relative to each other.
export const COMPONENTS = [
  {
    // Gets the gateway in front of Python at all: everything a request needs
    // before any component behind it matters.
    id: 'deploy',
    text: 'Deployment',
    work: [
      {id: 'image', text: 'Gateway binary in the Docker image', size: 2, done: 'v1.110.0-rc.1'},
      {id: 'forward', text: 'Forward unserved requests to Python', size: 1, done: 'v1.110.0-rc.1'},
      {id: 'dispatch', text: 'Dispatch crate and gap table', size: 3, partial: 'v1.109.0-rc.1'},
      {id: 'plans', text: 'Per model group plans at config load', size: 2, partial: 'v1.112.0-rc.1'},
      {id: 'layers', text: 'Identify, dispatch and admit layers', size: 2, partial: 'v1.112.0-rc.1'},
    ],
  },
  {
    id: 'core',
    text: 'Rust core',
    work: [
      {id: 'python-bridge', text: 'Python bridge', size: 1, done: 'v1.91.0-rc.1'},
      {id: 'host', text: 'Python host calls', size: 1, done: 'v1.103.0-rc.1'},
      {id: 'http', text: 'HTTP client', size: 1, done: 'v1.103.0-rc.1'},
      {id: 'streaming', text: 'Streaming', size: 1, done: 'v1.103.0-rc.1'},
      {id: 'async', text: 'Async bridge', size: 1, done: 'v1.104.0-rc.1'},
      {id: 'tracing', text: 'Tracing', size: 1, done: 'v1.104.0-rc.1'},
      {id: 'model-catalog', text: 'Model catalog', size: 1, done: 'v1.104.0-rc.1'},
      {id: 'config', text: 'Config parsing', size: 1, done: 'v1.105.0-rc.1'},
    ],
  },
  {
    // The providers that speak Messages natively. The first provider of a route
    // sets the pattern, so each one after it is a small piece of work.
    id: 'messages',
    text: 'Messages translation',
    work: [
      {id: 'anthropic', size: 2, partial: 'v1.104.0-rc.1', done: 'v1.111.0-rc.1'},
      {id: 'deepseek', size: 0.5, partial: 'v1.107.0-rc.1'},
      {id: 'vertex_ai', size: 0.5, partial: 'v1.107.0-rc.1', done: 'v1.112.0-rc.1'},
      {id: 'bedrock', size: 0.5, partial: 'v1.104.0-rc.1', done: 'v1.111.0-rc.1'},
      {id: 'bedrock_mantle', size: 0.5, partial: 'v1.107.0-rc.1', done: 'v1.112.0-rc.1'},
      {id: 'azure_ai', size: 0.5, partial: 'v1.94.0-rc.1', done: 'v1.111.0-rc.1'},
      {id: 'minimax', size: 0.5, partial: 'v1.107.0-rc.1'},
      {id: 'github_copilot', size: 0.5},
      {id: 'tencent', size: 0.5, partial: 'v1.107.0-rc.1'},
      {id: 'edenai', size: 0.5, partial: 'v1.107.0-rc.1'},
      {id: 'openai_like', size: 0.5},
    ],
  },
  {
    // The providers that speak Chat completions natively.
    id: 'chat-completions',
    text: 'Chat completions translation',
    work: [
      {id: 'openai', size: 2},
      {id: 'azure', size: 0.25},
      {id: 'anthropic', size: 0.25, partial: 'v1.99.0-rc.1'},
      {id: 'bedrock', size: 0.25, partial: 'v1.99.0-rc.1'},
      {id: 'vertex_ai', size: 0.25},
      {id: 'gemini', size: 0.25},
      {id: 'azure_ai', size: 0.25},
      {id: 'mistral', size: 0.25},
      {id: 'cohere', size: 0.25},
      {id: 'groq', size: 0.25},
      {id: 'xai', size: 0.25},
      {id: 'deepseek', size: 0.25},
      {id: 'together_ai', size: 0.25},
      {id: 'fireworks_ai', size: 0.25},
      {id: 'openrouter', size: 0.25},
      {id: 'databricks', size: 0.25},
      {id: 'watsonx', size: 0.25},
      {id: 'perplexity', size: 0.25},
      {id: 'deepinfra', size: 0.25},
      {id: 'cerebras', size: 0.25},
      {id: 'nvidia_nim', size: 0.25},
      {id: 'sagemaker', size: 0.25},
      {id: 'huggingface', size: 0.25},
      {id: 'replicate', size: 0.25},
      {id: 'ai21', size: 1},
      {id: 'sambanova', size: 0.25},
      {id: 'nebius', size: 0.25},
      {id: 'novita', size: 0.25},
      {id: 'hyperbolic', size: 0.25},
      {id: 'baseten', size: 0.25},
      {id: 'moonshot', size: 0.25},
      {id: 'dashscope', size: 0.25},
      {id: 'volcengine', size: 0.25},
      {id: 'minimax', size: 0.25},
      {id: 'github_copilot', size: 0.25},
      {id: 'snowflake', size: 0.25},
      {id: 'oci', size: 0.25},
      {id: 'vercel_ai_gateway', size: 0.25},
      {id: 'lm_studio', size: 0.25},
      {id: 'ollama', size: 0.25},
      {id: 'hosted_vllm', size: 0.25},
      {id: 'openai_like', size: 0.25, partial: 'v1.105.0-rc.1'},
    ],
  },
  {
    // The providers that speak Responses natively.
    id: 'responses',
    text: 'Responses translation',
    work: [
      {id: 'openai', size: 2, partial: 'v1.95.0-rc.1'},
      {id: 'azure', size: 0.25},
      {id: 'azure_ai', size: 0.25},
      {id: 'bedrock', size: 0.25},
      {id: 'bedrock_mantle', size: 0.25},
      {id: 'xai', size: 0.25},
      {id: 'openrouter', size: 0.25, partial: 'v1.107.0-rc.1'},
      {id: 'databricks', size: 0.25},
      {id: 'fireworks_ai', size: 0.25},
      {id: 'perplexity', size: 0.25},
      {id: 'github_copilot', size: 0.25},
      {id: 'chatgpt', size: 0.25},
      {id: 'hosted_vllm', size: 0.25},
      {id: 'volcengine', size: 0.25},
      {id: 'edenai', size: 0.25},
      {id: 'manus', size: 0.25},
      {id: 'sail', size: 0.25},
      {id: 'litellm_proxy', size: 0.25},
      {id: 'openai_like', size: 0.25},
    ],
  },
  {
    // The Python-only request features each route's detectors find, which keep
    // a request on Python until Rust serves them (BerriAI/litellm#46714). The
    // response cache and pre-request hooks are counted under cache and logging.
    id: 'features',
    text: 'Python-only request features',
    work: [
      {id: 'mock', text: 'Mock responses', size: 0.5, partial: 'v1.111.0-rc.1'},
      {id: 'mcp-tools', text: 'Proxy MCP tools', size: 3, partial: 'v1.111.0-rc.1'},
      {id: 'caller-client', text: 'Caller HTTP clients', size: 0.5, partial: 'v1.111.0-rc.1'},
      {id: 'timeouts', text: 'Request, stream and phase timeouts', size: 1},
      {id: 'agentic-loop', text: 'Agentic loop hooks', size: 2, partial: 'v1.111.0-rc.1'},
      {id: 'tls', text: 'TLS security level and curves', size: 1, partial: 'v1.111.0-rc.1'},
      {id: 'modify-params', text: 'modify_params rewrites', size: 1, partial: 'v1.111.0-rc.1'},
      {id: 'cache-control-injection', text: 'Prompt cache breakpoint injection', size: 1, partial: 'v1.111.0-rc.1'},
      {id: 'workload-identity', text: 'Anthropic workload identity tokens', size: 1, partial: 'v1.111.0-rc.1'},
      {id: 'thinking-retry', text: 'Thinking signature retry', size: 1, partial: 'v1.111.0-rc.1'},
      {id: 'stream-cost', text: 'Cost in streamed usage', size: 0.5, partial: 'v1.111.0-rc.1'},
      {id: 'websearch', text: 'Web search interception', size: 2, partial: 'v1.111.0-rc.1'},
      {id: 'interceptors', text: 'Messages interceptors', size: 2, partial: 'v1.111.0-rc.1'},
      {id: 'safeguards', text: 'Safeguards classifier', size: 2, partial: 'v1.111.0-rc.1'},
      {id: 'drop-params', text: 'drop_params', size: 1, partial: 'v1.104.0-rc.1'},
      {id: 'extra-body', text: 'Extra body fields', size: 0.5},
      {id: 'prompt-management', text: 'Prompt management', size: 2},
      {id: 'param-gating', text: 'Model param gating', size: 2},
      {id: 'chat-streaming', text: 'Chat completions streaming', size: 1},
      {id: 'model-list', text: 'Per-call model_list', size: 1},
      {id: 'alias-map', text: 'model_alias_map', size: 0.5},
      {id: 'text-format', text: 'text_format parsing', size: 1},
      {id: 'chat-bridge', text: 'Responses through Chat completions', size: 2},
      {id: 'response-ids', text: 'Deployment and encoded item ids', size: 2, partial: 'v1.109.0-rc.1'},
      {id: 'input-rewrite', text: 'Responses input rewrites', size: 1},
      {id: 'provider-affinity', text: 'Provider affinity header', size: 1},
      {id: 'managed-ids', text: 'Managed file and vector store ids', size: 2},
      {id: 'tool-mapping', text: 'Cache marks, tool search and tool schema repair', size: 2},
      {id: 'client-headers', text: 'Forwarded client headers', size: 0.5},
      {id: 'deployment-hook', text: 'Sync deployment hook', size: 0.5},
    ],
  },
  {
    // db.md: Rust owns the SQL, both hosts run the same text.
    id: 'db',
    text: 'DB access',
    work: [
      {id: 'registry', text: 'Query registry and Python codegen', size: 3, partial: 'v1.109.0-rc.1'},
      {id: 'executor', text: 'Python runtime and PrismaExecutor', size: 2, partial: 'v1.112.0-rc.1'},
      {id: 'ci', text: 'Schema and codegen checks in CI', size: 1},
      {id: 'gateway-queries', text: 'Key, end user and spend queries', size: 2, partial: 'v1.109.0-rc.1'},
    ],
  },
  {
    // db.md phases 3 to 6: moving the rest of Python onto the shared queries.
    // It deletes Python code rather than moving routes, so only All APIs counts it.
    id: 'prisma',
    text: 'Python off Prisma',
    work: [
      {id: 'raw-sql', text: 'Raw SQL sites on shared queries', size: 4, partial: 'v1.112.0-rc.1'},
      {id: 'orm', text: 'ORM calls on shared queries', size: 6, partial: 'v1.112.0-rc.1'},
      {id: 'asyncpg', text: 'asyncpg executor, Prisma client removed', size: 2},
      {id: 'migrations', text: 'Migrations off Prisma', size: 3},
    ],
  },
  {
    id: 'auth',
    text: 'Auth and secrets',
    work: [
      {id: 'aws', text: 'AWS auth', size: 1, done: 'v1.95.0-rc.1'},
      {id: 'azure', text: 'Azure auth', size: 1, done: 'v1.102.0-rc.1'},
      {id: 'gcp', text: 'Google Cloud auth', size: 1, done: 'v1.102.0-rc.1'},
      {id: 'secret-managers', text: 'Secret managers', size: 2, partial: 'v1.106.0-rc.1'},
      {id: 'key-lookup', text: 'Virtual key lookup and cache', size: 2, partial: 'v1.105.0-rc.1', done: 'v1.112.0-rc.1'},
      {id: 'invalidation', text: 'Key cache invalidation across hosts', size: 1, done: 'v1.112.0-rc.1'},
      {id: 'authorization', text: 'Shared authorization crate', size: 3, partial: 'v1.105.0-rc.1'},
      {id: 'jwt', text: 'JWT auth', size: 2, partial: 'v1.112.0-rc.1'},
    ],
  },
  {
    id: 'budgets',
    text: 'Budgets and rate limits',
    work: [
      {id: 'scripts', text: 'Shared rate limit scripts and key naming', size: 3, partial: 'v1.110.0-rc.1'},
      {id: 'budgets', text: 'Budget checks', size: 2, partial: 'v1.111.0-rc.1'},
    ],
  },
  {
    id: 'spend',
    text: 'Spend tracking',
    work: [
      {id: 'cost', text: 'Cost calculation', size: 1, done: 'v1.104.0-rc.1'},
      {id: 'buffer', text: 'Spend writes through the shared Redis buffer', size: 2, partial: 'v1.110.0-rc.1'},
    ],
  },
  {
    id: 'router',
    text: 'Router',
    work: [
      {id: 'strategies', text: 'Shared routing strategy crate', size: 3, done: 'v1.110.0-rc.1'},
      {id: 'health', text: 'Cooldown and health state', size: 2, done: 'v1.110.0-rc.1'},
      {id: 'fallbacks', text: 'Retries and fallbacks', size: 2, done: 'v1.110.0-rc.1'},
      {id: 'db-models', text: 'Models stored in DB', size: 1, partial: 'v1.113.0-rc.1'},
    ],
  },
  {
    id: 'logging',
    text: 'Logging and callbacks',
    work: [
      {id: 'logging', text: 'Logging callbacks', size: 1, partial: 'v1.104.0-rc.1'},
      {id: 'payload', text: 'Shared logging payload', size: 4, partial: 'v1.111.0-rc.1'},
      {id: 'prometheus', text: 'Prometheus', size: 2, partial: 'v1.113.0-rc.1'},
      {id: 'exporters', text: 'S3 and other exporters', size: 1, partial: 'v1.111.0-rc.1'},
      {id: 'hooks', text: 'Hook pipeline contract', size: 3, partial: 'v1.105.0-rc.1'},
      {id: 'custom-callbacks', text: 'Custom Python callbacks forwarded to Python', size: 1},
    ],
  },
  {
    // caching.md: native cache, gateway only, legacy Python cache frozen.
    id: 'cache',
    text: 'Response cache',
    work: [
      {id: 'backends', text: 'In-memory and Redis backends', size: 2, partial: 'v1.105.0-rc.1'},
      {id: 'compat', text: 'Python compatibility paths removed', size: 1, done: 'v1.106.0-rc.1'},
      {id: 'wiring', text: 'Cache built from config in the gateway', size: 2},
      {id: 'gaps', text: 'Cache gaps in dispatch', size: 1},
      {id: 'accounting', text: 'Cache hits in spend and logs', size: 1, partial: 'v1.105.0-rc.1'},
      {id: 'routes', text: 'Chat and Responses caching', size: 2, partial: 'v1.105.0-rc.1'},
      {id: 'other-backends', text: 'Other storage backends', size: 2, partial: 'v1.104.0-rc.1'},
      {id: 'management', text: 'Cache management endpoints', size: 1},
    ],
  },
  {
    id: 'config',
    text: 'Config',
    work: [
      {id: 'db-config', text: 'Config stored in DB', size: 2, partial: 'v1.113.0-rc.1'},
    ],
  },
  {
    // Everything below is outside Major APIs and counts only toward All
    // inference: routes and features an agent uses or that reach an LLM.
    id: 'decisions',
    text: 'Decisions',
    work: [
      {id: 'route', text: 'Decisions route', size: 2},
      {id: 'strategies', text: 'Decision strategies', size: 2},
    ],
  },
  {
    id: 'bridging',
    text: 'Bridging across APIs',
    work: [
      {id: 'messages-chat', text: 'Messages through Chat completions', size: 2},
      {id: 'messages-responses', text: 'Messages through Responses', size: 2},
      {id: 'chat-responses', text: 'Chat completions through Responses', size: 1},
    ],
  },
  {
    id: 'realtime',
    text: 'Realtime',
    work: [
      {id: 'sessions', text: 'Realtime session handling', size: 4},
      {id: 'providers', text: 'Realtime providers', size: 4},
    ],
  },
  {
    id: 'files',
    text: 'Files and batches',
    work: [
      {id: 'files', text: 'Files', size: 2},
      {id: 'batches', text: 'Batches', size: 2},
      {id: 'fine-tuning', text: 'Fine-tuning', size: 1},
    ],
  },
  {
    id: 'media',
    text: 'Audio and video',
    work: [
      {id: 'transcription', text: 'Audio transcription', size: 2},
      {id: 'speech', text: 'Text to speech', size: 2},
      {id: 'video', text: 'Video generation', size: 2},
    ],
  },
  {
    id: 'mcp',
    text: 'MCP gateway',
    work: [
      {id: 'gateway', text: 'MCP gateway', size: 6},
      {id: 'tool-calls', text: 'Tool calls through the gateway', size: 3},
    ],
  },
  {
    id: 'autorouter',
    text: 'Autorouter',
    work: [
      {id: 'autorouter', text: 'Autorouter', size: 2},
    ],
  },
  {
    id: 'guardrails',
    text: 'Guardrails',
    work: [
      {id: 'framework', text: 'Guardrail hooks', size: 4},
      {id: 'builtin', text: 'Built-in guardrails', size: 8},
    ],
  },
  {
    id: 'callbacks',
    text: 'Built-in callbacks',
    work: [
      {id: 'builtin', text: 'Remaining built-in logging callbacks', size: 8},
    ],
  },
  {
    id: 'endpoints',
    text: 'Other endpoints',
    work: [
      {id: 'embeddings', text: 'Embeddings', size: 2},
      {id: 'images', text: 'Image generation and edits', size: 3},
      {id: 'rerank', text: 'Rerank', size: 1},
      {id: 'completions', text: 'Text completions', size: 1},
      {id: 'ocr', text: 'OCR', size: 1, done: 'v1.102.0-rc.1'},
      {id: 'count-tokens', text: 'Token counting', size: 1},
      {id: 'vector-stores', text: 'Vector stores and search', size: 2},
      {id: 'search', text: 'Web search', size: 1},
      {id: 'a2a', text: 'Agent to agent', size: 2},
      {id: 'google', text: 'Google generateContent and interactions', size: 2},
      {id: 'passthrough', text: 'Provider passthrough routes', size: 4},
    ],
  },
  {
    id: 'operations',
    text: 'Operations',
    work: [
      {id: 'telemetry', text: 'Telemetry', size: 1},
      {id: 'jobs', text: 'Background jobs', size: 4},
    ],
  },
] as const satisfies readonly ComponentDeclaration[];

export type ComponentId = (typeof COMPONENTS)[number]['id'];

// A piece of work's id inside its component, like `dispatch` under `deploy`.
export type WorkId<C extends ComponentId> = Extract<(typeof COMPONENTS)[number], {id: C}>['work'][number]['id'];

// Work named by component, or `'*'` for all of a component.
export type WorkSet = {[C in ComponentId]?: readonly WorkId<C>[] | '*'};

export interface GoalDeclaration {
  id: string;
  text: string;
  endsOn?: IsoDay;
  // Targets we announced whose day has passed, drawn against the timeline.
  targets?: readonly Target[];
  // The components the goal covers, in the order the page lists them.
  components: readonly ComponentId[];
  // Describes the scope in the goal picker instead of listing it.
  summary?: string;
  // Listed in the goal picker but not selectable yet.
  disabled?: boolean;
}

// An intermediate milestone past the latest release, and the work it expects
// to reach each level by its day. Naming work that already got there is no change.
export interface PlanDeclaration {
  id: string;
  date: IsoDay;
  // A weekly goal's short name, or terms shown under a route like `e2e, simple`.
  label: string | readonly TermId[];
  route?: RouteId;
  description?: string;
  partial?: WorkSet;
  done?: WorkSet;
}

const ALL_COMPONENTS = COMPONENTS.map(component => component.id);
const MAJOR_API_COMPONENTS = [
  'deploy', 'core', 'messages', 'chat-completions', 'responses', 'features', 'db',
  'auth', 'budgets', 'spend', 'router', 'logging', 'cache', 'config',
] as const satisfies readonly ComponentId[];

export const GOALS: readonly GoalDeclaration[] = [
  {
    // The default: the major chat routes on Rust end to end, on the gateway
    // and in the SDK.
    id: 'major-apis',
    text: 'Major APIs',
    summary: 'Messages, Chat completions and Responses on the Rust gateway and SDK',
    components: MAJOR_API_COMPONENTS,
    endsOn: '2027-03-31',
    // The messages-e2e plan projected about 60% for December 1 (#3153).
    targets: [{date: '2026-12-01', percent: 60, label: 'Dec 1 target'}],
  },
  {
    // Every route an agent uses or that reaches an LLM. Admin APIs stay on
    // Python and are not counted.
    id: 'all-inference',
    text: 'All inference',
    summary: 'Every request that reaches an LLM, with admin APIs left on Python',
    components: ALL_COMPONENTS,
    endsOn: '2027-06-22',
  },
];

// Messages features that keep a request on Python today.
const MESSAGES_FEATURES = [
  'mock', 'mcp-tools', 'caller-client', 'timeouts', 'agentic-loop', 'tls', 'modify-params',
  'cache-control-injection', 'workload-identity', 'thinking-retry', 'stream-cost', 'websearch',
  'interceptors', 'safeguards', 'drop-params', 'extra-body', 'client-headers', 'deployment-hook',
] as const;

// Monthly milestones, oldest first, one per day, the first after the latest
// release. Each goal draws only the plans before its end, so a plan on a
// goal's end day counts toward it but is not drawn. When work ships, record
// the RCs above and drop or revise the plan.
// Source: https://app.notion.com/p/43043b8acdab81b0858fe1f9852f5f68
export const PLANS: readonly PlanDeclaration[] = [
  {
    id: '2027-01',
    date: '2027-01-31',
    route: 'messages',
    label: ['e2e', 'all'],
    description: 'Messages and Decisions fully on Rust, with all database access.',
    done: {
      messages: '*',
      features: MESSAGES_FEATURES,
      decisions: '*',
      db: '*',
      prisma: '*',
      operations: ['telemetry'],
    },
  },
  {
    id: '2027-02',
    date: '2027-02-28',
    route: 'responses',
    label: ['e2e', 'all'],
    description: 'Responses fully on Rust, with all cost calculation, incoming auth and custom callbacks.',
    done: {
      responses: '*',
      features: ['response-ids', 'input-rewrite', 'provider-affinity', 'managed-ids', 'tool-mapping'],
      auth: '*',
      spend: '*',
      logging: ['logging', 'payload', 'hooks', 'custom-callbacks'],
    },
  },
  {
    id: '2027-03',
    date: '2027-03-31',
    route: 'chat',
    label: ['e2e', 'all'],
    description: 'Chat completions fully on Rust, with bridging across APIs and every routing strategy.',
    done: {
      'chat-completions': '*',
      features: ['chat-streaming', 'model-list', 'alias-map', 'text-format', 'param-gating', 'prompt-management', 'chat-bridge'],
      bridging: '*',
      deploy: '*',
      core: '*',
      budgets: '*',
      router: '*',
      logging: ['prometheus', 'exporters'],
      cache: '*',
      config: '*',
    },
  },
  {
    id: '2027-04',
    date: '2027-04-30',
    label: 'Realtime and MCP',
    description: 'Realtime sessions, files and batches, audio and video, the MCP gateway and the autorouter on Rust.',
    done: {realtime: '*', files: '*', media: '*', mcp: '*', autorouter: '*'},
  },
  {
    id: '2027-05',
    date: '2027-05-31',
    label: 'Guardrails and endpoints',
    description: 'Every built-in guardrail and callback, and every remaining endpoint and passthrough, on Rust.',
    done: {guardrails: '*', callbacks: '*', endpoints: '*'},
  },
  {
    id: '2027-06',
    date: '2027-06-22',
    label: 'All inference',
    description: 'Background jobs on Rust, and every inference request served by Rust.',
    done: {operations: ['jobs']},
  },
];

export const CATALOG = {components: COMPONENTS, goals: GOALS, plans: PLANS};
