// Existing class profiles can include tools from the former vocabulary feature.
const VOCABULARY_TOOLS = new Set([
  'UTC.PREFIXES', 'UTC.SUFFIXES', 'UTC.MORPHOLOGY', 'UTC.WORD_FAMILIES',
  'UTC.MULTIPLE_MEANINGS', 'UTC.ETYMOLOGY', 'UTC.SOUND_PATTERNS', 'UTC.SPELLING_PATTERNS',
  'UTC.CONTEXT_CLUES'
]);
export const isWritingTool = (code) => !VOCABULARY_TOOLS.has(code);
