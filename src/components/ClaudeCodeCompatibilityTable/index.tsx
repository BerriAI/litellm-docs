import React from "react";
import matrix from "@site/src/data/compatibility-matrix.json";
import styles from "./styles.module.css";

/**
 * Claude Code compatibility matrix table.
 *
 * Renders the JSON published daily by the populator
 * (`tests/claude_code/cron_vm/run_daily.sh` in BerriAI/litellm) into a
 * features-by-providers grid. Each cell shows pass / fail / not_tested /
 * not_applicable; failure cells expose the upstream error on hover.
 *
 * The JSON is bundled at build time (no fetch), so the docs page works
 * offline and the matrix value at any commit is whatever the JSON
 * checked into that commit said.
 */

type CellStatus = "pass" | "fail" | "not_tested" | "not_applicable";

interface Cell {
  status: CellStatus;
  error?: string;
  reason?: string;
}

interface Feature {
  id: string;
  name: string;
  providers: Record<string, Cell>;
}

interface Matrix {
  schema_version: string;
  generated_at: string;
  litellm_version: string;
  claude_code_version: string;
  providers: string[];
  features: Feature[];
}

const PROVIDER_LABELS: Record<string, string> = {
  anthropic: "Anthropic",
  bedrock_invoke: "Bedrock (Invoke)",
  bedrock_converse: "Bedrock (Converse)",
  vertex_ai: "Vertex AI",
  azure: "Azure (Foundry)",
  openai: "OpenAI",
  azure_openai: "Azure OpenAI",
  bedrock_mantle: "Bedrock (Mantle)",
  vertex_ai_gpt: "Vertex AI",
};

const GPT_PROVIDERS = new Set([
  "openai",
  "azure_openai",
  "bedrock_mantle",
  "vertex_ai_gpt",
]);

const STATUS_LABEL: Record<CellStatus, string> = {
  pass: "passing",
  fail: "failing",
  not_tested: "not tested",
  not_applicable: "not applicable",
};

const STATUS_GLYPH: Record<CellStatus, string> = {
  pass: "✅",
  fail: "❌",
  not_tested: "—",
  not_applicable: "n/a",
};

function cellTitle(cell: Cell): string {
  if (cell.status === "fail" && cell.error) return cell.error;
  if (cell.status === "not_applicable" && cell.reason) return cell.reason;
  if (cell.status === "not_tested") return "no test ran for this combination";
  return "passing";
}

function label(provider: string): string {
  return PROVIDER_LABELS[provider] ?? provider;
}

function cellFor(feature: Feature, provider: string): Cell {
  return feature.providers[provider] ?? { status: "not_tested" };
}

export default function ClaudeCodeCompatibilityTable(): JSX.Element {
  const m = matrix as Matrix;
  const groups = [
    {
      title: "Claude models",
      providers: m.providers.filter((p) => !GPT_PROVIDERS.has(p)),
    },
    {
      title: "GPT models",
      providers: m.providers.filter((p) => GPT_PROVIDERS.has(p)),
    },
  ]
    .filter((g) => g.providers.length > 0)
    .map((g) => {
      const tested = (f: Feature) =>
        g.providers.some((p) => cellFor(f, p).status !== "not_tested");
      return {
        ...g,
        features: m.features.filter(tested),
        untested: m.features.filter((f) => !tested(f)),
      };
    });
  const notes = groups.flatMap((group) =>
    group.features.flatMap((feature) =>
      group.providers.flatMap((p) => {
        const cell = cellFor(feature, p);
        const text = cell.status === "fail" ? cell.error : cell.reason;
        if (cell.status !== "fail" && cell.status !== "not_applicable") return [];
        if (!text) return [];
        return [
          {
            feature: feature.name,
            provider: `${label(p)} (${group.title})`,
            text,
          },
        ];
      }),
    ),
  );
  return (
    <div className={styles.wrapper}>
      <div className={styles.meta}>
        <span>
          litellm <code>{m.litellm_version}</code>
        </span>
        <span>
          claude code <code>{m.claude_code_version}</code>
        </span>
        <span>
          generated <code>{m.generated_at}</code>
        </span>
      </div>
      {groups.map((group) => (
        <section key={group.title} className={styles.group}>
          <h3 className={styles.groupTitle}>{group.title}</h3>
          <table className={styles.table}>
            <thead>
              <tr>
                <th className={styles.featureCol}>Feature</th>
                {group.providers.map((p) => (
                  <th key={p}>{label(p)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {group.features.map((feature) => (
                <tr key={feature.id}>
                  <th scope="row" className={styles.featureCol}>
                    {feature.name}
                  </th>
                  {group.providers.map((p) => {
                    const cell = cellFor(feature, p);
                    return (
                      <td
                        key={p}
                        className={styles[`status_${cell.status}`]}
                        title={cellTitle(cell)}
                        data-label={label(p)}
                      >
                        <span
                          role="img"
                          aria-label={STATUS_LABEL[cell.status]}
                        >
                          {STATUS_GLYPH[cell.status]}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          {group.untested.length > 0 && (
            <p className={styles.untested}>
              Not tested on these providers yet:{" "}
              {group.untested.map((f) => f.name).join(", ")}.
            </p>
          )}
        </section>
      ))}
      {notes.length > 0 && (
        <details className={styles.notes}>
          <summary>
            Failure and not-applicable details ({notes.length})
          </summary>
          <ul>
            {notes.map((n) => (
              <li key={`${n.feature}-${n.provider}`}>
                <strong>
                  {n.feature}, {n.provider}:
                </strong>{" "}
                {n.text}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
