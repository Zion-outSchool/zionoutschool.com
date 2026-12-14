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
    const image = new URL(req.url).searchParams.get('image');
    const catalog = config && await store.get('catalog', {type:'json'});
    const current = catalog && catalog.username === config.username && catalog.since === config.since
        && Date.now() - catalog.checked < 24 * 3600000;
    const posts = current ? catalog.posts : [];
    if (image === null) return Response.json(posts, {headers});
    // There is deliberately no general-purpose blob lookup or URL proxy.
    if (posts.some(post => post.slides.some(slide => slide.id === image))) {
        const file = await store.getWithMetadata('images/' + image, {type:'arrayBuffer'});
        if (file) return new Response(file.data, {headers:{...headers,
            'Content-Type':file.metadata.type, 'Cache-Control':'private, max-age=300'}});
    }
    return new Response(null, {status:404, headers});
}
