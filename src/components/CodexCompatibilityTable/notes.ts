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

const NOT_TESTED: Cell = {status: 'not_tested'};

export function cellAt(feature: Feature, provider: string): Cell {
  return feature.providers[provider] ?? NOT_TESTED;
}

export function cellKey(featureId: string, provider: string): string {
  return `${featureId}/${provider}`;
}

function cellDetail(cell: Cell): string | undefined {
  switch (cell.status) {
    case 'fail':
      return cell.error;
    case 'known_gap':
    case 'not_tested':
      return cell.reason;
    case 'pass':
      return undefined;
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
