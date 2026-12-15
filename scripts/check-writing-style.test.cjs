const assert = require("node:assert/strict");
const test = require("node:test");
const { checkContent } = require("./check-writing-style.js");

test("passes plain technical prose and placeholder credentials", () => {
  const sample = [
    "---",
    "title: Virtual keys",
    "---",
    "",
    "Set `LITELLM_MASTER_KEY` before starting the proxy. Clients can of course still reuse the connection after each response finishes.",
    "Per-request latency at the HTTP layer showed nothing obviously wrong.",
    "",
    "```bash",
    'curl -H "Authorization: Bearer <YOUR_API_KEY>" https://proxy.example.com/v1/chat/completions',
    'curl -H "Authorization: Bearer os.environ/UPSTREAM_MCP_TOKEN" https://proxy.example.com/mcp',
    'curl -H "Authorization: Basic ' + Buffer.from("username:password").toString("base64") + '" https://proxy.example.com/mcp',
    'export DATABASE_URL="postgresql://<user>:<password>@<host>:5432/litellm"',
    'export MCP_JWT_SIGNING_KEY="-----BEGIN RSA PRIVATE KEY-----\\n..."',
    "```",
  ].join("\n");

  const { errors } = checkContent(sample, "pass-sample.md");
  assert.deepEqual(errors, []);
});

test("fails on sanctimonious and lecturing phrases in prose", () => {
  const phrases = [
    "We take security extremely seriously at our company.",
    "Security has always been our top priority.",
    "We believe in radical transparency when shipping fixes.",
    "This is simply the right thing to do.",
    "Unlike many vendors, we publish advisories quickly.",
    "As any responsible open source project should, we patch fast.",
    "We hold ourselves to a higher standard.",
    "Of course, you should rotate your keys.",
    "Obviously, every deployment needs TLS.",
    "Fortunately, users who followed best practices were unaffected.",
    "As you should already know, proxies terminate TLS.",
    "Users should always upgrade immediately.",
  ];

  for (const line of phrases) {
    const { errors } = checkContent(line, "sanctimonious.md");
    assert.equal(errors.length, 1, `expected 1 error for: ${line}`);
  }
});

test("allows sanctimonious phrase inside fenced code blocks or with allow-next-line pragma", () => {
  const inFence = [
    "```text",
    "We take security extremely seriously.",
    "```",
  ].join("\n");
  assert.deepEqual(checkContent(inFence, "fence.md").errors, []);

  const withPragma = [
    "{/* style-lint-allow-next-line sanctimonious: verbatim customer quote */}",
    "Of course, we kept the original copy.",
  ].join("\n");
  assert.deepEqual(checkContent(withPragma, "pragma.md").errors, []);
});

test("fails on credential-shaped API keys, JWTs, auth headers, private keys, and DB URLs", () => {
  // Build secret-shaped test inputs at runtime so no credential literals sit in the repo.
  const openAiKey = ["sk", "proj", "9xK2mN4pQ7rS1tU5vW8yZ3aB"].join("-");
  const anthropicKey = ["sk", "ant", "api03", "9xK2mN4pQ7rS1tU5vW8yZ3aB"].join("-");
  const githubPat = ["ghp", "9xK2mN4pQ7rS1tU5vW8yZ3aB6cD0eF2gH4jK"].join("_");
  const awsKey = ["AKIA", "7X9Q2M4P8R1T5V3W"].join("");
  const jwt = [
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9",
    "eyJzdWIiOiJ1c2VyXzEyMzQ1In0",
    "9xK2mN4pQ7rS1tU5vW8yZ3aB6cD0eF2gH4jK",
  ].join(".");
  const bearerToken = "Bearer " + ["9xK2mN4pQ7rS1tU5", "vW8yZ3aB6cD0eF2g"].join("");
  const basicAuth = "Authorization: Basic " + Buffer.from(["admin", "S3cr3tP4ss123"].join(":")).toString("base64");
  const dbUrl = ["postgresql://appuser", "Sup3rS3cret99@db.internal:5432/prod"].join(":");
  const pemBlock = [
    ["-----BEGIN", "RSA PRIVATE KEY-----"].join(" "),
    ["MIIEowIBAAKCAQEA", "7x9q2m4p8r1t5v3w"].join(""),
    ["-----END", "RSA PRIVATE KEY-----"].join(" "),
  ].join("\n");

  const cases = [
    ["OpenAI key", `OPENAI_API_KEY=${openAiKey}`],
    ["Anthropic key", `ANTHROPIC_API_KEY=${anthropicKey}`],
    ["GitHub PAT", `GITHUB_TOKEN=${githubPat}`],
    ["AWS access key", `AWS_ACCESS_KEY_ID=${awsKey}`],
    ["JWT", `token: "${jwt}"`],
    ["Bearer header", `Authorization: ${bearerToken}`],
    ["Basic auth header", basicAuth],
    ["Connection string with password", `DATABASE_URL="${dbUrl}"`],
    ["PEM private key block", pemBlock],
  ];

  for (const [label, snippet] of cases) {
    const fenced = ["```bash", snippet, "```"].join("\n");
    const { errors } = checkContent(fenced, `${label}.md`);
    assert.ok(errors.length >= 1, `expected credential error for ${label}`);
    assert.match(errors[0].message, /credential-shaped literal/);
    assert.equal(errors[0].redactLine, true);
  }
});

