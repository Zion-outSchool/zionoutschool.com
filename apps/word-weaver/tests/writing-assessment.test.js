import test from 'node:test';
import assert from 'node:assert/strict';
import { countWords, assessmentStatus, summarizeWriting } from '../src/lib/writing-assessment.js';
import { normalizeWritingBank } from '../src/lib/writing-resources.js';
import { isWritingTool } from '../src/lib/writing-standards.js';

test('word count is based on the submitted writing, including empty drafts', () => {
  assert.equal(countWords(' \n '), 0);
  assert.equal(countWords('  One\n two\tthree.  '), 3);
});

test('writing metrics exclude other classes and out-of-period submissions', () => {
  const data = {
    students: [{ id: 'student', display_name: 'A' }, { id: 'inactive', display_name: 'B' }],
    threads: [{ id: 'class-story' }],
    segments: [
      { thread_id: 'class-story', author_id: 'student', sequence: 1, content: 'Once upon a time', created_date: '2026-12-25' },
      { thread_id: 'class-story', author_id: 'student', sequence: 2, content: 'They went home', reviewed_content: 'They went home', assessment_status: 'reviewed', created_date: '2026-12-26' },
      { thread_id: 'other-class-story', author_id: 'student', content: 'Other class content', created_date: '2026-12-26' },
      { thread_id: 'class-story', author_id: 'student', content: 'Earlier writing', created_date: '2026-10-01' }
    ]
  };
  const summary = summarizeWriting(data, new Date('2026-12-20'));
  assert.equal(summary.contributions, 2);
  assert.equal(summary.words, 7);
  assert.equal(summary.activeWriters, 1);
  assert.equal(summary.storiesStarted, 1);
  assert.equal(summary.reviewed, 1);
  assert.equal(summary.students.find(student => student.id === 'inactive').contributions, 0);
});

test('reviews attach to the reviewed text and edited contributions need another review', () => {
  const segment = { content: 'Revised story', reviewed_content: 'Original story', assessment_status: 'reviewed' };
  assert.equal(assessmentStatus(segment), 'unreviewed');
  assert.equal(assessmentStatus({ ...segment, reviewed_content: segment.content, assessment_status: 'revision_requested' }), 'revision_requested');
});

test('optional prompt banks accept historical strings and structured items without dictionary lookups', () => {
  assert.deepEqual(normalizeWritingBank(['mist', { word: 'castle', pos: 'Noun' }, { lemma: 'whisper' }, null, '  ']), ['mist', 'castle', 'whisper']);
  assert.deepEqual(normalizeWritingBank(undefined), []);
});

test('writing standards keep narrative techniques and exclude vocabulary tools', () => {
  assert.equal(isWritingTool('UTC.DIALOGUE'), true);
  assert.equal(isWritingTool('UTC.SENTENCE_VARIETY'), true);
  assert.equal(isWritingTool('UTC.ETYMOLOGY'), false);
  assert.equal(isWritingTool('UTC.SPELLING_PATTERNS'), false);
});
