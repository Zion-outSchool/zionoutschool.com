import {conversations, question, createDeck, searchConversations} from './table-collection.mjs';
const endpoint = '/.netlify/functions/zion-stories';
const $ = id => document.getElementById(id);
const make = (tag, css = '', text = '') => {
    const node = document.createElement(tag); node.className = css; node.textContent = text; return node;
};
const button = (text, action, css = '') => {
    const node = make('button', css, text); node.type = 'button'; node.onclick = action; return node;
};
const imageURL = id => endpoint + '?image=' + encodeURIComponent(id);
const date = new Intl.DateTimeFormat('en-US', {timeZone:'America/Chicago', month:'long', day:'numeric', year:'numeric'});
let posts = [], current, deck, limit = 9;
const shareURL = post => location.origin + '/tonight-at-the-table?conversation=' + encodeURIComponent(post.id);
function remember() { try { sessionStorage.setItem('zion-table-seen', JSON.stringify(deck.history())); } catch {} }
function caption(text) {
    const copy = make('p','table-caption');
    for (const part of text.split(/(https?:\/\/[^\s<>]+)/i)) {
        if (!/^https?:\/\//i.test(part)) { copy.append(part); continue; }
        const url = part.replace(/[.,!?)]+$/, '');
        const link = make('a','',url); link.href = url; link.target = '_blank'; link.rel = 'noopener noreferrer';
        copy.append(link,part.slice(url.length));
    }
    return copy;
}
function artwork(post) {
    const media = make('div','table-artwork');
    const slides = make('div','table-slides');
    const isVideo = post.kind === 'video';
    post.slides.forEach((slide, index) => {
        const figure = make('figure','table-slide');
        figure.hidden = index > 0;
        if (isVideo && post.playable) {
            const video = make('video'); video.controls = true; video.playsInline = true; video.preload = 'none';
            video.src = endpoint + '?video=' + encodeURIComponent(post.id);
            video.setAttribute('aria-label',question(post) || 'Tonight at the Table video');
            if (post.hasCover) video.poster = imageURL(slide.id);
            figure.append(video);
        } else if (!isVideo || post.hasCover) {
            const img = make('img'); img.src = imageURL(slide.id);
            img.alt = slide.alt || question(post) || 'Conversation artwork, image ' + (index + 1) + ' of ' + post.slides.length + '. Accompanying caption follows.';
            figure.append(img);
        }
        slides.append(figure);
    });
    media.append(slides);
    if (post.slides.length > 1) {
        let index = 0;
        const count = make('span','','1 / ' + post.slides.length); count.setAttribute('aria-live','polite');
        const show = delta => {
            index = (index + delta + post.slides.length) % post.slides.length;
            [...slides.children].forEach((figure,i) => figure.hidden = i !== index);
            count.textContent = (index + 1) + ' / ' + post.slides.length;
        };
        const controls = make('div','table-slide-controls');
        const prev = button('←',()=>show(-1)), next = button('→',()=>show(1));
        prev.setAttribute('aria-label','Previous artwork'); next.setAttribute('aria-label','Next artwork');
        controls.append(prev,count,next); media.append(controls);
        slides.tabIndex = 0; slides.setAttribute('aria-label','Conversation artwork. Use left and right arrow keys to change images.');
        slides.onkeydown = e => { if (['ArrowLeft','ArrowRight'].includes(e.key)) { e.preventDefault(); show(e.key === 'ArrowLeft' ? -1 : 1); } };
        let start;
        slides.ontouchstart = e => start = e.touches[0].clientX;
        slides.ontouchend = e => { const delta = e.changedTouches[0].clientX - start; if (Math.abs(delta)>50) show(delta<0 ? 1 : -1); };
    }
    return media;
}
async function printCard() {
    const images = [...$('conversation').querySelectorAll('img')];
    await Promise.all(images.map(img => img.decode().catch(()=>{})));
    window.print();
}
function read(post, {focus = false, history = true} = {}) {
    $('conversation').querySelectorAll('video').forEach(v => v.pause());
    current = post; deck.visit(post.id); remember();
    const featured = post.id === posts[0].id;
    $('conversation-heading').textContent = featured ? 'This Week’s Conversation' : 'A Conversation for Tonight';
    $('conversation-date').textContent = date.format(new Date(post.date));
    const article = make('article','table-feature');
    const copy = make('div','table-conversation-copy');
    const intended = question(post);
    if (intended) { const h = make('h3','table-question',intended); copy.append(h); }
    // Always preserve the entire caption; its opening may be context rather than the question.
    copy.append(caption(post.caption));
    if (post.kind === 'video' && post.permalink) {
        if (!post.playable) copy.append(make('p','','This video is available on Instagram. Its caption is included here.'));
        const link = make('a','','Watch on Instagram ↗'); link.href = post.permalink; link.target = '_blank'; link.rel = 'noopener noreferrer'; copy.append(link);
    }
    const actions = make('div','table-actions');
    const print = button('Print conversation',printCard);
    const share = button('Copy conversation link',async()=>{
        try {
            await navigator.clipboard.writeText(shareURL(post));
            $('table-status').textContent = 'Conversation link copied.';
        } catch {
            const link = make('a','','Open this conversation’s link'); link.href = shareURL(post);
            $('table-status').replaceChildren(link);
        }
    });
    const permalink = make('a','table-permalink','Link to this conversation ↗'); permalink.href = shareURL(post);
    actions.append(print,share,permalink); copy.append(actions);
    copy.append(make('p','table-print-credit','ZION outSchool · Tonight at the Table\n' + shareURL(post)));
    article.append(artwork(post),copy); $('conversation').replaceChildren(article);
    $('this-week').hidden = featured;
    if (history) {
        const url = new URL(location.href); url.searchParams.set('conversation',post.id);
        window.history.pushState(null,'',url);
    }
    if (focus) { $('conversation').focus({preventScroll:true}); $('conversations').scrollIntoView({block:'start'}); }
}
function archive() {
    const past = posts.filter(p => p.id !== posts[0].id);
    $('table-archive').hidden = !past.length;
    const filtered = searchConversations(past,$('table-search').value,$('table-order').value === 'oldest');
    $('archive-status').textContent = filtered.length ? filtered.length + (filtered.length===1?' conversation':' conversations') : 'No conversations match. Try another word.';
    $('archive-cards').replaceChildren(...filtered.slice(0,limit).map(post => {
        const card = make('a','table-card'); card.href = shareURL(post);
        card.onclick = e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); read(post,{focus:true}); };
        if (post.kind !== 'video' || post.hasCover) {
            const img = make('img'); img.src = imageURL(post.slides[0].id); img.alt = ''; img.loading = 'lazy'; card.append(img);
        }
        card.append(make('span','table-card-date',date.format(new Date(post.date))),make('h3','',question(post) || 'A conversation for your table'),make('span','table-card-link','Pull up a chair →'));
        return card;
    }));
    $('table-more').hidden = filtered.length <= limit;
}
$('another-question').onclick = () => {
    if (posts.length<2) { $('table-status').textContent = 'You’re enjoying our first conversation. Come back for the next one.'; return; }
    const next = deck.next(current.id); read(posts.find(p=>p.id===next),{focus:true});
    $('table-status').textContent = 'Another question for your table.';
};
$('this-week').onclick = () => read(posts[0],{focus:true});
$('table-search').oninput = $('table-order').onchange = () => {limit = 9; archive();};
$('table-more').onclick = () => { limit += 9; archive(); };
window.addEventListener('popstate',()=>{
    const id = new URL(location.href).searchParams.get('conversation');
    if (posts.length) read(posts.find(p=>p.id===id) || posts[0],{history:false});
});
try {
    const response = await fetch(endpoint);
    if (!response.ok) throw Error();
    posts = conversations(await response.json());
    $('table-loading').hidden = true;
    if (!posts.length) {
        // No invented cards or placeholder collection can appear on production.
        $('table-loading').hidden = false;
        $('table-loading').textContent = 'Conversations are not available right now. Please try again a little later.';
    } else {
        let remembered = []; try { remembered = JSON.parse(sessionStorage.getItem('zion-table-seen')) || []; } catch {}
        deck = createDeck(posts.map(p=>p.id),Array.isArray(remembered) ? remembered : []);
        const id = new URL(location.href).searchParams.get('conversation');
        read(posts.find(p=>p.id===id) || posts[0],{history:false});
        $('conversations').hidden = false; archive();
        const anchor = location.hash === '#table-archive' ? $('table-archive') : $('conversations');
        if (id || ['#conversations','#table-archive'].includes(location.hash))
            requestAnimationFrame(() => anchor.scrollIntoView({block:'start'}));
        if (posts.length===1) $('table-status').textContent = 'Our first conversation. More questions will join the table soon.';
        else if (id && !posts.some(p=>p.id===id)) $('table-status').textContent = 'That conversation is no longer available. Here is this week’s question.';
    }
} catch {
    $('table-loading').textContent = 'We couldn’t load the conversation cards. Please refresh or try again in a little while.';
}
