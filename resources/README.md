# ZION educational resources

`collection.json` is the shared catalog. A resource is stored once here and its assets are stored once at stable same-origin URLs. `placements.json` chooses where each resource appears. Generated HTML is committed alongside each page so resources work without JavaScript, accounts or client-side catalog requests.

Currently only Choosing Kindergarten is registered. No Learning at Home page, navigation entry, empty library or future-resource placeholders are published.

## Resource fields

| Field | Meaning |
| --- | --- |
| `id` | Permanent lowercase identifier; never rename or reuse it. |
| `title`, `description` | Shared public copy, automatically updated across all placements. Plain text, escaped when rendered. |
| `coverImage` | Same-origin `url`, descriptive `alt`, intrinsic `width` and `height`. |
| `files` | Download variants with permanent local `url`, unique `id`, `label`, `mediaType`, `note`, optional `pages`, and boolean `primary`. Exactly one primary action. |
| `recommendedAgeRange` | `{ "min": 4, "max": 7, "unit": "years" }`, or `null` until approved. Example numbers describe the format, not Ben and Bear. |
| `subjects` | One or more subject labels, usable for later filtering or collections. |
| `socialPosts` | Associated posts as `{ "platform": "Instagram", "url": "https://…", "label": "…" }`. Multiple posts are supported; an empty array means none supplied. |
| `shareUrl` | Preferred permanent page-and-fragment destination for social links. |
| `parentInstructions` | Optional `{ "title": "…", "paragraphs": ["…"] }` shown in a disclosure. |
| `familyActivity` | Optional shared invitation or activity after the files. |

Ben and Bear's numeric ages and social post URLs have not been supplied; they are deliberately unset and are not displayed. Its current subjects describe the resource's reading and oral-language activities.

## Place one resource on several pages

1. Add a real page to `placements.json` with its stable `id`, existing HTML `source`, URL `path` and `resources` list. Each placement names `resourceId` and a permanent `anchor`; optional `eyebrow` and `returnLink` belong to that page's context.
2. Include `/resources.css` on the page. It is a shared component stylesheet using the existing site's font/color variables. Keep page chrome and navigation in the page itself.
3. Put a matching `<!-- zion-resource:ben-and-bear:start -->` / `<!-- zion-resource:ben-and-bear:end -->` pair at the desired position. The generator owns the entire region, including its section ID, title, files, artwork and instructions. Do not hand-edit generated content.
4. Register the new destination in `published-links.json`, then regenerate. The same catalog record and exact same asset URLs appear in every placement. Do not copy files into a new page's directory.

When Learning at Home is approved and has a real page, follow these same steps. The catalog's subjects and age data can support its future organization. No new resource storage or download copies are needed.

## Preserve published links

`published-links.json` is an append-only link ledger, not a second content catalog. It protects identifiers, destinations and original asset URLs during validation. Do not delete or rewrite old ledger entries to make a check pass.

Ben and Bear retains `/kindergarten#ben-and-bear` and all existing `/assets/kindergarten/Ben-and-Bear-*.pdf` URLs. Its historical asset directory is intentionally unchanged. New resources can use `/assets/resources/<resource-id>/`; file location does not determine which pages may display a resource.

Adding another page does not replace a resource's original destination. Keep all published placements working even if a later page becomes the preferred `shareUrl`. If a page is reorganized, retain its resource section and anchor. Fragments never reach the server, so a route redirect alone cannot restore a missing anchor. Retired materials should retain a useful destination and their previously linked files. Version files by adding URLs and keeping older URLs available; do not replace published URLs with private-drive links.

The generator checks registered assets, ID uniqueness, safe URLs, primary files, destination ownership, missing/duplicate HTML slots and anchor conflicts. It validates all registered pages before writing any of them. Changes to approved copy propagate everywhere; the permanent URLs stay fixed.

## Commands

Run from the repository root with Node 22+:

```sh
node scripts/render-resources.mjs
node scripts/render-resources.mjs --check
node --test tests/resources.test.mjs
```

The old `render-kindergarten-resources.mjs` command forwards to the shared generator. There is no required runtime service or framework. Regenerate before committing page/content changes; run `--check` during review to catch stale HTML.

For the existing responsive, anonymous-PDF and keyboard checks, start `python3 scripts/preview-kindergarten.py`, then run `node scripts/check-kindergarten.cjs` with Playwright available. Optionally set `CHROME_PATH`. No test sends a live inquiry.