test("credential check cannot be bypassed with allow-next-line pragma", () => {
  const openAiKey = ["sk", "proj", "9xK2mN4pQ7rS1tU5vW8yZ3aB"].join("-");
  const sample = [
    "{/* style-lint-allow-next-line sanctimonious: cannot bypass secrets */}",
    `api_key: "${openAiKey}"`,
  ].join("\n");
  const { errors } = checkContent(sample, "no-bypass.md");
  assert.equal(errors.length, 1);
  assert.match(errors[0].message, /credential-shaped literal/);
});

test("catches shorter Basic auth credentials and redacts all diagnostics on secret-bearing lines", () => {
  const shortBasic = "Authorization: Basic " + Buffer.from(["admin", "123"].join(":")).toString("base64");
  const basicRes = checkContent(shortBasic, "short-basic.md");
  assert.equal(basicRes.errors.length, 1);
  assert.match(basicRes.errors[0].message, /Basic auth header/);

  const openAiKey = ["sk", "proj", "9xK2mN4pQ7rS1tU5vW8yZ3aB"].join("-");
  const mixedLine = `Of course, utilize API_KEY=${openAiKey} here.`;
  const mixedRes = checkContent(mixedLine, "mixed.md");
  assert.equal(mixedRes.errors.length, 2);
  assert.equal(mixedRes.warnings.length, 1);
  assert.ok(mixedRes.errors.every((e) => e.redactLine === true));
  assert.ok(mixedRes.warnings.every((w) => w.redactLine === true));
});

test("code and text files get only the credential check", () => {
  const githubPat = ["ghp", "9xK2mN4pQ7rS1tU5vW8yZ3aB6cD0eF2gH4jK"].join("_");
  const component = `// Of course this card — a demo\nexport const token = "${githubPat}";\n`;
  const { errors, warnings } = checkContent(component, "src/components/Card.jsx");
  assert.deepEqual(errors.map((e) => [e.lineNo, e.redactLine]), [[2, true]]);
  assert.deepEqual(warnings, []);
});

test("content checked without a filename gets the prose checks", () => {
  const { errors } = checkContent("Of course this card — a demo");
  assert.match(errors.map((e) => e.message).join("\n"), /em dash/);
});

test("the CLI reads code files, honors --credentials-only, and never prints a line holding personal data", () => {
  const fs = require("node:fs");
  const os = require("node:os");
  const path = require("node:path");
  const { spawnSync } = require("node:child_process");
  const githubPat = ["ghp", "9xK2mN4pQ7rS1tU5vW8yZ3aB6cD0eF2gH4jK"].join("_");
  const address = ["jane.doe", "gmail.com"].join("@");
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "writing-style-"));
  fs.writeFileSync(path.join(root, "page.md"), `Reach jane — ${address}\nCall (147) 263-9084 — any time\n`);
  fs.writeFileSync(path.join(root, "example.py"), `TOKEN = "${githubPat}"\n`);
  fs.mkdirSync(path.join(root, "static"));
  fs.writeFileSync(path.join(root, "static", "openapi.json"), `{"token": "${githubPat}"}\n`);
  fs.writeFileSync(path.join(root, "static", "fixture.json"), `{"token": "${githubPat}"}\n`);
  const run = (...args) => spawnSync(process.execPath, [path.join(__dirname, "check-writing-style.js"), ...args, root], { encoding: "utf8" });

  const full = run();
  assert.equal(full.status, 1);
  assert.match(full.stdout, /page\.md:1  em dash/);
  assert.match(full.stdout, /page\.md:2  em dash/);
  assert.match(full.stdout, /example\.py:1  credential-shaped literal/);
  assert.ok(!full.stdout.includes(address));
  assert.ok(!full.stdout.includes("263-9084"));

  const credentialsOnly = run("--credentials-only");
  assert.equal(credentialsOnly.status, 1);
  assert.doesNotMatch(credentialsOnly.stdout, /em dash/);
  assert.match(credentialsOnly.stdout, /example\.py:1  credential-shaped literal/);
  assert.match(credentialsOnly.stdout, /fixture\.json:1  credential-shaped literal/);
  assert.doesNotMatch(full.stdout + credentialsOnly.stdout, /openapi\.json/);
  fs.rmSync(root, { recursive: true });
});
