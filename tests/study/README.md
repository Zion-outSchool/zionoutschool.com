# Student Portal · Words Worth Keeping

Use /student-portal on the school website. Staff sign in with an existing teacher or admin login. This separate session lives in the current tab. Sign out before leaving a shared device.

## Class enrollment

- **First group** — From **My classes → New class**, choose **Words Worth Keeping** to start with the first investigation through Part 8. Adjust the last part as needed, or choose **Roster only**. Confirm the class name, term and teacher. Select students by name or grade. **Select shown** adds the filtered group to your selection. Review names before saving. A new class starts with points grading and excludes missing work. Assessment setup remains separate.
- **Existing group** — Choose **Add students** in My classes or Gradebook. Students already enrolled are marked. Saving uses the existing gradebook roster and keeps current releases, grades, credits and work. Students with active accounts can see their class on the next refresh. A first reading decision can come before the lessons.
- **One student** — An administrator can open **Student access → Assign courses**, check multiple classes and confirm once. This also works before inviting the student. Invitations and restoring paused accounts require their own actions.
- **New to a teacher** — Teachers can add students already on one of their rosters. For another student, enter their full name under **Need a student who isn’t listed?**. The counter in **Enrollment requests** updates on opening My classes or Gradebook. An administrator verifies the teacher, class, student and grade before approving, or declines the request. Teachers can withdraw a pending request. No email is sent. Membership grants access to the student’s wider school records.
- **Exceptions** — Use Gradebook → Manage roster to set transcript credits and graduation requirements or correct a missing grade year. Classes with finalized grades or inactive teachers need administrator review. Student accounts, class rosters and lesson availability are separate.

Apply the class enrollment migration after classroom access, communications and the 44-part study release, before the website controls. Run the production audit and check **Class enrollment and administrator requests**. Run both `node tests/study/enrollment.mjs` and `node tests/study/enrollment-ui.mjs` with the disposable test dependencies below. No test uses live accounts.

## Mentoring

Start in **My classes → Open Mentoring** or the **Mentoring** tab. Each entry refers to one student in one class you manage. A student can have different next steps in different classes. The default list includes everyone, including students with no recorded evidence. Pick a class for a shorter list. Refresh to see new activity.

1. **Needs a response** brings together requests, due follow-ups, decisions about first readings, open assessment actions and submitted lessons. Choose a student to open the actual work. **Follow-ups** includes future dates. **Questions & growth** shows students who want to explore or show something, and the latest evidence of independent work, transfer or initiative. These views overlap.
2. Ask the student to show what changed, what they tried without help and what they want to try next. Open **WWK work & evidence** for the academic record or **Review pace** to change a release deliberately. Never infer understanding from a completed part, a quick response or a quiet student.
3. Record one specific observation and a next step you agreed on, then choose a follow-up date. Confirm the exact message before sharing. Teachers and administrators who manage this class can read the observation, purpose, date and message. The student sees only the shared step in **Today** and the course on refresh. No mark, mastery decision or lesson release follows automatically.
4. In **My courses → [class] → Talk with my teacher**, students can request help, show work or ask to explore a question. They may include up to 240 characters. Only the confirmed request and those words are sent. The private study plan, notebook and journal are never attached. A student can have one open request per enrollment. Separate assessment help stays in the assessment inbox and appears in Mentoring.
5. After speaking, **We talked in person** clears the current request. Sharing a step also clears it. **Close follow-up** clears the staff note and shared step and leaves any newer request alone. A stale tab must refresh. Copy any unsaved draft first. The reminder is for the teacher and uses the school’s Central date. No email or text goes out.

### Study library

In **New class**, choose **Roster only** for a class without WWK lessons. In **Study library** write an opening, directions that leave room for choice, and evidence to bring back. Save once, select a class and a study, and optionally paste its assignment link from Google Classroom. Assign it separately to each class. The link opens Classroom with its own access controls. It does not create, synchronize or grade a Google assignment.

One study can be current per roster-only class. Removing or replacing the assignment leaves the study and other classes intact. Remove it before releasing WWK. Paused WWK courses retain their curriculum. Use a new title for a revised edition. Teachers can select their own saved studies and administrators can select all. This first version collects work in person or through Classroom. The interactive WWK reader and assessments remain specialized.

### Mentoring release and storage

