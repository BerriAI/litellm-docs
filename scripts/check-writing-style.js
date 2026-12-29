#!/usr/bin/env node
/**
 * Writing style check for LiteLLM docs.
 *
 * Errors (fail the build):
 *   - em dashes used as prose punctuation
 *   - sanctimonious or lecturing phrases (e.g. "We take security extremely seriously",
 *     "Of course,", "Obviously,")
 *   - credential-shaped literals (API keys, Bearer/Basic auth headers, JWTs,
 *     PEM private key blocks, connection strings with literal passwords)
 *
 * Warnings (informational, or errors with --strict):
 *   - inflated vocabulary that reads as AI-generated ("utilize", "seamless", ...)
 *
 * Usage:
 *   node scripts/check-writing-style.js [--strict] [--warnings] [paths...]
 *
 * Defaults to scanning `docs/`. Table cells, fenced code blocks, and
 * `- **Term** — description` list labels are exempt from the em-dash check.
 * Credential-shaped literals are checked everywhere, including fenced code
 * blocks and frontmatter, with no escape hatch.
 *
 * One escape hatch for prose rules, for text we are not free to edit (approved
 * customer quotes, co-published copy, verbatim quotations). Put this MDX
 * comment on the line before, with a reason:
 *
 *   {\/* style-lint-allow-next-line em-dash: reason *\/}
 *   {\/* style-lint-allow-next-line sanctimonious: reason *\/}
 *
 * It exempts exactly the next line. There is no file-level or global opt-out:
 * if you are writing the sentence yourself, rewrite it instead.
 */

const fs = require("fs");
const path = require("path");

const EM_DASH = "\u2014";

const SANCTIMONIOUS_PATTERNS = [
  [
    /\bwe\s+take\s+security\s+(?:extremely\s+|very\s+)?seriously\b/i,
    "sanctimonious phrasing: state what we did with a concrete number or date instead",
  ],
  [
    /\bsecurity\s+(?:has\s+always\s+been\s+(?:our|a)|is\s+our)\s+top\s+priority\b/i,
    "sanctimonious phrasing: state what we did with a concrete number or date instead",
  ],
  [
    /\bwe\s+believe\s+in\s+radical\s+transparency\b/i,
    "sanctimonious phrasing: show the work instead of claiming virtue",
  ],
  [
    /\bthis\s+is\s+(?:simply\s+)?the\s+right\s+thing\s+to\s+do\b/i,
    "sanctimonious phrasing: state the concrete reason and next step instead",
  ],
  [
    /\bunlike\s+(?:many|most|other)\s+vendors\b/i,
    "sanctimonious phrasing: describe what LiteLLM does without implying others do worse",
  ],
  [
    /\bas\s+any\s+responsible\s+(?:open[- ]source\s+)?project\s+should\b/i,
    "sanctimonious phrasing: describe what LiteLLM does without implying others do worse",
  ],
  [
    /\bwe\s+hold\s+ourselves\s+to\s+a\s+higher\s+standard\b/i,
    "sanctimonious phrasing: state concrete practices or numbers instead",
  ],
  [
    /\bof\s+course,/i,
    'lecturing phrasing: drop "Of course," and state the fact or next step directly',
  ],
  [
    /\bobviously,/i,
    'lecturing phrasing: drop "Obviously," and state the fact directly',
  ],
  [
    /\bfortunately,/i,
    'lecturing phrasing: drop "Fortunately," and state what happened and what the reader should do',
  ],
  [
    /\bas\s+you\s+should\s+(?:already\s+)?know\b/i,
    "lecturing phrasing: state the prerequisite or next step plainly",
  ],
  [
    /\busers\s+should\s+always\b/i,
    "lecturing phrasing: give a direct imperative step instead",
  ],
];

