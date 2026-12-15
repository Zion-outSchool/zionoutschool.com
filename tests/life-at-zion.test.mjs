import test from 'node:test';
import assert from 'node:assert/strict';
import {synchronize, selectPost, getToken} from '../netlify/lib/instagram.mjs';
import {serve, settings} from '../netlify/lib/stories.mjs';
import feed from '../netlify/functions/zion-stories.mjs';
import sync from '../netlify/functions/zion-sync.mjs';

const options = {seed:'test-token', unified:false, username:'testschool', since:Date.parse('2026-01-01Z')};
const now = Date.now();
const photo = {id:'42', media_type:'IMAGE', media_url:'https://scontent.cdninstagram.com/42.jpg',
    timestamp:'2026-01-03T12:00:00+0000', caption:'An example\n#LifeAtZion #ZionFaith'};
const album = {...photo, id:'50', media_type:'CAROUSEL_ALBUM', children:{data:[photo, {...photo, id:'43'}]}};
const request = (q='') => new Request('https://example.org/.netlify/functions/zion-stories' + q);
function fixtures() {
    const db = new Map();
    const service = {data:[album], downloads:0};
    const store = {
        get:key => db.get(key),
        setJSON:(key,obj) => db.set(key,structuredClone(obj)),
        set:(key,data,{metadata}) => db.set(key,{data,metadata}),
        getMetadata:key => db.get(key)?.metadata,
        getWithMetadata:key => db.get(key),
        delete:key => db.delete(key)
    };
    async function mock(url, init) {
        if (url.hostname === 'graph.instagram.com') {
            assert.equal(init.headers.Authorization, 'Bearer test-token');
            if (url.pathname.endsWith('/me')) return Response.json({username:'TestSchool'});
            assert.equal(url.pathname, '/v25.0/me/media');
            if (service.fail) return new Response(null,{status:503});
            if (service.second && !url.searchParams.has('after'))
                return Response.json({data:[],paging:{next:'ignored',cursors:{after:'page2'}}});
            return Response.json({data:service.data});
        }
        assert.equal(url.hostname,'scontent.cdninstagram.com');
        assert.equal(init.headers, undefined);
        service.downloads++;
        return new Response('picture', {headers:{'content-type':'image/jpeg'}});
    }
    const run = () => synchronize(store, options, mock);
    const list = async () => (await serve(request(),options,store)).json();
    return {store,service,run,list,mock};
}

test('only exact caption tags opt in, other hashtags remain', () => {
    const choose = p => selectPost({...photo,...p},options.since,now);
    assert.equal(choose({caption:'#ZIONoutSchool #LifeAtZion2 #ZionFaith_ a#ZionLearning'}),undefined);
    assert.equal(choose({caption:'#ZionLearning'}),undefined);
    const p = choose({caption:'Hello #QUEST\n#zionlearning #ZionFamilies #ZIONLEARNING'});
    assert.deepEqual(p.topics,['learning','families']);
    assert.equal(p.caption,'Hello #QUEST');
    assert.equal(choose({timestamp:'2025-12-31'}),undefined);
    assert.equal(choose({timestamp:'2099-12-31'}),undefined);
    assert.equal(choose({media_type:'VIDEO'}),undefined);
    assert.equal(choose({...album, children:{data:[photo,{...photo,media_type:'VIDEO'}]}}),undefined);
});

test('account mismatch, missing settings, empty site and write attempts fail closed', async () => {
    const {store,mock} = fixtures();
    assert.equal(settings({}),undefined);
    assert.equal(settings({ZION_IG_TOKEN:'t',ZION_IG_USERNAME:'@School',ZION_IG_SINCE:'2026-01-01'}).username,'school');
    assert.deepEqual(await (await serve(request(),null)).json(),[]);
    assert.equal((await serve(new Request(request(),{method:'POST'}),options,store)).status,405);
    await assert.rejects(synchronize(store,{...options,username:'wrong'},mock),/Wrong account/);
    assert.equal(typeof feed,'function');
    assert.equal(typeof sync,'function');
});