- Check migration history first. Apply the [class enrollment migration](../../supabase/migrations/20270101001357_portal_class_enrollment.sql) if missing. Apply [mentoring and first reading](../../supabase/migrations/20270101005142_mentoring_and_first_reading.sql) after the enrollment, 44-part, assessment, pacing and study plan changes. Test in isolation first. The migration rejects unexpected procedure definitions and runs in a transaction. Stop on a mismatch. Never overwrite a newer school procedure with an older one.
- Coordinate the database and website release. Check **Mentoring and first reading** and all prerequisites in the production verifier. Refresh the student and staff clients. A client without mentoring controls cannot resolve a waiting first step. For rollback retain the database and serve a matched client that handles entry decisions. Plan the release outside lessons so no one is left waiting.
- Each enrollment has at most one current request and commitment row. Closing clears its contents and preserves a revision number. There is no mentoring event log. The optional request is capped at 240 characters, the staff observation at 300 and the shared step at 240. There is at most one direct-start flag per enrollment. Each guide holds up to 3,820 characters once plus a class reference and optional link. Reuse a private quiz set by reference. The existing assessment system retains released prompts and submission history per student. Database overhead, indexes and backups still count toward storage.
- Test with fictional accounts only. Check both entry routes, a returning student, the student projection of a follow-up, a stale teacher tab, a second teacher, two classes sharing one guide, and two classes sharing quiz forms. Verify that all new grades remain blank.

## Staff walkthrough

1. Open **My classes** and leave **My practice** selected. Choose **Open as a student**. Use My courses, then Words Worth Keeping, to open the investigation list. Staff can work through parts 1–8 in sequence and try parts 9–44 in any order. Open the teaching guide in My classes for the design questions, timing estimates and evidence for these parts. **Save & exit** shows where work is saved. Check the practice banner before closing the tab.
2. **Return to teaching** and select **View report** below **Learning reports**. A checked answer is visible before turn-in. Draft wording and Book of Remembrance entries stay out of the teacher view. Practice belongs to this staff account and requires no student record.
3. In **My classes**, choose **New class** or **Add students**. Check the term and teacher. For an existing class, use **Update parts** to open or pause lessons separately. A limit of zero hides the work and preserves it.
4. An administrator checks the name and the individual address in **Student access** and confirms an invitation. An invitation is a real email. A student follows the invitation, sets a password and signs in here. Adult accounts are separate. **Pause access** prevents further access to the student's recorded work.
5. Open a report to review a submission. Practice earns full credit on correction. First checks and later recall are evidence. Teachers read the explanations and decide on separate academic and participation marks. **Send review** records them in this portal. **Return for revision** requires written guidance. There is no automatic post to an official gradebook or Classroom.

## Shared lessons and individual pacing

The gradebook owns class membership. Words Worth Keeping has one set of lessons and answer rules for every term. A class chooses a release limit. Each student's answers, notes and reviews stay with the enrollment where the work happened.

### Set up a class

1. Choose **Add students** in Gradebook or My classes. Select a grade and **Select shown**, then adjust individual names. Review the selection before saving. Already enrolled students stay checked and disabled. Ask an administrator to correct any missing grade first.
2. Group enrollment uses each student's grade on record. It assigns zero credits and no graduation requirement. Set those separately with **Edit enrollment** as needed. It sends no invitation and makes no Google Classroom change. Students can open the assigned material after sign-in, subject to the first reading decision and their release limit.
3. In **My classes**, choose the course, check the term and select the last part to make available. Use **Update parts**. Repeat for another class using the same material. Use **Student access** separately for account invitations.
4. In **Individual pacing**, select one or more students. Check their next step and previous work before setting their limit. A personal limit stays fixed when the class moves on. **Follow the class** removes that setting. The preview identifies students whose later work would be hidden. No saved work is deleted by a release change.
5. Choose **Hide all parts** to pause everyone in a class. Personal limits resume when the class reopens. A student should save before an access change and reload the portal afterward. If a save is denied, copy any unsaved writing before reloading.
6. **Waiting for review** shows submitted parts in your classes. Choose a class to open the first pending submission. The count refreshes when My classes reloads. This is an in-portal indicator only. Changing a limit never marks mastery, bypasses prior parts or posts a grade.

New terms can use the same curriculum. A new enrollment starts with its own record. This release does not transfer prior work, recognize prior credit or merge sections automatically.

### Release checks

- Prerequisites include the existing gradebook with administrator-only roster writes (`supabase_classroom_access.sql`), the 44-part student release and the concise explanations update. Verify the earlier installation first.
- Install [the assessment schema](../../supabase/migrations/20261231173358_wwk_assessments.sql) after concise explanations if missing. This creates no assignments and activates no classes. Check the migration history before installing it. The schema creation runs once.
- Test [the pacing update](../../supabase/migrations/20261231224630_wwk_individual_pacing.sql) in an isolated database before applying it to the school project. The update accepts the tested prior study procedure or its identical replay. If the check fails, compare the installed procedure and reconcile changes before continuing.
- Apply the migration before deploying the website files. Run `scripts/verify-production.sql`. Check **Gradebook roster administration**, **Student Portal permissions**, **WWK individual pacing**, **WWK concise explanations** and **Private word journal**. Confirm the administrator-only roster policy. Follow [the release checklist](../../RELEASES.md) and verify the website revision.
- Use fictional identities to check two sections. Open Part 8 for one section, Part 3 for the other and Part 12 for one student. Check class, student and teacher views, then pause and reopen the first section. Verify revisions and private notes. Rate the work separately.
- For rollback, record active exceptions with the authorized teacher and use **Follow the class** first. Restore the prior website files and keep the database and work intact. Older clients cannot change class limits with outstanding exceptions.
- Storage grows by one revision number per class release, one small row per active individual release and an index of submitted work. No curriculum text, media or copies of student submissions are added by the pacing feature.

