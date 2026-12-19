// Build-time shared resources; no browser fetch, framework or JavaScript dependency.
import {readFileSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {loadResources, renderResourcePage} from './lib/resources.mjs';
const root = fileURLToPath(new URL('../', import.meta.url));
const {collection, placements} = loadResources(root);
// Validate and render all pages before writing any of them.
const pages = placements.pages.map(page => {
    const file = resolve(root, page.source);
    const source = readFileSync(file, 'utf8');
    return {file, source, rendered: renderResourcePage(source, page, collection)};
});
if (process.argv.includes('--check')) {
    for (const page of pages) if (page.source !== page.rendered) throw new Error(`Resource HTML is stale: ${page.file}. Run node scripts/render-resources.mjs`);
    console.log(`Resource collection and ${pages.length} page(s) validated; published links preserved.`);
} else {
    for (const page of pages) if (page.source !== page.rendered) writeFileSync(page.file, page.rendered);
}
