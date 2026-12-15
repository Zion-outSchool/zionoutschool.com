# Tonight at the Table — review build

Built from production `b2c9c0f` on `feature/tonight-at-the-table`, in an isolated worktree. Owner approved production deployment on December 15, 2026. Existing production credentials, sync schedule, storage, and portal code are unchanged.

## Publishing workflow

Add `#TonightAtTheTable` to the Instagram caption on @zionoutschool. This tag alone qualifies; combine with `#ZionFamilies` to also appear on What to Expect. Existing routes are preserved. Exact tags are case insensitive and removed from displayed captions. The existing account verification, date cutoff, reconciliation, media copying, and 15-minute schedule still apply. Removing the tag withdraws the post from this collection on successful sync, including shared URLs.

For accessible question text, the page recognizes an explicit `Question: …` line, or the question paragraph immediately following the `Tonight at the Table` series heading. It otherwise uses Instagram's custom image alternative text. This stays within the single social publishing workflow. The complete original artwork and caption are preserved. No OCR service, manual website question entry, or first-line inference is used. If Meta provides neither author alternative text nor either explicit caption structure, only the complete artwork and caption appear; the site cannot reliably transcribe image-only words. Review the first real post's accessible text before release.

## Review

Private preview: http://127.0.0.1:8790/tonight-at-the-table
Homepage: http://127.0.0.1:8790/index.html

The current preview uses the owner's actual scheduled Meta card (scheduled item `1175871705330092`) downloaded through Meta Business Suite, plus its observed caption wording. The original JPEG is 1080 × 1350. It is not a published Instagram feed import: Meta still offered Publish now when inspected on Dec 15. Its schedule was left untouched. The local-only server `/private/tmp/zion-table-real-preview.py` now replaces the sample server at port 8790 and marks this provenance in a preview notice. Restart with `python3 /private/tmp/zion-table-real-preview.py`. No sample or scheduled media is committed or deployed. The prior isolated sample server remains available only as a local test fixture for empty/single/failure and multi-card/random testing, not the default review preview.

Review evidence: `/private/tmp/zion-table-review/` contains desktop, mobile, mobile-navigation, tablet, archive, and print screenshots.

Browser checks: desktop reader; 390px phone question before artwork; 768px responsive layout; mobile For Families dropdown and direct portal link; random question with individual URL and return-to-latest control; archive keyword search and load more; empty and failed-feed messages; US Letter print preview at default scale (single sample conversation fits one page). No physical print was sent. Carousels preserve order and expose keyboard, touch, and button controls. Print includes all artwork slides; multiple slides or long captions may require additional Letter pages, without cropping.

Automated checks: 26 Node checks pass, including all prior feed/security checks plus table-only and combined routing, untagging, deduplication, chronology, question-source handling, session deck exhaustion, single/empty collection, and caption/alternative-text search. Syntax and whitespace checks pass.

## Release conditions and limitations

Owner reviewed the real-artwork preview and approved production deployment on December 15, 2026. The production feed currently has no table-routed collection because the new routing is not released. The first actual card is scheduled in Meta; until it publishes and syncs, the live page will show the graceful unavailable message, without sample cards. Published-post verification remains pending. Do not deploy sample content. The page has an outage message and hides empty archive controls; this is recovery behavior, not a launch placeholder.

Existing shared feed retains its 24-hour freshness cutoff: short sync interruptions retain approved cached posts; prolonged failure hides stale content. This remains unchanged rather than storing withdrawn posts in a separate browser cache.

Native video support retains the existing 18 MB importer limit and Instagram fallback when Meta withholds media. Real table video playback and actual artwork printing remain to be verified with qualifying published posts. Print can preserve a video cover, caption, and accessible question, not moving video. Shared links open the specific conversation client-side; social share crawlers receive page-level metadata, not a generated per-question image. No future topic filters or manual categories are displayed. Learning at Home and Choosing Kindergarten have no public links, placeholders, or new pages.

Dec 15 review update: actual navy-and-gold artwork renders without cropping on desktop and at 390px; actual card and caption fit one Letter page at default print scale. Screenshots: `real-desktop.png`, `real-mobile.png`, `real-print.png`. The existing caption's series heading and question paragraph supply accessible question text without adding duplicate publishing work. Individual conversation links now scroll to the loaded reader after async content arrives. Only one actual card is available for this scheduled preview; the archive remains hidden and random selection cannot show another real card until more qualifying posts exist. Final published-post import, real IDs/permalinks, and multi-post reconciliation against Meta remain release checks after publication.

Owner review correction: remove the standalone Family Portal navigation shortcut throughout the public website. Family Portal remains nested under For Families; authentication and portal functionality are unchanged.
