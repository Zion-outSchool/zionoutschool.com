import { createHash, randomBytes, createCipheriv, createDecipheriv } from 'node:crypto';

const DAY = 86400000;
const base = 'https://graph.instagram.com/';
const asJSON = { type: 'json' };

// Only this server process handles the seed and renewed token. Keep renewed
// credentials encrypted, even in site-wide storage accessible to other deploys.
export async function getToken(store, seed, now, request) {
    const key = createHash('sha256').update('life-at-zion:').update(seed).digest();
    const id = createHash('sha256').update(key).digest('hex');
    const saved = await store.get('auth', asJSON);
    if (saved?.id !== id) {
        await store.setJSON('auth', { id, renewed: now });
        return seed;
    }
    let token = seed;
    if (saved.data) {
        const decoder = createDecipheriv('aes-256-gcm', key, Buffer.from(saved.iv,'base64'));
        decoder.setAuthTag(Buffer.from(saved.tag,'base64'));
        token = decoder.update(saved.data, 'base64', 'utf8') + decoder.final('utf8');
    }
    if (now - saved.renewed < 14 * DAY) return token;
    try {
        const url = new URL('refresh_access_token', base);
        url.search = new URLSearchParams({grant_type:'ig_refresh_token', access_token:token});
        const res = await request(url, {redirect:'error', signal:AbortSignal.timeout(4000)});
        if (!res.ok) throw Error();
        const {access_token} = await res.json();
        if (!access_token) throw Error();
        const iv = randomBytes(12);
        const cipher = createCipheriv('aes-256-gcm', key, iv);
        const data = cipher.update(access_token, 'utf8', 'base64') + cipher.final('base64');
        await store.setJSON('auth', {id, renewed:now, iv:iv.toString('base64'),
            tag:cipher.getAuthTag().toString('base64'), data});
        return access_token;
    } catch {
        console.warn('Instagram renewal failed. Check authorization.');
        return token;
    }
}

const routes = {lifeatzion:'home', zionlearning:'learning', zionfamilies:'families', zionfaith:'faith', littleatzion:'kindergarten', tonightatthetable:'table'};
const hashtags = /(?<!\S)#([\p{L}\p{N}_]+)/gu;
const validID = id => typeof id === 'string' && /^\d{1,30}$/.test(id);

function instagramLink(value) {
    try {
        const url = new URL(value);
        if (url.protocol === 'https:' && ['instagram.com', 'www.instagram.com'].includes(url.hostname)
            && /^\/(?:p|reel|reels)\/[A-Za-z0-9_-]+\/?$/.test(url.pathname)) {
            return url.origin + url.pathname;
        }
    } catch { /* Missing links are optional on photos. */ }
}

export function selectPost(post, since, now) {
    const date = Date.parse(post.timestamp);
    if (!validID(post.id) || !(date >= since && date <= now) || !post.caption) return;
    const topics = new Set();
    const caption = post.caption.replace(hashtags, (tag, name) => {
        const route = name.toLowerCase();
        if (!Object.hasOwn(routes, route)) return tag;
        topics.add(routes[route]);
        if (route === 'littleatzion') topics.add('learning');
        return '';
    }).trim();
    if (!topics.size || !caption) return;
    const permalink = instagramLink(post.permalink);
    if (post.media_type === 'VIDEO') {
        if (post.media_product_type && !['REELS', 'FEED'].includes(post.media_product_type)) return;
        if (!permalink) return;
        return {id:post.id, date:new Date(date).toISOString(), topics:[...topics], caption,
            kind:'video', permalink, playable:false, hasCover:false,
            slides:[{id:post.id, alt:post.alt_text || ''}]};
    }
    const slides = post.media_type === 'IMAGE' ? [post] :
        post.media_type === 'CAROUSEL_ALBUM' && !post.children?.paging?.next ? post.children?.data : null;
    if (!slides?.length || slides.some(s => s.media_type !== 'IMAGE' || !validID(s.id))) return;
    return {id:post.id, date:new Date(date).toISOString(), topics:[...topics], caption,
        slides:slides.map(s => ({id:s.id, alt:s.alt_text || ''})), ...(permalink ? {permalink} : {})};
}

