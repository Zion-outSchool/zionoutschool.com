export const profiles = {
    Instagram: 'https://www.instagram.com/zionoutschool/',
    Facebook: 'https://www.facebook.com/1164359813417640'
};
export function storyLink(origin, id, conversation = false) {
    const url = new URL(conversation ? '/tonight-at-the-table' : '/', origin);
    url.searchParams.set(conversation ? 'conversation' : 'story', id);
    if (!conversation) url.hash = 'stories-heading';
    return url.href;
}
// Invoke native sharing in the click gesture. Cancelling must not copy or report success.
export async function shareLink(data, api = navigator) {
    if (typeof api.share === 'function') {
        try { await api.share(data); return 'shared'; }
        catch (error) {
            if (error.name === 'AbortError') return 'cancelled';
        }
    }
    return copyLink(data.url, api);
}
export async function copyLink(url, api = navigator) {
    try { await api.clipboard.writeText(url); return 'copied'; }
    catch { return 'manual'; }
}
function element(tag, css, text = '') {
    const node = document.createElement(tag); node.className = css; node.textContent = text; return node;
}
function styles() {
    if (document.getElementById('story-social-styles')) return;
    const link = document.createElement('link'); link.id = 'story-social-styles';
    link.rel = 'stylesheet'; link.href = '/story-social.css'; document.head.append(link);
}
export function followLinks() {
    styles();
    const group = element('div', 'zion-follow');
    group.append(element('p', '', 'Stay connected with ZION'));
    const links = element('div', 'zion-follow-links');
    for (const [name, url] of Object.entries(profiles)) {
        const link = element('a', '', 'Follow on ' + name + ' ↗');
        link.href = url; link.target = '_blank'; link.rel = 'noopener noreferrer'; links.append(link);
    }
    group.append(links); return group;
}
export function sharingControls({title, url, conversation = false}) {
    styles();
    const group = element('div', 'zion-sharing');
    const actions = element('div', 'zion-sharing-actions');
    const status = element('p', 'zion-share-status'); status.setAttribute('role', 'status');
    async function run(action) {
        const result = await action();
        if (result === 'cancelled') return;
        if (result === 'manual') {
            const label = element('label', 'zion-share-manual', 'Copy this link:');
            const input = element('input', ''); input.type = 'text'; input.readOnly = true; input.value = url;
            label.append(input); status.replaceChildren(label); input.focus(); input.select();
        } else status.textContent = result === 'copied' ? 'Link copied.' : 'Sharing complete.';
    }
    for (const [text, action] of [
        [conversation ? 'Share this conversation' : 'Share this story', () => shareLink({title, url})],
        ['Copy link', () => copyLink(url)]
    ]) {
        const button = element('button', '', text); button.type = 'button';
        button.onclick = () => run(action); actions.append(button);
    }
    group.append(actions, status); return group;
}
