// Support both legacy string banks and newer structured prompt items.
export function normalizeWritingBank(items) {
  if (!Array.isArray(items)) return [];
  return items.map(item => {
    const text = typeof item === 'string' ? item : item?.word || item?.lemma || item?.text;
    return typeof text === 'string' ? text.trim() : '';
  }).filter(Boolean);
}
