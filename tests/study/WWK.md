# Words Worth Keeping · Assessment pilot through Unit 11

## Boundaries

Install the database change before the portal assets. The migration creates isolated assessment tables, privilege checks and the task catalog. It creates no classes, assignments, student activity or deliveries. Keep the private teacher import, student answers and all authenticated exports out of Git and public assets.

1. In Student Portal → My classes, release Words Worth Keeping lessons for an enrolled gradebook course. A zero release pauses access. Staff practice is excluded.
2. Open Assessment inbox → Classes & setup → the course. Enable assessments only for the intended class. Use the fictional review for rehearsal. The staff or gradebook shortcut opens the Student Portal, which may require its own sign-in.
3. Use printed forms or import the private Words-Worth-Keeping-Teacher-Import.json once per class before releasing quizzes. It contains the keys. Only the released form is projected to the learner. Never place the import in a student folder. Use the teacher packets to evaluate equivalence, access and speech.
4. Gradebook setup is a separate decision for an **empty, dedicated and unfinalized** WWK course. It sets weighted categories, disables automatic zeros, preserves the letter scale and creates 30 blank assignments for all enrollees. It refuses to relabel an existing assignment. Keep an existing gradebook on manual entry. If you handle a mark yourself, acknowledge it in the inbox. Acknowledgment writes no grade.
5. Invite a learner to a dated first reading before modeling. Follow the end-of-unit reminders. Release only one supervised quiz form, repair with other material and reserve the alternate. Two valid attempts average to one mark. For invalid attempts use Exclude, then a fresh form. If neither can be used, arrange a comparable paper check. An interrupted task can stay open.
6. At Units 4 and 8 release the investigation after the quiz, then use a different piece for the Unit 8 conversation. Unit 11 remains a separate fieldbook. A learner can submit the Part 48 label and evidence here or show it offline. Do not request a whole notebook. Record a participation reduction only after the documented support and follow-up.
7. Save review sends feedback to the learner. Separate posting confirms a single actual score. The database recomputes the score and validates enrollment, teacher scope, category weights, assignments, stale versions, manual changes and finalization. The normal gradebook family visibility and alert settings apply. No mastery notes or assessment responses go to Gradebook. A running average is provisional.
8. Record a specific first move, example, chosen tool, cue and next step. The student sees academic evidence. Initiative observations are staff-only and voluntary. A new unprompted success in a different context after seven days may establish transfer. A later miss starts another repair and fresh check. Dates use the school's Central time, with next day as the first reminder, followed by days 7, 21 and 56. Use the next attended meeting. A reminder cannot lower a grade.

## Notifications

A visible staff home or Gradebook shows the current number of actions. The Student Portal shows the count in My classes. Recheck on opening the page, on return to a visible tab and every 90 seconds while visible. Refresh the inbox to load changed items. Requests for help and submissions come first. Clearing a task requires a decision or a manual acknowledgment. This feature sends no teacher email, text or device push. It does not replace family notification preferences.

## Verification and rollback

From the repository root, follow tests/study/README.md for the disposable database and browser dependencies. Run tests/study/wwk.mjs, tests/study/wwk-portal.mjs, tests/study/wwk-alert.mjs and tests/study/wwk-family.mjs with Node. Fixtures use fictional learners and no external delivery. Verify the WWK row in scripts/verify-production.sql after deployment and confirm the production website workflow. Avoid production test marks. If the controls need to be withdrawn, roll back the frontend commit. Keep assessment records and gradebook history intact.