const API_KEY_PATTERNS = [
  /\bsk-ant-(?:api\d{2}-|admin\d{2}-)?[A-Za-z0-9_-]{16,}\b/,
  /\bsk-(?:proj|svcacct|admin)-[A-Za-z0-9_-]{16,}\b/,
  /\bsk-[A-Za-z0-9]{32,}\b/,
  /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/,
  /\bgithub_pat_[A-Za-z0-9_]{20,}\b/,
  /\bAIza[0-9A-Za-z_-]{35}\b/,
  /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/,
  /\b(?:sk|rk|pk)_live_[0-9A-Za-z]{16,}\b/,
  /\bhf_[A-Za-z0-9]{20,}\b/,
  /\bgsk_[A-Za-z0-9]{20,}\b/,
  /\bpplx-[A-Za-z0-9]{20,}\b/,
  /\br8_[A-Za-z0-9]{20,}\b/,
  /\bpypi-AgEIcHlwaS5vcmc[A-Za-z0-9_-]{30,}\b/,
  /\bSG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}(?![A-Za-z0-9_-])/,
];

const AWS_KEY_PATTERN = /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g;
const AWS_OFFICIAL_EXAMPLE_KEY = ["AKIA", "IOSFODNN7", "EXAMPLE"].join("");
const JWT_PATTERN = /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/;
const BEARER_PATTERN = /\bBearer\s+([A-Za-z0-9._~+/-]{26,})/g;
const BEARER_PLACEHOLDER =
  /(?:^os\.environ\/|\.\.\.|[*<${}]|(?:^|[-_/.])(?:your|placeholder|example|token|key|secret|credential|replace|litellm|xxx)(?:$|[-_/.]))/i;
const BASIC_PATTERN = /\bBasic\s+([A-Za-z0-9+/]{8,}={0,2})(?![A-Za-z0-9+/=])/g;
const CONN_STRING_PATTERN =
  /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|rediss?|amqps?|mssql):\/\/([^\s:@/]+):([^\s@/]+)@([^\s/]+)/gi;
const PLACEHOLDER_PASSWORD =
  /^(?:os\.environ\/[A-Za-z_][A-Za-z0-9_]*|<[^>]+>|\$\{?[A-Za-z_][A-Za-z0-9_]*\}?|\{[^}]+\}|\[[^\]]+\]|\.\.\.|(?:your[-_]?|my[-_]?|replace[-_]?with[-_]?|example[-_]?|dummy[-_]?|test[-_]?|fake[-_]?|db)?(?:pass(?:word)?|pwd|secret|token|auth|changeme|change[-_]?me)(?:9090)?)$/i;
const PEM_PRIVATE_KEY_PATTERN =
  /-----BEGIN [A-Z0-9 -]*PRIVATE KEY-----(?:\\n|\r?\n)[ \t]*(?![.<])[A-Za-z0-9+/=]{16,}/g;

const WORD_PATTERNS = [
  [/\butiliz(e|es|ed|ing)\b/i, 'use "use"'],
  [/\bin order to\b/i, 'use "to"'],
  [/\bleverag(e|es|ed|ing)\b/i, 'use "use"'],
  [/\bseamless(ly)?\b/i, 'use "smooth", "easy", or drop it'],
  [/\bcomprehensive(ly)?\b/i, 'use "complete", "full", or drop it'],
  [/\bdelve[sd]?\b|\bdeep dive\b/i, 'use "examine" or "explore"'],
  [/\bit'?s important to note that\b|\bit is worth noting that\b/i, "state it directly"],
  [/\bcould potentially\b|\bmay potentially\b/i, 'use "may" or "can"'],
  [/\bgenuinely\b|\btruly\b/i, "drop the intensifier if it adds nothing"],
  [/\bgame-?changer\b|\brevolutioniz(e|es|ed|ing)\b|\bsupercharge[sd]?\b/i, "describe the actual effect"],
  [/\bunlock(s|ed|ing)? (the|your|its) (power|potential)\b/i, "say what it does"],
];

const MARKDOWN_FILE = /\.mdx?$/;
const CODE_OR_TEXT_FILE = /\.(?:[cm]?jsx?|tsx?|py|ya?ml|sh|sql|log|txt|csv|html|json)$/;
const SYNCED_API_REFERENCE = /(?:^|[\\/])static[\\/]openapi\.json$/;
const PERSONAL_DATA = /[\w.%+-]+@[\w-]+\.[\w.-]+|\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}|\bsk-[\w-]{16,}/;

