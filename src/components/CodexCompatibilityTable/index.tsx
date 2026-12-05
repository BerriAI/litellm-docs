import React from 'react';
import matrix from '@site/src/data/codex-compatibility-matrix.json';
import {
  STATUS_GLYPH,
  STATUS_LABEL,
  cellAt,
  cellKey,
  columnLabel,
  commitUrl,
  numberNotes,
  supportedMatrix,
  type Matrix,
} from './matrix';
import styles from './styles.module.css';

function LitellmVersion({version}: {version: string}): JSX.Element {
  const url = commitUrl(version);
  if (!url) {
    return <code>{version}</code>;
  }
  return (
    <a href={url}>
      <code>{version.slice(0, 12)}</code>
    </a>
  );
}

export default function CodexCompatibilityTable(): JSX.Element {
  const m = supportedMatrix(matrix as Matrix);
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
                <th key={provider}>{columnLabel(provider)}</th>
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
                    <td key={provider} className={styles[`status_${cell.status}`]} title={STATUS_LABEL[cell.status]}>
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
