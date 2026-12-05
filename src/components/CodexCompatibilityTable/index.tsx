import React from 'react';
import matrix from '@site/src/data/codex-compatibility-matrix.json';
import {cellAt, cellKey, numberNotes, type Cell, type CellStatus, type Matrix} from './notes';
import styles from './styles.module.css';

const COLUMN_LABELS: Record<string, string> = {
  bedrock_mantle: 'Bedrock Mantle (GPT)',
  bedrock_runtime: 'Bedrock Runtime (GPT)',
  azure_openai: 'Azure OpenAI (GPT)',
  openai: 'OpenAI (GPT)',
  claude_bedrock: 'Bedrock (Claude)',
  vertex_ai: 'Vertex AI (Gemini)',
  claude_azure_ai: 'Azure AI Foundry (Claude)',
};

const STATUS_GLYPH: Record<CellStatus, string> = {
  pass: '✅',
  fail: '❌',
  known_gap: '⚠️',
  not_tested: '—',
};

const STATUS_LABEL: Record<CellStatus, string> = {
  pass: 'Passes',
  fail: 'Fails',
  known_gap: 'Known gap',
  not_tested: 'Not tested',
};

const COMMIT_RE = /^[0-9a-f]{7,40}$/;

function cellTitle(cell: Cell): string {
  if (cell.status === 'pass' && cell.first_attempt_error) {
    return `passed on a rerun; the first attempt failed with ${cell.first_attempt_error}`;
  }
  return STATUS_LABEL[cell.status];
}

function LitellmVersion({version}: {version: string}): JSX.Element {
  if (!COMMIT_RE.test(version)) {
    return <code>{version}</code>;
  }
  return (
    <a href={`https://github.com/BerriAI/litellm/commit/${version}`}>
      <code>{version.slice(0, 12)}</code>
    </a>
  );
}

export default function CodexCompatibilityTable(): JSX.Element {
  const m = matrix as Matrix;
  const {notes, cellNotes} = numberNotes(m);
  return (
    <div className={styles.wrapper}>
      <div className={styles.meta}>
        <span>
          litellm <LitellmVersion version={m.litellm_version} />
        </span>
        <span>
          codex <code>{m.codex_version}</code>
        </span>
        <span>
          generated <code>{m.generated_at.slice(0, 10)}</code>
        </span>
      </div>
      <div className={styles.scroll}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th className={styles.featureCol}>Feature</th>
              {m.providers.map(provider => (
                <th key={provider}>{COLUMN_LABELS[provider] ?? provider}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {m.features.map(feature => (
              <tr key={feature.id}>
                <th scope="row" className={styles.featureCol}>
                  {feature.name}
                </th>
                {m.providers.map(provider => {
                  const cell = cellAt(feature, provider);
                  const note = cellNotes.get(cellKey(feature.id, provider));
                  return (
                    <td key={provider} className={styles[`status_${cell.status}`]} title={cellTitle(cell)}>
                      {STATUS_GLYPH[cell.status]}
                      {note && (
                        <sup>
                          <a href={`#codex-note-${note.number}`}>{note.number}</a>
                        </sup>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {notes.length > 0 && (
        <ol className={styles.notes}>
          {notes.map(note => (
            <li key={note.number} id={`codex-note-${note.number}`}>
              <strong>{STATUS_LABEL[note.status]}.</strong> {note.text}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