function collectFiles(target) {
  const stat = fs.statSync(target);
  if (!stat.isDirectory()) {
    if (SYNCED_API_REFERENCE.test(target)) return [];
    return MARKDOWN_FILE.test(target) || CODE_OR_TEXT_FILE.test(target) ? [target] : [];
  }
  const out = [];
  for (const entry of fs.readdirSync(target, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    out.push(...collectFiles(path.join(target, entry.name)));
  }
  return out;
}

// A dash that only labels a list item or table cell is typography, not prose.
const LIST_LABEL = new RegExp(
  `^([-*+]|\\d+\\.)\\s+(\\*\\*[^*]+\\*\\*|\\[[^\\]]+\\]\\([^)]+\\)|\`[^\`]+\`)\\s*${EM_DASH}`
);

// The escape hatch, deliberately scoped to a single following line and
// required to carry a reason.
const ALLOW_EM_DASH = /^\{\/\*\s*style-lint-allow-next-line\s+em-dash\s*:\s*\S.*\*\/\}$/;
const ALLOW_SANCTIMONIOUS = /^\{\/\*\s*style-lint-allow-next-line\s+sanctimonious\s*:\s*\S.*\*\/\}$/;

function isExemptDashLine(line) {
  const trimmed = line.trim();
  if (trimmed.startsWith("|")) return true;
  const count = (line.match(new RegExp(EM_DASH, "g")) || []).length;
  return count === 1 && LIST_LABEL.test(trimmed);
}

function isLiteralBasicAuth(encoded) {
  if (encoded.length % 4 === 1) return false;
  try {
    const decoded = Buffer.from(encoded, "base64").toString("utf8");
    if (!/^[\x21-\x7e]+:[\x21-\x7e]+$/.test(decoded)) return false;
    const colon = decoded.indexOf(":");
    const pass = decoded.slice(colon + 1);
    return !PLACEHOLDER_PASSWORD.test(pass);
  } catch {
    return false;
  }
}

function findSecretErrorOnLine(line) {
  if (JWT_PATTERN.test(line)) {
    return "credential-shaped literal (JWT): replace with a placeholder like <JWT_TOKEN> or an env var";
  }

  for (const pattern of API_KEY_PATTERNS) {
    if (pattern.test(line)) {
      return "credential-shaped literal (API key): replace with a placeholder like <API_KEY> or an env var";
    }
  }

  AWS_KEY_PATTERN.lastIndex = 0;
  let awsMatch;
  while ((awsMatch = AWS_KEY_PATTERN.exec(line)) !== null) {
    if (awsMatch[0] !== AWS_OFFICIAL_EXAMPLE_KEY) {
      return "credential-shaped literal (AWS access key): replace with a placeholder like <AWS_ACCESS_KEY_ID> or an env var";
    }
  }

  BEARER_PATTERN.lastIndex = 0;
  let bearerMatch;
  while ((bearerMatch = BEARER_PATTERN.exec(line)) !== null) {
    if (!BEARER_PLACEHOLDER.test(bearerMatch[1])) {
      return "credential-shaped literal (Bearer header): replace with a placeholder like Bearer <API_KEY> or an env var";
    }
  }

  BASIC_PATTERN.lastIndex = 0;
  let basicMatch;
  while ((basicMatch = BASIC_PATTERN.exec(line)) !== null) {
    if (isLiteralBasicAuth(basicMatch[1])) {
      return "credential-shaped literal (Basic auth header): replace with a placeholder like Basic <BASE64_CREDENTIALS> or an env var";
    }
  }

  CONN_STRING_PATTERN.lastIndex = 0;
  let connMatch;
  while ((connMatch = CONN_STRING_PATTERN.exec(line)) !== null) {
    const password = connMatch[2];
    if (!PLACEHOLDER_PASSWORD.test(password)) {
      return "credential-shaped literal (connection string with password): replace the password with <password> or an env var";
    }
  }

  return null;
}

function pemErrors(content, lines, file) {
  const errors = [];
  // Check multiline (and single-line \n-escaped) PEM private key blocks anywhere in the file.
  PEM_PRIVATE_KEY_PATTERN.lastIndex = 0;
  let pemMatch;
  while ((pemMatch = PEM_PRIVATE_KEY_PATTERN.exec(content)) !== null) {
    const lineNo = content.slice(0, pemMatch.index).split("\n").length;
    errors.push({
      file,
      lineNo,
      line: lines[lineNo - 1] || "",
      redactLine: true,
      message:
        "credential-shaped literal (private key block): replace key material with ... or a file path/env var",
    });
  }
  return errors;
}

function credentialErrors(content, lines, file) {
  const lineErrors = lines.flatMap((line, idx) => {
    const message = findSecretErrorOnLine(line);
    return message ? [{ file, lineNo: idx + 1, line, redactLine: true, message }] : [];
  });
  return [...pemErrors(content, lines, file), ...lineErrors];
}

function checkContent(content, file = "<input>", { credentialsOnly = CODE_OR_TEXT_FILE.test(file) } = {}) {
  const lines = content.split("\n");
  if (credentialsOnly) return { errors: credentialErrors(content, lines, file), warnings: [] };
  const errors = pemErrors(content, lines, file);
  const warnings = [];
  let inFence = false;
  let inFrontmatter = lines[0] === "---";

  lines.forEach((line, idx) => {
    const lineNo = idx + 1;

    const secretMessage = findSecretErrorOnLine(line);
    const hasSecret = Boolean(secretMessage);
    if (secretMessage) {
      errors.push({ file, lineNo, line, redactLine: true, message: secretMessage });
    }

    if (inFrontmatter) {
      if (lineNo > 1 && line === "---") inFrontmatter = false;
      return;
    }
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence;
      return;
    }
    if (inFence) return;

    const prevLine = (lines[idx - 1] || "").trim();
    const allowedEmDash = ALLOW_EM_DASH.test(prevLine);
    if (line.includes(EM_DASH) && !isExemptDashLine(line) && !allowedEmDash) {
      errors.push({
        file,
        lineNo,
        line,
        redactLine: hasSecret,
        message: "em dash in prose: use a comma, colon, semicolon, or two sentences",
      });
    }

    const prose = line.replace(/`[^`]*`/g, "").replace(/\]\([^)]*\)/g, "]");

    const allowedSanctimonious = ALLOW_SANCTIMONIOUS.test(prevLine);
    if (!allowedSanctimonious) {
      for (const [pattern, hint] of SANCTIMONIOUS_PATTERNS) {
        const match = prose.match(pattern);
        if (match) {
          errors.push({ file, lineNo, line, redactLine: hasSecret, message: `"${match[0]}": ${hint}` });
          break;
        }
      }
    }

    for (const [pattern, hint] of WORD_PATTERNS) {
      const match = prose.match(pattern);
      if (match) {
        warnings.push({ file, lineNo, line, redactLine: hasSecret, message: `"${match[0]}": ${hint}` });
        break;
      }
    }
  });

  return { errors, warnings };
}

function checkFile(file, options) {
  return checkContent(fs.readFileSync(file, "utf8"), file, options);
}

function report(items, label) {
  console.log(`\n${label} (${items.length}):`);
  for (const item of items) {
    console.log(`  ${item.file}:${item.lineNo}  ${item.message}`);
    if (!item.redactLine && !PERSONAL_DATA.test(item.line)) {
      console.log(`    ${item.line.trim().slice(0, 160)}`);
    }
  }
}

function main() {
  const args = process.argv.slice(2);
  const strict = args.includes("--strict");
  const credentialsOnly = args.includes("--credentials-only");
  const showWarnings = strict || args.includes("--warnings");
  const targets = args.filter((a) => !a.startsWith("--"));
  const roots = targets.length ? targets : ["docs"];

  const files = roots.flatMap(collectFiles);
  const errors = [];
  const warnings = [];
  for (const file of files) {
    const result = checkFile(file, credentialsOnly ? { credentialsOnly } : undefined);
    errors.push(...result.errors);
    warnings.push(...result.warnings);
  }

  console.log(`Checked ${files.length} files in: ${roots.join(", ")}`);
  if (showWarnings && warnings.length) report(warnings, "Vocabulary warnings");
  if (errors.length) report(errors, "Errors");

  const failed = errors.length > 0 || (strict && warnings.length > 0);
  if (failed) {
    console.log(
      "\nSee AGENTS.md for the writing rules. Rewrite the flagged lines instead of adding exceptions."
    );
    process.exit(1);
  }
  console.log(
    `No writing style or credential errors found.${showWarnings ? "" : ` ${warnings.length} vocabulary warnings (run with --warnings to list).`}`
  );
}

if (require.main === module) {
  main();
}

module.exports = { checkContent, checkFile, collectFiles, findSecretErrorOnLine };