async function readFeed(request, token, username, since, now, unified) {
    // Unified Login identifies a system user. The older Instagram tokens
    // identify an Instagram profile directly and use a different Graph host.
    const root = unified ? 'https://graph.facebook.com/v27.0/' : base + 'v25.0/';
    async function get(path, params) {
        const url = new URL(path, root);
        url.search = new URLSearchParams(params);
        const response = await request(url, {headers:{Authorization:'Bearer ' + token},
            redirect:'error', signal:AbortSignal.timeout(6000)});
        if (!response.ok) throw Error('Instagram request failed');
        return response.json();
    }
    let account = 'me';
    if (unified) {
        const result = await get('me/assigned_instagram_accounts', {fields:'id,username', limit:'100'});
        const matches = result.data?.filter(p => p.username?.toLowerCase() === username);
        if (matches?.length !== 1 || !validID(matches[0].id)) throw Error('Wrong account');
        account = matches[0].id;
    } else {
        const profile = await get('me', {fields:'username'});
        if ((profile.data?.[0] ?? profile).username?.toLowerCase() !== username) throw Error('Wrong account');
    }
    const posts = new Map(), sources = new Map();
    let after;
    // Reconcile the whole approved period, including edits, untagging and deletions.
    // Never follow a paging URL containing an access token.
    for (let page = 0; page < 40; page++) {
        const result = await get(account + '/media', {
            fields:'id,timestamp,caption,media_type,media_url,thumbnail_url,permalink,alt_text,' +
                (unified ? 'media_product_type,' : '') + 'children.limit(25){id,media_type,media_url,alt_text}',
            limit:'50', since:String(Math.floor(since/1000)), ...(after ? {after} : {})
        });
        if (!Array.isArray(result.data)) throw Error('Invalid response');
        for (const raw of result.data) {
            const story = selectPost(raw, since, now);
            if (!story) continue;
            posts.set(story.id, story);
            for (const image of raw.children?.data ?? [raw]) sources.set(image.id,
                story.kind === 'video' ? {image:raw.thumbnail_url, video:raw.media_url} : {image:image.media_url});
        }
        if (!result.paging?.next) return {posts:[...posts.values()].sort((a,b) => b.date.localeCompare(a.date)), sources};
        after = result.paging.cursors?.after;
        if (!after) throw Error('Incomplete page');
    }
    throw Error('Archive scan limit reached');
}

function mediaURL(source) {
    const url = new URL(source);
    if (url.protocol !== 'https:' || url.username || url.password || !/\.(cdninstagram\.com|fbcdn\.net)$/.test(url.hostname)) throw Error();
    return url;
}

async function copyMedia(store, request, id, source, video = false) {
    const key = (video ? 'videos/' : 'images/') + id;
    const url = mediaURL(source);
    if (await store.getMetadata(key)) return;
    const res = await request(url, {redirect:'error', signal:AbortSignal.timeout(7000)});
    const type = res.headers.get('content-type')?.split(';')[0];
    if (!res.ok || !(video ? ['video/mp4'] : ['image/jpeg','image/webp','image/png']).includes(type)) throw Error();
    const maximum = video ? 18_000_000 : 4_000_000;
    if (Number(res.headers.get('content-length')) > maximum) { await res.body?.cancel(); throw Error(); }
    const reader = res.body?.getReader();
    if (!reader) throw Error();
    const chunks = [];
    let size = 0;
    try {
        while (true) {
            const {done, value} = await reader.read();
            if (done) break;
            size += value.byteLength;
            if (size > maximum) throw Error();
            chunks.push(value);
        }
    } finally { await reader.cancel(); }
    if (!size) throw Error();
    const bytes = Buffer.concat(chunks, size);
    await store.set(key, bytes, {metadata:{type, size}});
}

export async function synchronize(store, {seed, username, since, unified = true}, request = fetch, now = Date.now()) {
    if (!seed || !username || !Number.isFinite(since)) throw Error('Configuration missing');
    // Never forward a business integration token to Instagram's renewal endpoint.
    const token = unified ? seed : await getToken(store, seed, now, request);
    const {posts, sources} = await readFeed(request, token, username, since, now, unified);
    const previous = await store.get('catalog', asJSON);
    const prior = new Map(previous?.posts.map(p => [p.id,p]));
    const complete = [], pending = [];
    for (const post of posts) {
        const old = prior.get(post.id);
        if (post.kind === 'video') {
            const source = sources.get(post.id);
            // Publish the approved caption/fallback even when this run cannot
            // finish downloads. Keep cached playback while retrying other media.
            try { mediaURL(source.image); post.hasCover = !!await store.getMetadata('images/' + post.id); } catch {}
            try { mediaURL(source.video); post.playable = !!await store.getMetadata('videos/' + post.id); } catch {}
            complete.push(post);
            if (!post.hasCover || !post.playable) pending.push(post);
        } else if (old && old.slides.map(s => s.id).join() === post.slides.map(s => s.id).join()) complete.push(post);
        else pending.push(post);
    }
    const save = () => store.setJSON('catalog', {username, since, checked:now,
        posts:complete.sort((a,b) => b.date.localeCompare(a.date))});
    // Withdraw approvals immediately, even if a different album fails to download.
    await save();
    const keep = new Set(posts.flatMap(p => p.slides.map(s => s.id)));
    for (const post of previous?.posts ?? []) {
        for (const {id} of post.slides) if (!keep.has(id)) {
            await store.delete('images/' + id);
            await store.delete('videos/' + id);
        }
    }
    for (const post of pending) {
        if (Date.now() - now > 19000) break;
        try {
            if (post.kind === 'video') {
                const source = sources.get(post.id);
                // Retain the caption and Instagram fallback even when Meta withholds
                // video bytes (for example, licensed music) or the download is too large.
                try { await copyMedia(store, request, post.id, source.image); post.hasCover = true; } catch {}
                try { await copyMedia(store, request, post.id, source.video, true); post.playable = true; } catch {}
                await save();
                continue;
            }
            for (let i = 0; i < post.slides.length; i += 4) {
                if (Date.now() - now > 19000) return;
                await Promise.all(post.slides.slice(i,i+4).map(({id}) => copyMedia(store, request, id, sources.get(id).image)));
            }
            complete.push(post);
            await save();
        } catch {
            console.warn('Image import incomplete. Retrying on next sync.');
        }
    }
}
