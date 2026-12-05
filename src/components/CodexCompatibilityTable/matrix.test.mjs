import assert from 'node:assert/strict';
import test from 'node:test';
import {cellKey, matrixMarkdown, numberNotes} from './matrix.ts';

const matrix = {
  schema_version: '1',
  generated_at: '2026-12-04T22:58:59+00:00',
  litellm_version: '40b7396a3052',
  codex_version: '0.166.0',
  providers: ['openai', 'bedrock_runtime', 'vertex_ai'],
  features: [
    {
      id: 'vision',
      name: 'Vision',
      providers: {
        openai: {status: 'pass', first_attempt_error: 'flaky'},
        bedrock_runtime: {status: 'not_tested', reason: 'no IAM grant'},
        vertex_ai: {status: 'fail', error: 'no image'},
      },
    },
    {
      id: 'web_search',
      name: 'Web search',
      providers: {
        openai: {status: 'not_tested'},
        bedrock_runtime: {status: 'not_tested', reason: 'no IAM grant'},
        vertex_ai: {status: 'known_gap', reason: 'no image'},
      },
    },
  ],
};

test('every cell with a reason or a rerun error gets a note, numbered in table order and shared by identical text', () => {
  const {notes, cellNotes} = numberNotes(matrix);

  assert.deepEqual(notes, [
    {number: 1, status: 'pass', text: 'A test here passed on a later try, after its first try failed (flaky).'},
    {number: 2, status: 'not_tested', text: 'no IAM grant'},
    {number: 3, status: 'fail', text: 'no image'},
    {number: 4, status: 'known_gap', text: 'no image'},
  ]);
  assert.deepEqual(
    Object.fromEntries([...cellNotes].map(([key, note]) => [key, note.number])),
    {
      [cellKey('vision', 'openai')]: 1,
      [cellKey('vision', 'bedrock_runtime')]: 2,
      [cellKey('vision', 'vertex_ai')]: 3,
      [cellKey('web_search', 'bedrock_runtime')]: 2,
      [cellKey('web_search', 'vertex_ai')]: 4,
    },
  );
});

test('a known gap that needed a rerun keeps its reason and adds the first error', () => {
  const {notes} = numberNotes({
    ...matrix,
    providers: ['openai'],
    features: [{id: 'vision', name: 'Vision', providers: {openai: {status: 'known_gap', reason: 'no image.', first_attempt_error: '429'}}}],
  });

  assert.deepEqual(notes, [
    {number: 1, status: 'known_gap', text: 'no image. A test here ran again because its first try failed (429).'},
  ]);
});

test('a column a row does not mention reads as not tested and gets no note', () => {
  const {notes, cellNotes} = numberNotes({...matrix, providers: [...matrix.providers, 'claude_azure_ai']});

  assert.equal(notes.length, 4);
  assert.equal(cellNotes.has(cellKey('vision', 'claude_azure_ai')), false);
});

test('the markdown copy carries the versions, every cell with its note number, and the notes', () => {
  const markdown = matrixMarkdown({
    ...matrix,
    providers: ['openai', 'some_new_provider'],
    features: [
      {
        id: 'vision',
        name: 'Vision \\| images',
        providers: {openai: {status: 'fail', error: 'no image\nin the answer'}, some_new_provider: {status: 'pass'}},
      },
    ],
  });

  assert.equal(
    markdown,
    [
      'LiteLLM [`40b7396a3052`](https://github.com/BerriAI/litellm/commit/40b7396a3052), Codex `0.166.0`, generated 2026-12-04',
      '',
      '| Feature | OpenAI (GPT) | some_new_provider |',
      '| --- | --- | --- |',
      '| Vision \\\\\\| images | ❌ (note 1) | ✅ |',
      '',
      '1. **Fails.** no image in the answer',
    ].join('\n'),
  );
});

test('a matrix in another schema version or with a status the table does not know fails instead of rendering', () => {
  assert.throws(() => matrixMarkdown({...matrix, schema_version: '2'}), /schema_version 1, and the matrix has 2/);
  const flaky = {...matrix, features: [{id: 'vision', name: 'Vision', providers: {openai: {status: 'flaky'}}}]};
  assert.throws(() => matrixMarkdown(flaky), /no glyph for the cell status flaky/);
});