test('paged carousel imports once, updates captions, keeps slide order, removes access after untagging', async () => {
    const {service,store,run,list} = fixtures();
    service.second = true;
    await run();
    const posts = await list();
    assert.deepEqual(posts[0].slides.map(s=>s.id),['42','43']);
    assert.doesNotMatch(JSON.stringify(posts),/test-token|cdninstagram/);
    assert.equal((await serve(request('?image=auth'),options,store)).status,404);
    assert.equal(await (await serve(request('?image=43'),options,store)).text(),'picture');
    service.data = [{...album,caption:'Edited #ZionLearning'}];
    await run();
    assert.equal((await list())[0].caption,'Edited');
    assert.equal(service.downloads,2);
    service.data = [{...album,caption:'Removed'}];
    await run();
    assert.deepEqual(await list(),[]);
    assert.equal((await serve(request('?image=43'),options,store)).status,404);
    assert.equal(store.get('images/42'),undefined);
});

test('partial or untrusted album never appears, valid slides are recoverable on retry', async () => {
    const {service,run,list} = fixtures();
    service.data = [{...album,children:{data:[photo,{...photo,id:'43',media_url:'https://example.org/x'}]}}];
    await run();
    assert.deepEqual(await list(),[]);
    service.data = [album];
    await run();
    assert.equal((await list()).length,1);
    service.data = [];
    await run();
    assert.deepEqual(await list(),[]);
});

test('temporary failure preserves last good collection for at most one day', async () => {
    const {service,store,run,list} = fixtures();
    await run();
    service.fail = true;
    await assert.rejects(run());
    assert.equal((await list()).length,1);
    store.get('catalog').checked -= 86400001;
    assert.deepEqual(await list(),[]);
    assert.equal((await serve(request('?image=42'),options,store)).status,404);
});

test('successful renewal is encrypted at rest and replaced on credential rotation', async () => {
    const {store} = fixtures();
    const refresh = async url => {
        assert.equal(url.pathname,'/refresh_access_token');
        return Response.json({access_token:'refreshed-token'});
    };
    const token = (days, seed='first') => getToken(store,seed,now+days*86400000,refresh);
    assert.equal(await token(0),'first');
    assert.equal(await token(15),'refreshed-token');
    assert.doesNotMatch(JSON.stringify(store.get('auth')), /refreshed-token|first/);
    assert.equal(await token(16),'refreshed-token');
    assert.equal(await token(17,'second'),'second');
});

test('Unified Login selects only the configured school account and never calls Instagram renewal', async () => {
    const {store,list} = fixtures();
    const config = settings({ZION_IG_TOKEN:'business', ZION_IG_USERNAME:'TestSchool', ZION_IG_SINCE:'2026-01-01'});
    const calls = [];
    let assigned = [{username:'other',id:'100'}, {username:'TestSchool',id:'222'}];
    const mock = async (url, init) => {
        calls.push(url.pathname);
        if (url.hostname === 'scontent.cdninstagram.com') {
            assert.equal(init.headers,undefined);
            return new Response('photo',{headers:{'content-type':'image/jpeg'}});
        }
        assert.equal(url.hostname,'graph.facebook.com');
        assert.equal(init.headers.Authorization,'Bearer business');
        if (url.pathname.endsWith('/assigned_instagram_accounts')) return Response.json({data:assigned});
        assert.equal(url.pathname,'/v27.0/222/media');
        return Response.json({data:[photo]});
    };
    await synchronize(store,config,mock);
    assert.equal((await list()).length,1);
    assert.equal(store.get('auth'),undefined);
    assert.deepEqual(calls.slice(0,2),['/v27.0/me/assigned_instagram_accounts','/v27.0/222/media']);
    assigned = [assigned[0]];
    await assert.rejects(synchronize(store,config,mock),/Wrong account/);
    assert.equal(calls.at(-1),'/v27.0/me/assigned_instagram_accounts');
    assert.equal(settings({ZION_IG_TOKEN:'IGexample', ZION_IG_USERNAME:'school', ZION_IG_SINCE:'2026-01-01'}).unified,false);
});

