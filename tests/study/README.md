# Student Portal release 1

Use /student-portal on the school website. Staff sign in with an existing teacher or admin login. This separate session lives in the current tab. Sign out before leaving a shared device.

## Staff walkthrough

1. Open **My classes** and leave **My practice** selected. Choose **Open as a student**. Work through Two Knocks. **Save & exit** waits for confirmation from the school database.
2. **Return to teaching** and select **View report** below **Learning reports**. A checked answer is visible before turn-in. Draft wording and Book of Remembrance entries stay out of the teacher view. Practice belongs to this staff account and requires no student record.
3. To use with students, verify the class and roster in the school gradebook first. In the Student Portal, select the actual class in **My classes**, choose a release limit and confirm **Update parts**. A limit of zero hides the work and preserves it.
4. An administrator checks the name and the individual address in **Student access** and confirms an invitation. An invitation is a real email. A student follows the invitation, sets a password and signs in here. Adult accounts are separate. **Pause access** prevents further access to the student's recorded work.
5. Open a report to review a submission. Practice earns full credit on correction. First checks and later recall are evidence. Teachers read the explanations and decide on separate academic and participation marks. **Send review** records them in this portal. **Return for revision** requires written guidance. There is no automatic post to an official gradebook or Classroom.

## Maintenance

The release includes one eight-part investigation and a year outline. Student-facing source files, including practice answer keys, are public. Use a separate controlled assessment for high-stakes testing. Student and staff authentication is required to read or change work. No real accounts, records, credentials, or private preview storage belong in this repository. Student reports exclude personal journal text, which is stored in a separate access-controlled table. School database administrators have database-level access.

The one-time migration is supabase_zion_study.sql, after the core account and gradebook scripts. The administrator invitation function is supabase/functions/student-invite/index.ts, release 1. It uses the project's managed environment and validates the caller with Supabase Auth, an active administrator profile and a server-only database call. The project's allowed redirects must cover https://zionoutschool.com/student-portal. Preserve existing secrets in the deployment environment. Verify the study permissions separately after deployment. The existing website audit covers other services. Future schema changes require a new migration. Keep task IDs and the server rules in sync.

Use Node 24 with @electric-sql/pglite 0.6.4 and happy-dom 20.0.11 installed as test dependencies in an isolated checkout. Run these from the repository root. The checks use a disposable PostgreSQL database, simulated browser controls and mock authentication or email. They never send invitations.

~~~sh
node tests/study/assets.mjs
node tests/study/invitations.mjs
node tests/study/dbcheck.mjs
node tests/study/integration.mjs
~~~

The browser client is the Supabase JS 2.121.0 UMD distribution with its MIT license. Local fonts are accompanied by the corresponding font licenses. To withdraw the web release, revert the website commit and remove its navigation links, keeping the database intact. Pause any active student links before withdrawal.
