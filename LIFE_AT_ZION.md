# Life at Zion

## Publish once

In Meta Business Suite, select the Zion Outschool Facebook Page and the @zionoutschool Instagram account. Schedule the same original photo, all-photo carousel or Reel to both. Write a short opening question or sentence on its own line. It becomes the story heading. Make sure people, images and quotations are cleared for public website reuse before tagging.

Add one or more of these five tags to the Instagram caption, separated by spaces or line breaks. Tags in comments do nothing. Any one of the five is approval for the searchable public archive. The site removes these routing tags from the displayed caption.

| Caption tag | Highlights |
| --- | --- |
| #LifeAtZion | Home |
| #ZionLearning | How We Learn |
| #ZionFaith | Foundation |
| #ZionFamilies | What to Expect at Zion |
| #LittleAtZion | How We Learn, with the Kindergarten topic |

For example, use `#LifeAtZion #ZionLearning` for both the homepage and How We Learn. Omit all five for social-only posts. Each page shows its three latest matching stories. Explore all stories opens the full collection. Text search covers captions, including the opening line. The website reads only the Instagram copy. No Facebook write permission, embedded tracking widget or visitor login is required.

Use `#LittleAtZion` for both Monday’s “Little Questions. Big Discoveries.” posts and Thursday’s choosing-kindergarten posts. Both enter the searchable collection under Kindergarten and qualify for How We Learn. Add `#LifeAtZion` separately for homepage highlights and the left strip. The tag does not schedule posts; publishing stays in Meta Business Suite.

Remove every routing tag or delete the Instagram post to withdraw a story on the next successful complete sync. Existing tabs and downloaded files cannot be recalled. The site saves copies of approved images and captions, but this is a synchronized collection. Keep original files, text and accessibility descriptions separately. Tagged Reels and standalone videos are included. The homepage also shows the three newest #LifeAtZion selections in a slim left strip, moving below the introduction on phones. Both homepage placements open the same reader and searchable collection. Covers and original links are retrieved automatically; there is no manual post list. Mixed albums, Stories, comments and Facebook-only posts are excluded. The reader uses a numbered description when Instagram supplies no alt text. Include key information in the caption itself.

## Activate in Netlify