const reel = {...photo, id:'70', media_type:'VIDEO', media_product_type:'REELS',
    permalink:'https://www.instagram.com/reel/example/',
    thumbnail_url:'https://scontent.cdninstagram.com/70.jpg',
    media_url:'https://scontent.cdninstagram.com/70.mp4'};

test('tagged reels qualify without manual links; stories and mixed albums stay excluded', () => {
    const picked = selectPost(reel,options.since,now);
    assert.equal(picked.kind,'video');
    assert.deepEqual(picked.topics,['home','faith']);
    assert.equal(picked.permalink,reel.permalink);
    assert.equal(picked.caption,'An example');
    assert.equal(selectPost({...reel,caption:'Social only #ZIONoutSchool'},options.since,now),undefined);
    assert.equal(selectPost({...reel,media_product_type:'STORY'},options.since,now),undefined);
    assert.equal(selectPost({...reel,permalink:'https://evil.example/reel/x/'},options.since,now),undefined);
    assert.equal(selectPost({...reel,media_product_type:undefined},options.since,now).kind,'video');
});

async function videoFixtures({missing=false, oversized=false, blocked=false} = {}) {
    const fixture = fixtures();
    fixture.service.data = [{...reel,...(missing ? {media_url:undefined,thumbnail_url:undefined} : {})}];
    const mock = async (url, init) => {
        if (url.pathname.endsWith('.mp4')) {
            assert.equal(init.headers,undefined);
            return new Response('test-video-bytes',{status:blocked ? 403 : 200,
                headers:{'content-type':'video/mp4',...(oversized ? {'content-length':'19000000'} : {})}});
        }
        return fixture.mock(url,init);
    };
    const run = () => synchronize(fixture.store,options,mock);
    await run();
    return {...fixture,run};
}

test('reel video and cover are cached, served without Meta URLs, and withdrawn on removal', async () => {
    const {store,service,list,run} = await videoFixtures();
    const posts = await list();
    assert.equal(posts[0].playable,true);
    assert.equal(posts[0].hasCover,true);
    assert.doesNotMatch(JSON.stringify(posts),/test-token|cdninstagram|media_url|thumbnail_url/);
    assert.equal(await (await serve(request('?video=70'),options,store)).text(),'test-video-bytes');
    const range = await serve(new Request(request('?video=70'),{headers:{range:'bytes=5-9'}}),options,store);
    assert.equal(range.status,206);
    assert.equal(range.headers.get('content-range'),'bytes 5-9/16');
    assert.equal(await range.text(),'video');
    const bad = await serve(new Request(request('?video=70'),{headers:{range:'bytes=999-'}}),options,store);
    assert.equal(bad.status,416);
    assert.equal((await serve(request('?video=auth'),options,store)).status,404);
    service.data = [{...reel,caption:'Faith only #ZionFaith'}];
    await run();
    assert.deepEqual((await list())[0].topics,['faith']);
    service.data = [{...reel,caption:'No website tags'}];
    await run();
    assert.deepEqual(await list(),[]);
    assert.equal((await serve(request('?video=70'),options,store)).status,404);
    assert.equal(store.get('videos/70'),undefined);
    assert.equal(store.get('images/70'),undefined);
});

test('unavailable and large videos retain a searchable caption and Instagram fallback', async () => {
    for (const config of [{missing:true},{oversized:true},{blocked:true}]) {
        const {list,store} = await videoFixtures(config);
        const posts = await list();
        assert.equal(posts.length,1);
        assert.equal(posts[0].playable,false);
        assert.equal(posts[0].permalink,reel.permalink);
        assert.equal((await serve(request('?video=70'),options,store)).status,404);
    }
});

