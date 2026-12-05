import assert from 'node:assert/strict';
import test from 'node:test';
import {cellKey, numberNotes} from './notes.ts';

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

test('every non-pass cell with a reason gets a note, numbered in table order and shared by identical reasons', () => {
  const {notes, cellNotes} = numberNotes(matrix);

  assert.deepEqual(notes, [
    {number: 1, status: 'not_tested', text: 'no IAM grant'},
    {number: 2, status: 'fail', text: 'no image'},
    {number: 3, status: 'known_gap', text: 'no image'},
  ]);
  assert.deepEqual(
    Object.fromEntries([...cellNotes].map(([key, note]) => [key, note.number])),
    {
      [cellKey('vision', 'bedrock_runtime')]: 1,
      [cellKey('vision', 'vertex_ai')]: 2,
      [cellKey('web_search', 'bedrock_runtime')]: 1,
      [cellKey('web_search', 'vertex_ai')]: 3,
    },
  );
});

test('a column a row does not mention reads as not tested and gets no note', () => {
  const {notes, cellNotes} = numberNotes({...matrix, providers: [...matrix.providers, 'claude_azure_ai']});

  assert.equal(notes.length, 3);
  assert.equal(cellNotes.has(cellKey('vision', 'claude_azure_ai')), false);
});
