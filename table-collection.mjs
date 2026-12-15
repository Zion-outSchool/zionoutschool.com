// Pure collection rules shared by the page and regression checks.
export function conversations(posts) {
    return [...new Map(posts.filter(p => p.topics?.includes('table') && p.slides?.length)
        .map(p => [p.id, p])).values()].sort((a,b) => b.date.localeCompare(a.date));
}
export function question(post) {
    // Explicit author intent only: no first-line or automatic OCR guesses.
    const marked = post.caption.match(/(?:^|\n)\s*(?:Question|Tonight’s question|Tonight's question):\s*([^\n]+)/i);
    if (marked) return marked[1].trim();
    // A series heading followed by a question paragraph is explicit caption structure.
    const series = post.caption.match(/(?:^|\n)\s*Tonight at the Table\s*\n+\s*([^\n]+\?)(?=\s*(?:\n|$))/i);
    if (series && series[1].length <= 500) return series[1].trim();
    const alt = post.slides.map(s => s.alt?.trim()).filter(Boolean);
    return alt.join('\n\n');
}
export function createDeck(ids, remembered = [], random = Math.random) {
    const visited = new Set(remembered.filter(id => ids.includes(id)));
    return {
        next(current) {
            if (ids.length < 2) return current;
            visited.add(current);
            let available = ids.filter(id => id !== current && !visited.has(id));
            if (!available.length) { visited.clear(); visited.add(current); available = ids.filter(id => id !== current); }
            const selected = available[Math.floor(random() * available.length)];
            visited.add(selected);
            return selected;
        },
        visit(id) { visited.add(id); },
        history: () => [...visited]
    };
}
export function searchConversations(posts, text, oldest = false) {
    const q = text.trim().toLocaleLowerCase();
    const found = posts.filter(p => (p.caption + '\n' + question(p)).toLocaleLowerCase().includes(q));
    return oldest ? [...found].reverse() : found;
}
