# ZION portal integration

The website source is `Zion-outSchool/zionoutschool.com`. Word Weaver is served
at `/student-portal/word-weaver/` on its existing Netlify site. Its data stays in
`ucsvrupzbzxevevxyrje`; school accounts stay in `zwoivkqmnriwtokpbmdo`.

The `portal` Vite build reads the existing tab-scoped school session. It exchanges
that proof through `portal-auth`, which validates it against the fixed school
Auth server and the authenticated `zion_word_weaver_identity` RPC. No password,
email login link, token in a URL, or browser service key is involved. Existing
standalone Word Weaver accounts are never matched by email or overwritten.

The school RPC checks that the source Auth session still exists and delegates
school permissions to the existing `zion_study('session')` implementation.
Verified school teachers/admins get writing teacher roles; active student
accounts get student roles. Family accounts and disabled student links fail.
Writing classroom invitations and membership remain managed within Word Weaver;
this release does not import gradebook classes or post grades automatically.
Classrooms created by school accounts are marked as school-managed in PostgreSQL.
Their codes require an existing verified school identity and cannot activate a
standalone username/password account. Public activities owned by school accounts
also require a verified school identity for participation.

Each writing Auth session needs a private lease bound to its school session.
The browser renews every 30 seconds and on return/online. PostgreSQL denies
protected access after 90 seconds without successful school verification, even
if a writing access/refresh token remains valid. Revoking a school session or
pausing school access therefore has a maximum 90-second propagation delay.
Background/offline tabs retain local drafts and must reverify before cloud access.

`portal-session.sql` is the school-project migration; the website contains its
timestamped equivalent. It must not be applied to the writing database. The
writing migration is in this repository's `supabase/migrations`.
Apply `portal-session-locking.sql` afterwards: the school checks take a shared
row lock, so the public RPC must be volatile for PostgREST to allow that lock.

Follow the website's `RELEASES.md`: test migrations and permission checks on a
disposable database, deploy both backwards-compatible backend changes, deploy
`portal-auth` to the writing project, set its exact production origins, test
fictional staff/student sessions, then release website files and verify Netlify.

The website contains active application source under `apps/word-weaver`, with
locked dependencies and generated static files under `student-portal/word-weaver`.
Run `npm ci --ignore-scripts --prefix apps/word-weaver`, then
`node scripts/build-word-weaver.mjs` from the website root after source changes.
Commit source and generated files together. The release manifest binds source
and asset hashes; CI rejects stale bundles. Archives and private materials stay
in the original Word Weaver workspace and are excluded from the website export.
