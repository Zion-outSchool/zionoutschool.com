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