1. Confirm the site uses the repository root and Netlify's default functions directory. Use Node 22.12 or newer for builds and functions. Run `npm ci` and `node --test tests/*.test.mjs`. No Supabase changes are involved.
2. In [Meta for Developers](https://developers.facebook.com/apps/), use the app's Instagram API setup with Unified Login. Confirm the controlling portfolio owns the school account. For testing, invite only the school's professional Instagram account under Instagram Tester. In Instagram on the web, open Settings → Website permissions → Apps and websites → Tester Invites. Accept the invitation for the correct app. Check the consent screen before generating a token. This reader only needs profile and media access. Stop if broader permissions are requested until the owner evaluates them. Use the dashboard test grant only for testing. Verify production eligibility and access before enabling public content. This connection is separate from Meta Business Suite publishing.
3. Set these environment variables on the correct Netlify site, limited to Functions and the production context. Keep credentials out of source, client scripts, screenshots, chat and build logs. Treat the token as a secret.
   - `ZION_IG_TOKEN` holds the server-side token. Unified Login uses Facebook Graph with `instagram_basic`. For a direct Instagram token the reader supports `instagram_business_basic`.
   - Optional `ZION_IG_LOGIN` specifies `unified` or `instagram`. By default the reader uses Unified Login except for tokens starting with `IG`. It never retries a token on a different host.
   - `ZION_IG_USERNAME` is `zionoutschool`. The sync checks it before importing.
   - `ZION_IG_SINCE` is the earliest approved publication timestamp in ISO 8601 including time zone. The owner approved December 14, 2026 as the start date. Set `ZION_IG_SINCE=2026-12-14T00:00:00-06:00` (midnight in Arkansas). This includes qualifying posts published today before activation. Review and obtain approval before moving the cutoff earlier. Adding tags today to a post published before this cutoff does not qualify it.
4. After approval, release the branch through the normal production process. Redeploy after changing environment variables. Verify Netlify registers both functions and shows a 15-minute schedule on `zion-sync`. Scheduled runs are production-only. On a test site use a separate account and separate storage. Never point an untrusted preview at production secrets.
5. Check `/.netlify/functions/zion-stories` returns JSON. Without configuration it returns an empty list and the section stays hidden. Verify the first authorized tagged photo, an album in order, search, topic filters, a social-only post and a removal. Check both mobile and desktop. Compare with Business Suite's published results separately. Record the deployed revision and checks alongside the normal release verification.

## Operations

The scheduled function reads Facebook Graph v27.0 for Unified Login or Instagram Graph v25.0 for direct grants, rechecks the approved date range, and copies complete albums into the site-wide Netlify Blobs store `life-at-zion-v1`. It rescans up to 40 pages of 50 entries. Increase capacity before that limit. The 19-second import budget allows downloads to continue on later runs. Photos and video covers must be JPEG, WebP or PNG and at most 4 MB each. MP4 video downloads are bounded at 18 MB and served through the same-origin endpoint with byte-range support. Playback uses native controls, no autoplay and no preload. If Meta withholds media, a download fails, or the video exceeds that bound, the caption and approved Instagram permalink remain available; video and cover downloads retry on later syncs. Unsupported browser codecs also offer the Instagram fallback. Verify real playback and seeking on the Netlify preview before releasing; simulated byte tests do not establish codec or production streaming behavior. Some media may be unavailable from Instagram. Download failures retry automatically. Check Netlify usage and function logs for costs, errors and renewal warnings.

The last complete scan is served for up to 24 hours after an API failure. Removed images no longer resolve through the endpoint after reconciliation, though browsers may cache images for five minutes. For an urgent takedown, disable the feed by removing the token and redeploying. Check the public endpoint and remove any retained copies from Blobs as necessary. Restrict deploy and storage access to trusted maintainers. For a complete shutdown, revoke authorization in Meta and clear the dedicated store after deciding what to retain.

Unified Login checks the assigned Instagram accounts and uses only the matching handle. Manage expiry or renewal of that token through Meta. For direct Instagram user tokens only, the sync attempts renewal every 14 days and stores renewed credentials encrypted using a key derived from the original secret. For a revoked or expired grant, replace the token and redeploy. Production verification covers static assets. Check both functions separately as described above.

[Unified Login and tester setup](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/get-started) · [Netlify scheduled functions](https://docs.netlify.com/build/functions/scheduled-functions/) · [Netlify Blobs](https://docs.netlify.com/build/data-and-storage/netlify-blobs/)

## Production activation — December 14, 2026

PR #102 is merged. The feature was published as `78dae484fef3140924b29fb2cad669dfd59f7245` on the existing Netlify project `zionoutschool`, owned by Zion outSchool, site ID `33aa6f9a-05a5-49df-b744-ef2c71df56c2`.

The Instagram Tester invitation for @zionoutschool was accepted. The existing Meta app now uses the Instagram-compatible configuration **Life at Zion website reader**, ID `1541442098039815`, with only Instagram assets, `instagram_basic` and the Unified Login-required `instagram_manage_messages` permission. The website code does not read or manage messages. There are no ad, comment-management or publishing permissions in this configuration. A 60-day system-user credential was authorized and saved directly as a Netlify secret. Arrange renewal before expiry, approximately February 12, 2027; verify the actual expiry in Meta. No token is recorded here or in source.

All four environment variables are set only in the Production deploy context: username `zionoutschool`, login `unified`, approved cutoff `2026-12-14T00:00:00-06:00`, and the secret credential. The current Netlify plan locks granular scopes: public settings use All scopes, and the secret uses Builds, Functions and Runtime, excluding post-processing. Preview, branch, agent and local contexts have no credential. No plan upgrade was made.

Authenticated Graph v27.0 reads verified the assigned school account `17841431672474896` and all fields used by the importer. The first production invocation successfully imported approved story `17911365273600021`, **Somebody needs to update the cell cake.**, published December 14 at 17:10:07 UTC. It has three ordered photo slides and only the Learning topic. It is visible on [How We Learn](https://zionoutschool.com/how-we-learn#stories-heading) and searchable by “hemifusome.” It correctly stays out of homepage highlights and the left strip because it does not have #LifeAtZion. No live caption edits or test posts were published.

Both production functions are registered. The schedule is `*/15 * * * *`. A manual production invocation succeeded around 8:51 p.m. Eastern / 7:51 p.m. Arkansas time. The first automatic scheduled run completed successfully at 9:00:50 p.m. Eastern / 8:00:50 p.m. Arkansas time (`2026-12-15T02:00:50Z`), taking 2349.66 ms. Netlify then showed the next execution at 9:15 p.m. Eastern.

Release checks: 17 deployed website files match the feature commit after canonicalizing Netlify links and Cloudflare email protection; all 20 Node checks pass, including the verifier regression checks. Live desktop and 390px mobile reader layout, all three slides, keyboard navigation, dismissal, caption search, no-results feedback and the Kindergarten filter were inspected. No Instagram sign-in is required to fetch the public feed or its stored images.

Remaining live-content limits: no qualifying Reel or #LifeAtZion post is currently published in the approved period, so real video playback/seeking, the populated homepage strip, and multi-topic live placements remain to be confirmed with approved content. Tag routing, removal, video fallback and range requests are covered by isolated fixtures. Automatic failure alerts are not configured; the owner should monitor Netlify function failures and credential expiry. The existing 24-hour stale-feed cutoff remains active.

References: [Meta media fields](https://developers.facebook.com/documentation/instagram-platform/reference/instagram-media), [Unified Login setup](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/get-started). Media availability varies by authorized account and copyright restrictions.