test('video requests respect stale catalog withdrawal and suffix ranges', async () => {
    const {store} = await videoFixtures();
    const suffix = await serve(new Request(request('?video=70'),{headers:{range:'bytes=-5'}}),options,store);
    assert.equal(await suffix.text(),'bytes');
    const malformed = await serve(new Request(request('?video=70'),{headers:{range:'bytes=-'}}),options,store);
    assert.equal(malformed.status,416);
    store.get('catalog').checked -= 86400001;
    assert.equal((await serve(request('?video=70'),options,store)).status,404);
});

test('kindergarten tag routes to learning and searchable Kindergarten without homepage promotion', async () => {
    const pick = caption => selectPost({...photo,caption},options.since,now);
    const post = pick('Little Questions. Big Discoveries.\n#LittleAtZion');
    assert.deepEqual(post.topics,['kindergarten','learning']);
    assert.equal(post.caption,'Little Questions. Big Discoveries.');
    assert.equal(post.topics.includes('home'),false);
    assert.deepEqual(pick('Choosing kindergarten\n#littleatzion #LifeAtZion').topics,['kindergarten','learning','home']);
    assert.equal(pick('Not approved #LittleAtZion2'),undefined);
    const {service,run,list} = fixtures();
    service.data = [{...photo,caption:'Choosing kindergarten\n#LittleAtZion #ZionLearning'}];
    await run();
    assert.deepEqual((await list())[0].topics,['kindergarten','learning']);
    service.data = [{...photo,caption:'Choosing kindergarten\n#ZionLearning'}];
    await run();
    assert.deepEqual((await list())[0].topics,['learning']);
    service.data = [{...photo,caption:'Choosing kindergarten'}];
    await run();
    assert.deepEqual(await list(),[]);
});

test('approved video fallback survives an exhausted import budget and cached playback remains available', async () => {
    const {store,service,mock,list} = fixtures();
    service.data = [{...reel,media_url:undefined,thumbnail_url:undefined}];
    await synchronize(store,options,mock,Date.now()-20001);
    assert.equal((await list())[0].playable,false);
    assert.equal((await list())[0].permalink,reel.permalink);
    service.data = [reel];
    await store.set('images/70',new TextEncoder().encode('picture').buffer,{metadata:{type:'image/jpeg'}});
    await store.set('videos/70',new TextEncoder().encode('video').buffer,{metadata:{type:'video/mp4'}});
    await synchronize(store,options,mock,Date.now()-20001);
    assert.equal((await list())[0].playable,true);
    assert.equal((await list())[0].hasCover,true);
    service.data = [{...reel,media_url:undefined}];
    await synchronize(store,options,mock,Date.now()-20001);
    assert.equal((await list())[0].playable,false);
    assert.equal((await serve(request('?video=70'),options,store)).status,404);
});

test('table routing works alone, combines without duplicates, and reconciles hashtag removal', async () => {
    const {service,run,list} = fixtures();
    service.data = [{...album,caption:'Tonight at the Table\nQuestion: What would you teach us?\n#TONIGHTATTHETABLE #TonightAtTheTable'}];
    await run();
    assert.deepEqual((await list())[0].topics,['table']);
    assert.doesNotMatch((await list())[0].caption,/#TonightAtTheTable/i);
    assert.deepEqual((await list())[0].slides.map(s=>s.id),['42','43']);
    service.data[0].caption = 'Same artwork #TonightAtTheTable #ZionFamilies #LifeAtZion';
    await run();
    assert.deepEqual((await list())[0].topics,['table','families','home']);
    service.data[0].caption = 'Keep the family story #ZionFamilies';
    await run();
    assert.deepEqual((await list())[0].topics,['families']);
});
