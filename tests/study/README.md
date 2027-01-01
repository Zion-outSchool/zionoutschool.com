# Student Portal · Words Worth Keeping

Use /student-portal on the school website. Staff sign in with an existing teacher or admin login. This separate session lives in the current tab. Sign out before leaving a shared device.

## Class enrollment

- **First group** — From **My classes → New class**, choose **Words Worth Keeping** to start with the first investigation through Part 8. Adjust the last part as needed, or choose **Roster only**. Confirm the class name, term and teacher. Select students by name or grade. **Select shown** adds the filtered group to your selection. Review names before saving. A new class starts with points grading and excludes missing work. Assessment setup remains separate.
- **Existing group** — Choose **Add students** in My classes or Gradebook. Students already enrolled are marked. Saving uses the existing gradebook roster and keeps current releases, grades, credits and work. Students with active accounts can open any released lessons on their next portal refresh.
- **One student** — An administrator can open **Student access → Assign courses**, check multiple classes and confirm once. This also works before inviting the student. Invitations and restoring paused accounts require their own actions.
- **New to a teacher** — Teachers can add students already on one of their rosters. For another student, enter their full name under **Need a student who isn’t listed?**. The counter in **Enrollment requests** updates on opening My classes or Gradebook. An administrator verifies the teacher, class, student and grade before approving, or declines the request. Teachers can withdraw a pending request. No email is sent. Membership grants access to the student’s wider school records.
- **Exceptions** — Use Gradebook → Manage roster to set transcript credits and graduation requirements or correct a missing grade year. Classes with finalized grades or inactive teachers need administrator review. Student accounts, class rosters and lesson availability are separate.

Apply the class enrollment migration after classroom access, communications and the 44-part study release, before the website controls. Run the production audit and check **Class enrollment and administrator requests**. Run both `node tests/study/enrollment.mjs` and `node tests/study/enrollment-ui.mjs` with the disposable test dependencies below. No test uses live accounts.

## Staff walkthrough

1. Open **My classes** and leave **My practice** selected. Choose **Open as a student**. Use My courses, then Words Worth Keeping, to open the investigation list. Staff can work through parts 1–8 in sequence and try parts 9–44 in any order. Open the teaching guide in My classes for the design questions, timing estimates and evidence for these parts. **Save & exit** shows where work is saved. Check the practice banner before closing the tab.
2. **Return to teaching** and select **View report** below **Learning reports**. A checked answer is visible before turn-in. Draft wording and Book of Remembrance entries stay out of the teacher view. Practice belongs to this staff account and requires no student record.
3. In **My classes**, choose **New class** or **Add students**. Check the term and teacher. For an existing class, use **Update parts** to open or pause lessons separately. A limit of zero hides the work and preserves it.
4. An administrator checks the name and the individual address in **Student access** and confirms an invitation. An invitation is a real email. A student follows the invitation, sets a password and signs in here. Adult accounts are separate. **Pause access** prevents further access to the student's recorded work.
5. Open a report to review a submission. Practice earns full credit on correction. First checks and later recall are evidence. Teachers read the explanations and decide on separate academic and participation marks. **Send review** records them in this portal. **Return for revision** requires written guidance. There is no automatic post to an official gradebook or Classroom.

## Presenting a lesson

Give each block one job and make that job visible. Keep a story, a quotation or a short explanation in prose. Read the page aloud once as a beginner before deciding how to arrange it.

- Put the idea learners need now on its own line. Use `wwRule` for an especially useful rule. Keep an example close to the rule.
- Use `studyText.compare` for alternatives. Order the cues the same way on each side. Place each recording beside the sound it demonstrates. The columns stack on small screens.
- Use `studyText.steps` when the order of actions matters. Use `studyText.rows` to pair a form with its meaning or a clue with its interpretation.
- Give learners a chance to predict before showing the result. Demonstrate, explain and then ask them to use the idea on a fresh example. A question that needs an answer needs a place to answer it. Use `studyText.next` when the next page takes up the question.
- Hold model captions until the reader advances and leave continuous play available. Make a non-speaking alternative clear for physical experiments.
- Check for understanding later with a new example before offering a hint. Reading speed and clicks alone cannot establish retention.

The helpers accept authored markup only. Keep saved task keys and page slots stable when changing the reading order. Test the route through both unfinished work and teacher revisions.

## Language record

Go to **My classes** → **Learning reports** → **View report**. Open **Language record** and expand Hebrew, Greek or Latin. A first choice is the first selection on a completed activity, with the lesson open. Mistakes followed by corrections keep the original selection. A completed tracing activity with no first selection stays separate. Teacher observations and a new example after a delay are needed to judge independence. The recordings are classroom guides. Assess spoken accuracy by listening.

