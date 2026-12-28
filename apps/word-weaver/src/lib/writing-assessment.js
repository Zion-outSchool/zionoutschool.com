// Writing assessment uses story contributions, independently of vocabulary records.
export const countWords = (content = '') => content.trim().split(/\s+/).filter(Boolean).length;

export const assessmentStatus = (segment) => {
  if (!segment.reviewed_content || segment.reviewed_content !== segment.content) return 'unreviewed';
  return segment.assessment_status || 'unreviewed';
};

export function summarizeWriting({ threads = [], segments = [], students = [] }, since = null) {
  const threadIds = new Set(threads.map(thread => thread.id));
  const contributions = segments.filter(segment => threadIds.has(segment.thread_id) &&
    (!since || new Date(segment.created_date) >= since));
  const rows = new Map(students.map(student => [student.id, {
    ...student, contributions: 0, words: 0, storiesStarted: 0, reviewed: 0, revisions: 0, lastContribution: null
  }]));

  for (const segment of contributions) {
    if (!rows.has(segment.author_id)) rows.set(segment.author_id, {
      id: segment.author_id, display_name: 'Student', contributions: 0, words: 0,
      storiesStarted: 0, reviewed: 0, revisions: 0, lastContribution: null
    });
    const row = rows.get(segment.author_id);
    row.contributions++;
    row.words += countWords(segment.content);
    if (Number(segment.sequence) === 1) row.storiesStarted++;
    const status = assessmentStatus(segment);
    if (status === 'reviewed' || status === 'revision_requested') row.reviewed++;
    if (status === 'revision_requested') row.revisions++;
    if (segment.created_date && (!row.lastContribution || new Date(segment.created_date) > new Date(row.lastContribution))) {
      row.lastContribution = segment.created_date;
    }
  }
  const studentRows = [...rows.values()];
  return {
    students: studentRows,
    contributions: contributions.length,
    words: studentRows.reduce((sum, row) => sum + row.words, 0),
    activeWriters: studentRows.filter(row => row.contributions > 0).length,
    storiesStarted: studentRows.reduce((sum, row) => sum + row.storiesStarted, 0),
    reviewed: studentRows.reduce((sum, row) => sum + row.reviewed, 0)
  };
}
