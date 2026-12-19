import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {loadResources, validateResources, renderResource, renderResourcePage} from '../scripts/lib/resources.mjs';
const root = fileURLToPath(new URL('../', import.meta.url));
const loaded = loadResources(root);
const fixture = () => structuredClone(loaded);

test('all registered pages contain current static resources and preserved public links', () => {
    for (const page of loaded.placements.pages) {
        const source = readFileSync(new URL('../' + page.source, import.meta.url), 'utf8');
        assert.equal(renderResourcePage(source, page, loaded.collection), source);
    }
    const resource = loaded.collection.resources[0];
    assert.equal(resource.shareUrl, '/kindergarten#ben-and-bear');
    assert.equal(resource.recommendedAgeRange, null);
    assert.deepEqual(resource.socialPosts, []);
});

test('one catalog record can render on two pages with identical asset URLs', () => {
    const {collection, placements, published} = fixture();
    const second = {id:'test-family-page', source:'test-family-page.html', path:'/test-family-page', resources:[{resourceId:'ben-and-bear', anchor:'ben-and-bear'}]};
    placements.pages.push(second);
    published.resources[0].destinations.push('/test-family-page#ben-and-bear');
    validateResources(collection, placements, published);
    const slot = '<!-- zion-resource:ben-and-bear:start -->\n<!-- zion-resource:ben-and-bear:end -->';
    const html = renderResourcePage(slot, second, collection);
    for (const file of collection.resources[0].files) assert.ok(html.includes(`href="${file.url}"`));
    assert.ok(html.includes('id="ben-and-bear"'));
    assert.equal(collection.resources.length, 1);
});

test('published destinations, resource IDs and file URLs cannot silently disappear', () => {
    for (const mutate of [
        data => {data.collection.resources[0].id = 'renamed-book';},
        data => {data.placements.pages[0].resources[0].anchor = 'renamed-anchor';},
        data => {data.collection.resources[0].files[0].url = '/assets/other.pdf';},
        data => {data.collection.resources = [];}
    ]) {
        const data = fixture(); mutate(data);
        assert.throws(() => validateResources(data.collection, data.placements, data.published));
    }
});

test('duplicate IDs, conflicting anchors and unregistered destinations are rejected', () => {
    const data = fixture();
    data.collection.resources.push(structuredClone(data.collection.resources[0]));
    assert.throws(() => validateResources(data.collection, data.placements, data.published), /duplicate resource ID/);
    const page = loaded.placements.pages[0];
    const slot = '<!-- zion-resource:ben-and-bear:start --><!-- zion-resource:ben-and-bear:end -->';
    assert.throws(() => renderResourcePage('<div id="ben-and-bear"></div>' + slot, page, loaded.collection), /conflicts/);
    assert.throws(() => renderResourcePage(slot + slot, page, loaded.collection), /slots|duplicate/);
    const next = fixture(); next.placements.pages.push({id:'second',source:'second.html',path:'/second',resources:[{resourceId:'ben-and-bear',anchor:'ben-and-bear'}]});
    assert.throws(() => validateResources(next.collection, next.placements, next.published), /Register permanent destination/);
});

test('age, social post and optional parent instructions render from the collection', () => {
    const data = fixture();
    const r = data.collection.resources[0];
    r.recommendedAgeRange = {min:4,max:7,unit:'years'};
    r.socialPosts = [{platform:'Instagram',url:'https://www.instagram.com/p/test/',label:'Watch the reading'}];
    validateResources(data.collection, data.placements, data.published);
    let html = renderResource(r, data.placements.pages[0].resources[0]);
    assert.match(html, /Recommended ages 4–7 years/);
    assert.match(html, /href="https:\/\/www.instagram.com\/p\/test\/"/);
    assert.match(html, /How to print the little book/);
    delete r.parentInstructions; delete r.familyActivity;
    html = renderResource(r, {anchor:'ben-and-bear'});
    assert.doesNotMatch(html, /<details|zr-invitation|undefined/);
});

test('metadata is escaped and unsafe URLs, invalid age ranges and missing assets fail', () => {
    const data = fixture(); const r = data.collection.resources[0];
    r.title = '<img onerror="alert(1)">';
    assert.ok(renderResource(r, data.placements.pages[0].resources[0]).includes('&lt;img onerror=&quot;alert(1)&quot;&gt;'));
    r.files[0].url = '//other.example/private.pdf';
    assert.throws(() => validateResources(data.collection, data.placements, data.published), /same-origin/);
    const ages = fixture(); ages.collection.resources[0].recommendedAgeRange = {min:8,max:3,unit:'years'};
    assert.throws(() => validateResources(ages.collection, ages.placements, ages.published), /ages/);
    const missing = fixture(); missing.collection.resources[0].coverImage.url = '/assets/missing.jpg';
    assert.throws(() => validateResources(missing.collection, missing.placements, missing.published, root), /Missing asset/);
    const social = fixture(); social.collection.resources[0].socialPosts = [{platform:'Instagram',url:'javascript:alert(1)'}];
    assert.throws(() => validateResources(social.collection, social.placements, social.published), /social post/);
});
