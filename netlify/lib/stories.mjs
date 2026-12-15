import {getStore} from '@netlify/blobs';

export function settings(env = process.env) {
    const username = env.ZION_IG_USERNAME?.trim().replace(/^@/, '').toLowerCase();
    const since = Date.parse(env.ZION_IG_SINCE);
    const seed = env.ZION_IG_TOKEN;
    // Match only known direct Instagram-token prefixes, otherwise use Unified Login.
    const login = env.ZION_IG_LOGIN || (seed?.startsWith('IG') ? 'instagram' : 'unified');
    if (!['unified', 'instagram'].includes(login)) return;
    if (seed && username && Number.isFinite(since)) return {seed, username, since, unified:login === 'unified'};
}

export const archive = () => getStore({name:'life-at-zion-v1', consistency:'strong'});

export async function serve(req, config, store) {
    const headers = {'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
    if (req.method !== 'GET') return new Response(null, {status:405, headers});
    const params = new URL(req.url).searchParams;
    const image = params.get('image');
    const video = params.get('video');
    const catalog = config && await store.get('catalog', {type:'json'});
    const current = catalog && catalog.username === config.username && catalog.since === config.since
        && Date.now() - catalog.checked < 24 * 3600000;
    const posts = current ? catalog.posts : [];
    if (video !== null) {
        if (!posts.some(post => post.id === video && post.kind === 'video' && post.playable))
            return new Response(null, {status:404, headers});
        const file = await store.getWithMetadata('videos/' + video, {type:'arrayBuffer'});
        if (!file) return new Response(null, {status:404, headers});
        const bytes = new Uint8Array(file.data);
        const length = bytes.byteLength;
        const videoHeaders = {...headers, 'Content-Type':'video/mp4', 'Accept-Ranges':'bytes',
            'Cache-Control':'private, max-age=300'};
        const range = req.headers.get('range');
        if (range) {
            const match = /^bytes=(\d*)-(\d*)$/.exec(range);
            let start = match?.[1] ? Number(match[1]) : 0;
            let end = match?.[2] ? Number(match[2]) : length - 1;
            if (match && !match[1] && match[2]) {
                start = Math.max(0, length - Number(match[2])); end = length - 1;
            }
            if (!match || (!match[1] && !match[2]) || start >= length || end < start) {
                return new Response(null, {status:416, headers:{...videoHeaders,'Content-Range':`bytes */${length}`}});
            }
            // Bound each buffered binary response below Netlify's payload limit.
            end = Math.min(end, length - 1, start + 1_000_000 - 1);
            return new Response(bytes.slice(start,end+1), {status:206, headers:{...videoHeaders,
                'Content-Length':String(end-start+1), 'Content-Range':`bytes ${start}-${end}/${length}`}});
        }
        // Netlify's streaming response limit is 20 MB; imports are bounded at 18 MB.
        return new Response(new ReadableStream({start(controller) {
            controller.enqueue(bytes); controller.close();
        }}), {headers:{...videoHeaders,'Content-Length':String(length)}});
    }
    if (image === null) return Response.json(posts, {headers});
    // There is deliberately no general-purpose blob lookup or URL proxy.
    if (posts.some(post => post.slides.some(slide => slide.id === image))) {
        const file = await store.getWithMetadata('images/' + image, {type:'arrayBuffer'});
        if (file) return new Response(file.data, {headers:{...headers,
            'Content-Type':file.metadata.type, 'Cache-Control':'private, max-age=300'}});
    }
    return new Response(null, {status:404, headers});
}
