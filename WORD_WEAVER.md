# Word Weaver in the student portal

Open **Student Portal → Word Weaver**. It uses the existing school sign-in and
opens at `/student-portal/word-weaver/` in the same tab. Teachers and administrators
receive writing teacher access; enabled student accounts receive writer access.
Family accounts do not receive access. Word Weaver has a link back to the portal.

Writing-desk activity cards show the first available uploaded prompt illustration.
Images remain private and use the viewer's existing classroom permissions.
The original card illustration remains when there is no image or it cannot load.
Preview URLs are signed in one batch per desk and refreshed before expiration.
The associated writing migration is `20261229004225_writing_desk_image_previews.sql`;
`desk_image_previews` in the writing audit verifies its query contract. The live
preview acceptance script checks student retrieval and outsider denial with a
temporary uploaded image and removes its test records afterwards.

Assignment categories include Drama, Poetry, Personal narrative / memoir,
Fables, myths, and folktales, Informative / explanatory writing, Opinion /
persuasive writing, and Biography / autobiography alongside the existing fiction
genres. Teachers can change the category under **Activity settings**.

The writing desk and story shelf offer **All categories** or a specific category,
plus **Newest first** and **Most engaged**. Engagement is the number of visible
writing contributions, with published stories only counted on the public shelf.
Each public story inherits its assignment category. Filtering and ranking happen
before cursor pagination in the database (30 results per page), with independent
story and activity pagination. Classroom selection and filters are preserved in
the URL. No views, likes, or comments are implied by this ranking.

Writing migration `20261229121011_category_browsing.sql` adds the read-only
`ww_browse` endpoint and contribution/category indexes; it leaves existing RPCs
available for older clients. `category_browsing` in the writing audit verifies
its deployment. Disposable-database acceptance covers category and engagement
pagination, tied ranks, hidden/unpublished exclusion, custom categories, and desk
permission isolation. Reverting the website release is sufficient to roll back
the controls; the additive endpoint can remain in place.

Teachers create writing classrooms and issue invitation cards. Students open
their Word Weaver profile and choose **Join a writing classroom**, using the
class and invitation codes with their existing school account. School-classroom
codes cannot create independent Word Weaver logins. Gradebook classes, grades
and course releases are not imported or changed by this integration.

Word Weaver retains its existing database, `ucsvrupzbzxevevxyrje`. The school
database remains `zwoivkqmnriwtokpbmdo`. A server-side bridge checks the current
school session and school permissions; no passwords are copied and no tokens
are placed in navigation URLs. Its private writing-session lease expires after
90 seconds without successful school verification. Existing signed media URLs
retain their original expiration. Local drafts remain recoverable offline.

## Release verification

The source is in `apps/word-weaver`. The static release is committed under
`student-portal/word-weaver` so this fits the website's existing Netlify workflow.
No new hosting service or DNS record is required.

```sh
npm ci --ignore-scripts --prefix apps/word-weaver
npm run check --prefix apps/word-weaver
node scripts/build-word-weaver.mjs
node --test tests/production-verifier.test.mjs tests/word-weaver.test.mjs
```

The release manifest verifies the source and generated asset hashes. Commit both
together. Follow `RELEASES.md` and verify the production website workflow after
Netlify publishes. It verifies the app entry, assets and a direct nested route.
Missing bundle files return HTTP 404 instead of the application document. Asset
responses revalidate, and verification retries use fresh cache keys to avoid
retaining an early fallback response while a deployment is publishing.

Run the existing school audit and the writing audit separately:

```sh
supabase db query --remote=zwoivkqmnriwtokpbmdo --read-only --file scripts/verify-production.sql
supabase db query --remote=ucsvrupzbzxevevxyrje --read-only --file scripts/verify-word-weaver.sql
supabase functions list --remote=ucsvrupzbzxevevxyrje
```

School migrations: `20261228121955_word_weaver_portal_session.sql` and
`20261228123615_word_weaver_session_locking.sql`. Writing migrations:
`20261228121859_portal_identity_bridge.sql` and
`20261228124321_portal_classroom_enrollment.sql`. The two projects' migrations
must be applied only to their respective project. The writing project's
`portal-auth`, `student-auth` and `writing-ai` functions use the pinned import map
in `apps/word-weaver/supabase/functions/deno.json`; the deployed release is version 3
for each function. Set `ALLOWED_ORIGINS=https://zionoutschool.com` in the writing
project. Service and provider secrets never belong in website source.

Fictional live acceptance verifies teacher/student access, family and wrong-project
token denial, classroom joining, standalone-login bypass rejection, pause/restore
and ended-session denial. It removes its test records and sends no invitations.
For a repeat run, follow the explicit opt-in instructions in
`apps/word-weaver/scripts/live-portal-acceptance.js`, using a private temporary key
directory outside this repository. Never print or commit API-key exports.

Optional AI still requires the writing project's `OPENAI_API_KEY`. Missing AI
configuration does not block ordinary writing or teacher assessment.

To withdraw the website integration, revert its website commit. Leave the additive
backend schema and existing writing intact; do not reset either production database.
