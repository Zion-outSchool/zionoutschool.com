# Life at Zion

## Publish once

In Meta Business Suite, select the Zion Outschool Facebook Page and the @zionoutschool Instagram account. Schedule the same original photo or all-photo carousel to both. Write a short opening question or sentence on its own line. It becomes the story heading. Make sure people, images and quotations are cleared for public website reuse before tagging.

Add one or more of these tags to the Instagram caption, separated by spaces or line breaks. Tags in comments do nothing. Any one of the four is approval for the searchable public archive. The site removes these routing tags from the displayed caption.

| Caption tag | Highlights |
| --- | --- |
| #LifeAtZion | Home |
| #ZionLearning | How We Learn |
| #ZionFaith | Foundation |
| #ZionFamilies | What to Expect at Zion |

For example, use `#LifeAtZion #ZionLearning` for both the homepage and How We Learn. Omit all four for social-only posts. Each page shows its three latest matching stories. Explore all stories opens the full collection. Text search covers captions, including the opening line. The website reads only the Instagram copy. No Facebook write permission, embedded tracking widget or visitor login is required.

Remove every routing tag or delete the Instagram post to withdraw a story on the next successful complete sync. Existing tabs and downloaded files cannot be recalled. The site saves copies of approved images and captions, but this is a synchronized collection. Keep original files, text and accessibility descriptions separately. Reels, video, mixed albums, Stories, comments and Facebook-only posts are excluded. The reader uses a numbered description when Instagram supplies no alt text. Include key information in the caption itself.

## Activate in Netlify

1. Confirm the site uses the repository root and Netlify's default functions directory. Use Node 22.12 or newer for builds and functions. Run `npm ci` and `node --test tests/*.test.mjs`. No Supabase changes are involved.
2. In [Meta for Developers](https://developers.facebook.com/apps/), use the app's Instagram API setup with Unified Login. Confirm the controlling portfolio owns the school account. For testing, invite only the school's professional Instagram account under Instagram Tester. In Instagram on the web, open Settings → Website permissions → Apps and websites → Tester Invites. Accept the invitation for the correct app. Check the consent screen before generating a token. This reader only needs profile and media access. Stop if broader permissions are requested until the owner evaluates them. Use the dashboard test grant only for testing. Verify production eligibility and access before enabling public content. This connection is separate from Meta Business Suite publishing.
3. Set these environment variables on the correct Netlify site, limited to Functions and the production context. Keep credentials out of source, client scripts, screenshots, chat and build logs. Treat the token as a secret.
   - `ZION_IG_TOKEN` holds the server-side token. Unified Login uses Facebook Graph with `instagram_basic`. For a direct Instagram token the reader supports `instagram_business_basic`.
   - Optional `ZION_IG_LOGIN` specifies `unified` or `instagram`. By default the reader uses Unified Login except for tokens starting with `IG`. It never retries a token on a different host.
   - `ZION_IG_USERNAME` is `zionoutschool`. The sync checks it before importing.
   - `ZION_IG_SINCE` is the earliest approved publication timestamp in ISO 8601 including time zone. Start at activation to prevent accidental backfill. Review historical posts before moving it earlier.
4. After approval, release the branch through the normal production process. Redeploy after changing environment variables. Verify Netlify registers both functions and shows a 15-minute schedule on `zion-sync`. Scheduled runs are production-only. On a test site use a separate account and separate storage. Never point an untrusted preview at production secrets.
5. Check `/.netlify/functions/zion-stories` returns JSON. Without configuration it returns an empty list and the section stays hidden. Verify the first authorized tagged photo, an album in order, search, topic filters, a social-only post and a removal. Check both mobile and desktop. Compare with Business Suite's published results separately. Record the deployed revision and checks alongside the normal release verification.

## Operations

The scheduled function reads Facebook Graph v27.0 for Unified Login or Instagram Graph v25.0 for direct grants, rechecks the approved date range, and copies complete albums into the site-wide Netlify Blobs store `life-at-zion-v1`. It rescans up to 40 pages of 50 entries. Increase capacity before that limit. The 19-second import budget allows downloads to continue on later runs. Photos must be JPEG, WebP or PNG and at most 4 MB each. Some media may be unavailable from Instagram. Download failures retry automatically. Check Netlify usage and function logs for costs, errors and renewal warnings.

The last complete scan is served for up to 24 hours after an API failure. Removed images no longer resolve through the endpoint after reconciliation, though browsers may cache images for five minutes. For an urgent takedown, disable the feed by removing the token and redeploying. Check the public endpoint and remove any retained copies from Blobs as necessary. Restrict deploy and storage access to trusted maintainers. For a complete shutdown, revoke authorization in Meta and clear the dedicated store after deciding what to retain.

Unified Login checks the assigned Instagram accounts and uses only the matching handle. Manage expiry or renewal of that token through Meta. For direct Instagram user tokens only, the sync attempts renewal every 14 days and stores renewed credentials encrypted using a key derived from the original secret. For a revoked or expired grant, replace the token and redeploy. Production verification covers static assets. Check both functions separately as described above.

[Unified Login and tester setup](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/get-started) · [Netlify scheduled functions](https://docs.netlify.com/build/functions/scheduled-functions/) · [Netlify Blobs](https://docs.netlify.com/build/data-and-storage/netlify-blobs/)
