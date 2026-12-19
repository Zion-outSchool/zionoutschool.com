import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const escape = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const requireValue = (condition, message) => { if (!condition) throw new Error(message); };
const text = value => typeof value === 'string' && value.trim().length > 0;
const localUrl = value => text(value) && /^\/(?!\/)/.test(value) && !/[\s\\?#]/.test(value) && !value.split('/').some(part => {try {return ['.', '..'].includes(decodeURIComponent(part));} catch {return true;}});
function httpsUrl(value) {
    try {const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password;} catch {return false;}
}

export function loadResources(root) {
    const read = name => JSON.parse(readFileSync(resolve(root, 'resources', name), 'utf8'));
    const collection = read('collection.json');
    const placements = read('placements.json');
    const published = read('published-links.json');
    validateResources(collection, placements, published, root);
    return {collection, placements, published};
}

export function validateResources(collection, placements, published, root) {
    requireValue([collection, placements, published].every(data => data.schemaVersion === 1), 'Unsupported resource schema version');
    requireValue(Array.isArray(collection.resources) && Array.isArray(placements.pages) && Array.isArray(published.resources), 'Invalid resource collection');
    const ids = new Set();
    const destinations = new Map();
    const asset = url => {
        requireValue(localUrl(url), `Asset must use a same-origin path: ${url}`);
        if (root) requireValue(existsSync(resolve(root, '.' + url)), `Missing asset: ${url}`);
    };
    for (const r of collection.resources) {
        requireValue(slug.test(r.id) && !ids.has(r.id), `Invalid or duplicate resource ID: ${r.id}`); ids.add(r.id);
        requireValue(text(r.title) && text(r.description), `Resource ${r.id} needs a title and description`);
        requireValue(r.coverImage && text(r.coverImage.alt) && Number.isInteger(r.coverImage.width) && r.coverImage.width > 0 && Number.isInteger(r.coverImage.height) && r.coverImage.height > 0, `Invalid cover: ${r.id}`);
        asset(r.coverImage.url);
        const age = r.recommendedAgeRange;
        requireValue(age === null || (age?.unit === 'years' && Number.isFinite(age.min) && Number.isFinite(age.max) && age.min >= 0 && age.max >= age.min), `Invalid recommended ages: ${r.id}`);
        requireValue(Array.isArray(r.subjects) && r.subjects.length > 0 && r.subjects.every(text), `Missing subjects: ${r.id}`);
        requireValue(Array.isArray(r.socialPosts) && r.socialPosts.every(post => text(post.platform) && httpsUrl(post.url)), `Invalid social post: ${r.id}`);
        requireValue(Array.isArray(r.files) && r.files.length > 0 && r.files.filter(file => file.primary === true).length === 1, `Resource needs one primary file: ${r.id}`);
        const fileIds = new Set();
        for (const file of r.files) {
            requireValue(slug.test(file.id) && !fileIds.has(file.id) && text(file.label) && text(file.mediaType) && text(file.note), `Invalid file: ${r.id}/${file.id}`); fileIds.add(file.id); requireValue(typeof file.primary === 'boolean', `Invalid primary-file flag: ${r.id}/${file.id}`); asset(file.url);
            if (file.pages !== undefined) requireValue(Number.isInteger(file.pages) && file.pages > 0, `Invalid page count: ${r.id}/${file.id}`);
        }
        if (r.parentInstructions != null) requireValue(text(r.parentInstructions.title) && Array.isArray(r.parentInstructions.paragraphs) && r.parentInstructions.paragraphs.length > 0 && r.parentInstructions.paragraphs.every(text), `Invalid parent instructions: ${r.id}`);
        if (r.familyActivity != null) requireValue(text(r.familyActivity), `Invalid family activity: ${r.id}`);
    }
    const pageIds = new Set(), sources = new Set(), paths = new Set();
    for (const page of placements.pages) {
        requireValue(slug.test(page.id) && !pageIds.has(page.id) && localUrl(page.path) && !paths.has(page.path), `Invalid or duplicate resource page: ${page.id}`); pageIds.add(page.id); paths.add(page.path);
        requireValue(text(page.source) && !page.source.startsWith('/') && /^[a-z0-9/-]+\.html$/.test(page.source) && !sources.has(page.source) && !page.source.split('/').includes('..'), `Invalid resource page source: ${page.source}`); sources.add(page.source);
        if (root) requireValue(existsSync(resolve(root, page.source)), `Missing resource page: ${page.source}`);
        requireValue(Array.isArray(page.resources), `Invalid placements: ${page.id}`);
        const anchors = new Set(), resourceIds = new Set();
        for (const placement of page.resources) {
            requireValue(ids.has(placement.resourceId), `Unknown resource: ${placement.resourceId}`);
            requireValue(slug.test(placement.anchor) && !anchors.has(placement.anchor) && !resourceIds.has(placement.resourceId), `Duplicate resource or anchor: ${page.id}/${placement.anchor}`);
            anchors.add(placement.anchor); resourceIds.add(placement.resourceId);
            destinations.set(`${page.path}#${placement.anchor}`, placement.resourceId);
            if (placement.eyebrow != null) requireValue(text(placement.eyebrow), 'Invalid resource eyebrow');
            if (placement.returnLink) requireValue(/^\/(?!\/)[a-z0-9/.-]+(?:#[a-z0-9-]+)?$/.test(placement.returnLink.url) && text(placement.returnLink.label), 'Invalid resource return link');
        }
    }
    for (const r of collection.resources) requireValue(destinations.get(r.shareUrl) === r.id, `Share URL needs a real page placement: ${r.id}`);
    const lockedIds = new Set();
    for (const link of published.resources) {
        const r = collection.resources.find(resource => resource.id === link.id);
        requireValue(r && !lockedIds.has(link.id), `Published resource ID removed or duplicated: ${link.id}`); lockedIds.add(link.id);
        requireValue(Array.isArray(link.destinations) && link.destinations.length > 0 && Array.isArray(link.fileUrls), `Invalid published links: ${link.id}`);
        for (const destination of link.destinations) requireValue(destinations.get(destination) === r.id, `Published resource destination removed: ${destination}`);
        for (const url of link.fileUrls) requireValue(r.files.some(file => file.url === url), `Published file URL removed: ${url}`);
        requireValue(r.coverImage.url === link.coverImageUrl, `Published cover URL changed: ${link.id}`);
    }
    // Every actual placement is registered for future link-preservation checks.
    for (const [url, id] of destinations) requireValue(published.resources.some(link => link.id === id && link.destinations.includes(url)), `Register permanent destination before publishing: ${url}`);
}

export function renderResource(resource, placement) {
    const r = resource, e = escape;
    const titleId = `${placement.anchor}-title`;
    function fileLink(file) {
        return `<div class="zr-file"><a class="${file.primary ? 'zr-button' : 'zr-file-link'}" href="${e(file.url)}" data-resource="${e(r.id)}" data-resource-file="${e(file.id)}">${e(file.label)} <span aria-hidden="true">↗</span></a><span class="zr-file-note">${e(file.note)}</span></div>`;
    }
    const age = r.recommendedAgeRange;
    const recommendations = age ? `<p class="zr-ages">Recommended ages ${e(age.min)}–${e(age.max)} years</p>` : '';
    const instructions = r.parentInstructions ? `<details class="zr-instructions"><summary>${e(r.parentInstructions.title)}</summary>${r.parentInstructions.paragraphs.map(p => `<p>${e(p)}</p>`).join('')}</details>` : '';
    const posts = r.socialPosts.length ? `<p class="zr-social">${r.socialPosts.map(post => `<a href="${e(post.url)}" rel="noopener">${e(post.label || `See this resource on ${post.platform}`)} ↗</a>`).join(' · ')}</p>` : '';
    const permalink = placement.pagePath ? `${placement.pagePath}#${placement.anchor}` : r.shareUrl;
    const activity = r.familyActivity ? `<p>${e(r.familyActivity)}</p>` : '';
    const back = placement.returnLink ? `<a href="${e(placement.returnLink.url)}">${e(placement.returnLink.label)}</a>` : '';
    return `<section id="${e(placement.anchor)}" tabindex="-1" class="zion-resource" data-resource-id="${e(r.id)}" aria-labelledby="${e(titleId)}"><div class="zr-wrap zr-grid">
<div class="zr-copy">${placement.eyebrow ? `<p class="zr-eyebrow">${e(placement.eyebrow)}</p>` : ''}<h2 id="${e(titleId)}">${e(r.title)}</h2>
<div class="zr-primary">${fileLink(r.files.find(file => file.primary))}</div>
<p>${e(r.description)}</p>${recommendations}
${r.files.filter(file => !file.primary).map(fileLink).join('\n')}
${instructions}
<a class="zr-permalink" href="${e(permalink)}">Link to ${e(r.title)}</a>${posts}
</div><img src="${e(r.coverImage.url)}" width="${r.coverImage.width}" height="${r.coverImage.height}" alt="${e(r.coverImage.alt)}" loading="lazy" decoding="async">
${activity || back ? `<div class="zr-invitation">${activity}${back}</div>` : ''}
</div></section>`;
}

export function renderResourcePage(source, page, collection) {
    const markers = [...source.matchAll(/<!-- zion-resource:([a-z0-9-]+):start -->/g)].map(match => match[1]);
    requireValue(markers.length === page.resources.length && markers.every(id => page.resources.some(p => p.resourceId === id)), `Resource slots do not match placements: ${page.id}`);
    let output = source;
    for (const placement of page.resources) {
        const id = placement.resourceId;
        const region = new RegExp(`(<!-- zion-resource:${id}:start -->)[\\s\\S]*?(<!-- zion-resource:${id}:end -->)`, 'g');
        requireValue([...output.matchAll(region)].length === 1, `Missing or duplicate resource slot: ${page.id}/${id}`);
        output = output.replace(region, (_, start, end) => `${start}\n${renderResource(collection.resources.find(r => r.id === id), {...placement, pagePath:page.path})}\n${end}`);
        const occurrences = [...output.matchAll(new RegExp(`(?:^|\\s)id="${placement.anchor}"`, 'g'))].length;
        requireValue(occurrences === 1, `Resource anchor conflicts with page content: ${placement.anchor}`);
    }
    return output;
}