## Today and My notebook

Students can go straight to their next open lesson. If a teacher returns work, the revision and teacher feedback take priority on Today. A personal plan is optional. It stays in place until the student changes or closes it.

1. Choose **Make a plan**. Pick an open lesson, a saved question or a goal of your own. Name something you want to be able to do, one way to try it and when you will start.
2. Inside a lesson, choose **Keep a question**. Saving leaves the investigation open. A question remembers its class and part. The link returns to the usual saved place in that part. A linked plan also appears under **My plan for this lesson**.
3. Use **Look back** to compare the goal and planned step with what you can explain now. You can keep working, try a different step, set the goal aside or decide you reached it. A check-in never changes assignments, grades, teacher reviews or release limits.
4. Open **My notebook** from Today or My work. Edit a question, choose it as a focus or download your questions as plain text to a private device. **Bring to council** shows one chosen question on screen. It sends nothing. Return to the notebook after you finish sharing your screen.
5. The student keeps up to 20 questions and the five most recent check-ins. The next check-in replaces the oldest. Questions stay until the student removes them. A question in the active plan must be detached or the plan closed before removal. **Clear history** clears check-ins only.

### Access, storage and release

- A confirmed, enabled student login accesses a notebook through the school procedure. The login determines the student. Class membership controls lesson links. Questions stay with the student across terms. Pausing a course hides its links while keeping the student's writing. Pausing a login blocks notebook access.
- Student writing in this feature is excluded from staff practice, teacher reports and family views. Database operators with privileged access can still read records. A question download is a separate file under the student's control. Deleting the student record cascades to the notebook. Follow school retention and backup procedures.
- Opening an empty notebook writes nothing. The first save creates one row per student. The combined database limits for the current goal, questions and recent check-ins are 56 KiB of serialized JSON per student. At 500 full notebooks this is about 27.3 MiB of text. Physical usage depends on compression, row versions, indexes and backups. Check actual hosting usage separately. There are no file uploads, copied lessons, keystroke logs or background notebook writes.
- Test [the notebook migration](../../supabase/migrations/20261231231123_student_study_plans.sql) after individual pacing. Apply migrations in order to the verified school project. The migration checks the installed school procedure before updating it. Its own replay is safe. Stop on a mismatch and compare the procedure before continuing. Never reinstall an earlier version over a later one.
- Next apply [the assessment pacing update](../../supabase/migrations/20261231232425_wwk_assessment_pacing.sql). It brings the teacher inbox, student invitations and assessment actions under the same limits as lessons. Applying it leaves grades and existing work intact. A class pause takes priority over every individual limit.
- Check **Student study plans**, **WWK assessment inbox and gradebook**, **WWK assessment pacing** and the preceding release checks in `scripts/verify-production.sql`. Deploy the matching student assets and verify the website revision. Older databases omit the notebook controls. To withdraw this feature, revert its website assets while retaining the database and student records.
- Test using fictional accounts in an isolated environment. Save an answer and a question together, reopen the lesson, and compare two student logins. Return a submission for revision. Confirm the personal plan survives without granting new lessons. Pause a class with a notebook open, then follow its previous link. Check that a teacher cannot retrieve the notebook. Simulate a second tab saving before the first one and confirm the first draft stays available to copy.
- The Google Classroom shortcut opens Classroom. This release does not import its assignments or write grades there.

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
node tests/study/wwk-pacing.mjs
node tests/study/wwk-portal.mjs
node tests/study/wwk-alert.mjs
node tests/study/wwk-family.mjs
node tests/study/assets.mjs
node tests/study/languages.mjs
node tests/study/invitations.mjs
node tests/study/dbcheck.mjs
node tests/study/pacing.mjs
node tests/study/plan.mjs
node tests/study/entrance.mjs
node tests/study/lesson-review.mjs
node tests/study/roster.mjs
node tests/study/mentoring.mjs
node tests/study/words.mjs
node tests/study/integration.mjs
node tests/study/workshop.mjs
node tests/study/preview.mjs
~~~

The browser client is the Supabase JS 2.121.0 UMD distribution with its MIT license. Local fonts are accompanied by the corresponding font licenses. To withdraw the web release, revert the website commit and remove its navigation links, keeping the database intact. Pause any active student links before withdrawal.