**My report** offers a single optional question per part after 24 hours. Each edition retains its own answer key. The teacher schedules the next meeting and days 7, 21 and 56 from first independent success on that skill. Turn-in alone starts only the optional 24-hour recall. Record observations separately. These questions and language counts have no extra weight in the suggested grade. Read earlier Part 28 answers carefully. Fir also qualified in the original dispatch. Accept a reasoned objection or all four names.

The first 28 part numbers, 99 pages and 113 saved response keys are preserved. Parts 29–44 add 48 pages and 48 responses. The opening hypotheses are ungraded. Reports distinguish the first reference chosen from the strength of the student's written reasoning. Viewing model settings earns no separate credit.

## Staff preview and class availability

The portal reads the installed release limit from the staff member's own practice record. With the 28-part database in place, staff may try Parts 29–44 in My practice. Keep that signed-in tab open. The preview saves in session storage, including practice marks and reflections. Closing the tab or signing out clears that work. It does not migrate to a school account. Use Download my notes before leaving if you wish to keep a reflection. My Word Journal has its own storage indicator. A failed server request never switches an assignment to local saving.

Apply [the extension](../../supabase/migrations/20261227201627_zion_investigations_7_to_10.sql) once on the project running the 28-part release. It appends the new task requirements and raises the permitted release ceiling. After reloading, check for Part 44 under Release through. Each class keeps its current limit until a teacher changes it. Check the preview banner before practicing or assigning work.

## My Word Journal

On Today, in Words Worth Keeping or on the left side of an investigation, choose **My Word Journal**. A dotted word or a bookmark under **Words to keep** saves a lesson entry once. Choose it again to add your wording. Filter the entries before printing a study sheet or blank quiz. Personal notes print only if you choose to include them on a study sheet.

When account saving is enabled, the collection follows the signed-in account across classes. On a server without the journal procedure, the portal labels it **This tab only**. Download the journal file to a private folder before leaving and open it in the journal to add missing entries. The file includes all collected terms and personal notes. Existing entries keep their wording. Tab storage clears at sign-out. An ordinary connection problem or an access denial never switches students to a new collection.

Teacher practice uses the teacher’s own collection. Words, notes and study activity stay out of grading and teacher reports. The separate Book of Remembrance holds reflections. Database administrators have database-level access.

## Assessment pilot

See [WWK teacher setup and verification](WWK.md). The 30 proposed pilot marks use separate teacher approval and posting.

## Maintenance

The release includes ten investigations with 44 parts, a personal word journal and a year outline. Student-facing source files, including practice answer keys, are public. Use a separate controlled assessment for high-stakes testing. Student and staff authentication is required to read or change work. No real accounts, records, credentials, or private preview storage belong in this repository. Student reports exclude personal journal text, which is stored in a separate access-controlled table. School database administrators have database-level access.

After the core account and gradebook scripts, apply supabase_zion_study.sql once, then supabase_zion_words.sql and supabase_zion_workshops.sql once in that order. Existing class release limits stay unchanged. Verify the Student Portal permissions and Private word journal rows in scripts/verify-production.sql. The administrator invitation function is supabase/functions/student-invite/index.ts, release 1. It uses the project's managed environment and validates the caller with Supabase Auth, an active administrator profile and a server-only database call. The project's allowed redirects must cover https://zionoutschool.com/student-portal. Preserve existing secrets in the deployment environment. Future schema changes require a new migration. Keep task IDs and the server rules in sync.

Apply [concise explanations](../../supabase/migrations/20261231133500_wwk_concise_responses.sql) once before serving the words14 assets. It accepts short written evidence and keeps required steps, exact construction tasks and access rules. Verify the WWK concise explanations row in the release audit. Word counts and keyword hints are advisory. Marks still require teacher judgment.

Use Node 24 with @electric-sql/pglite 0.6.4 and happy-dom 20.0.11 installed as test dependencies in an isolated checkout. Run these from the repository root. The checks use a disposable PostgreSQL database, simulated browser controls and mock authentication or email. They never send invitations.

~~~sh
node tests/study/wwk.mjs
node tests/study/wwk-portal.mjs
node tests/study/wwk-alert.mjs
node tests/study/wwk-family.mjs
node tests/study/assets.mjs
node tests/study/languages.mjs
node tests/study/invitations.mjs
node tests/study/dbcheck.mjs
node tests/study/words.mjs
node tests/study/integration.mjs
node tests/study/workshop.mjs
node tests/study/preview.mjs
~~~

The browser client is the Supabase JS 2.121.0 UMD distribution with its MIT license. Local fonts are accompanied by the corresponding font licenses. To withdraw the web release, revert the website commit and remove its navigation links, keeping the database intact. Pause any active student links before withdrawal.
