export type CellStatus = 'pass' | 'fail' | 'known_gap' | 'not_tested';

export interface Cell {
  status: CellStatus;
  error?: string;
  reason?: string;
  first_attempt_error?: string;
}

export interface Feature {
  id: string;
  name: string;
  providers: Record<string, Cell>;
}

export interface Matrix {
  schema_version: string;
  generated_at: string;
  litellm_version: string;
  codex_version: string;
  providers: string[];
  features: Feature[];
}

export interface Note {
  number: number;
  status: CellStatus;
  text: string;
}

export interface NumberedNotes {
  notes: Note[];
  cellNotes: Map<string, Note>;
}

export const COLUMN_LABELS: Record<string, string> = {
  bedrock_mantle: 'Bedrock Mantle (GPT)',
  bedrock_runtime: 'Bedrock Runtime (GPT)',
  azure_openai: 'Azure OpenAI (GPT)',
  openai: 'OpenAI (GPT)',
  claude_bedrock: 'Bedrock (Claude)',
  vertex_ai: 'Vertex AI (Gemini)',
  claude_azure_ai: 'Azure AI Foundry (Claude)',
};

export const STATUS_GLYPH: Record<CellStatus, string> = {
  pass: '✅',
  fail: '❌',
  known_gap: '⚠️',
  not_tested: '—',
};

export const STATUS_LABEL: Record<CellStatus, string> = {
  pass: 'Passes',
  fail: 'Fails',
  known_gap: 'Known gap',
  not_tested: 'Not tested',
};

const SCHEMA_VERSION = '1';
const COMMIT_RE = /^[0-9a-f]{7,40}$/;
const NOT_TESTED: Cell = {status: 'not_tested'};

export function supportedMatrix(matrix: Matrix): Matrix {
  if (matrix.schema_version !== SCHEMA_VERSION) {
    throw new Error(`The Codex table reads schema_version ${SCHEMA_VERSION}, and the matrix has ${matrix.schema_version}`);
  }
  const unknown = matrix.features
    .flatMap(feature => Object.values(feature.providers))
    .find(cell => !(cell.status in STATUS_GLYPH));
  if (unknown) {
    throw new Error(`The Codex table has no glyph for the cell status ${unknown.status}`);
  }
  return matrix;
}

export function commitUrl(version: string): string | undefined {
  return COMMIT_RE.test(version) ? `https://github.com/BerriAI/litellm/commit/${version}` : undefined;
}

export function columnLabel(provider: string): string {
  return COLUMN_LABELS[provider] ?? provider;
}

export function cellAt(feature: Feature, provider: string): Cell {
  return feature.providers[provider] ?? NOT_TESTED;
}

export function cellKey(featureId: string, provider: string): string {
  return `${featureId}/${provider}`;
}

function cellDetail(cell: Cell): string | undefined {
  const firstTry = cell.first_attempt_error && `its first try failed (${cell.first_attempt_error}).`;
  switch (cell.status) {
    case 'fail':
      return cell.error;
    case 'known_gap':
      return [cell.reason, firstTry && `A test here ran again because ${firstTry}`].filter(Boolean).join(' ') || undefined;
    case 'not_tested':
      return cell.reason;
    case 'pass':
      return firstTry && `A test here passed on a later try, after ${firstTry}`;
  }
}

export function numberNotes(matrix: Matrix): NumberedNotes {
  const details = matrix.features.flatMap(feature =>
    matrix.providers.flatMap(provider => {
      const cell = cellAt(feature, provider);
      const text = cellDetail(cell);
      return text ? [{key: cellKey(feature.id, provider), status: cell.status, text}] : [];
    }),
  );
  const distinct = [...new Map(details.map(detail => [`${detail.status}:${detail.text}`, detail])).values()];
  const notes = distinct.map(({status, text}, index) => ({number: index + 1, status, text}));
  const byText = new Map(notes.map(note => [`${note.status}:${note.text}`, note]));
  return {
    notes,
    cellNotes: new Map(details.map(detail => [detail.key, byText.get(`${detail.status}:${detail.text}`)!])),
  };
}

function oneLine(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function tableRow(cells: string[]): string {
  return `| ${cells.map(cell => cell.replace(/[\\|]/g, '\\$&')).join(' | ')} |`;
}

export function matrixMarkdown(unchecked: Matrix): string {
  const matrix = supportedMatrix(unchecked);
  const {notes, cellNotes} = numberNotes(matrix);
  const url = commitUrl(matrix.litellm_version);
  const commit = url
    ? `[\`${matrix.litellm_version.slice(0, 12)}\`](${url})`
    : `\`${matrix.litellm_version}\``;
  const rows = matrix.features.map(feature =>
    tableRow([
      feature.name,
      ...matrix.providers.map(provider => {
        const glyph = STATUS_GLYPH[cellAt(feature, provider).status];
        const note = cellNotes.get(cellKey(feature.id, provider));
        return note ? `${glyph} (note ${note.number})` : glyph;
      }),
    ]),
  );
  return [
    `LiteLLM ${commit}, Codex \`${matrix.codex_version}\`, generated ${matrix.generated_at.slice(0, 10)}`,
    '',
    tableRow(['Feature', ...matrix.providers.map(columnLabel)]),
    tableRow(['---', ...matrix.providers.map(() => '---')]),
    ...rows,
    ...(notes.length ? ['', ...notes.map(note => `${note.number}. **${STATUS_LABEL[note.status]}.** ${oneLine(note.text)}`)] : []),
  ].join('\n');
}
