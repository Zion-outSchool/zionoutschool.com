# Zion AI Workroom

Administrators open **Portal Administration → AI Workroom** after signing in to the school portal. Enter the shared Workroom password to unlock the dashboard for one hour in the current tab. **Lock Workroom** ends that unlock early. Every Workroom API request checks the active administrator account, the live portal session, and the Workroom unlock. Assignments, documents, reference materials, and approvals are shared among unlocked administrators.

## Deployment

1. Apply [supabase_ai_workroom.sql](supabase_ai_workroom.sql) after the portal accounts schema, then apply [supabase_ai_workroom_queue.sql](supabase_ai_workroom_queue.sql) for cancellation and automatic retries. Apply [supabase_ai_workroom_attachments.sql](supabase_ai_workroom_attachments.sql) before deploying the multi-attachment Edge Function. Approve the two draft reference checklists after reviewing the wording.
2. Add the following values through Supabase Edge Function Secrets. Keep the secondary password distinct from portal account passwords and share it with authorized administrators through the school's password manager. Changing the Workroom password invalidates existing unlocks.

   | Secret | Value |
   | --- | --- |
   | `WORKROOM_PASSWORD` | A randomly generated Workroom passphrase, at least 16 characters |
   | `GROQ_API_KEY` | Groq API key for the school's Workroom |
   | `WORKROOM_GROQ_MODEL` | Optional model override. The default is `openai/gpt-oss-20b` |
   | `WORKROOM_WORKER_SECRET` | Separate random worker credential of at least 24 characters |
   | `WORKROOM_BRAVE_SEARCH_KEY` | Optional Brave Search API key for public research queries |
   | `PORTAL_SITE_URL` | Optional additional portal origin for local or staging access. Leave unset for `https://zionoutschool.com`, `https://www.zionoutschool.com`, or `https://dev.zionoutschool.com`. |

3. From this checkout, sign in using `supabase login` with a Supabase account that can deploy functions. With Supabase CLI v3, deploy just the Workroom function using `supabase functions deploy ai-workroom --remote=zwoivkqmnriwtokpbmdo --use-api`. This checkout's [Supabase config](supabase/config.toml) lets the function verify portal access tokens with Supabase Auth and authenticate scheduled requests with the separate worker credential.
4. In Supabase Vault, create `zion_workroom_worker_url` with the full function URL, ending in `/functions/v1/ai-workroom/worker`. Create `zion_workroom_worker_secret` with the same value as the Edge Function's `WORKROOM_WORKER_SECRET`. Run [supabase_ai_workroom_schedule.sql](supabase_ai_workroom_schedule.sql) to call the worker every minute. The worker saves intermediate results and resumes queued jobs after the browser closes. Recurrences use 24-hour or seven-day intervals from the original run time.
5. Publish the website through the existing site deployment. Verify that family, teacher, and staff accounts cannot unlock or read the Workroom. With a test administrator, approve a fictional reference, submit a fictional family inquiry, and close the browser. Reopen the assignment, verify its sources and handoffs, then edit and approve the saved version.

## Assignments and source materials

A Workroom approval records the approving account, time, and exact draft version. Sending messages, publishing site changes, spending, and modifying official records are separate staff actions.

Open an assignment in history to cancel it while it is queued or running. Cancellation keeps the Workroom record and stops further processing. Deleting an assignment permanently removes its attachments, drafts, and approvals. For temporary Groq errors, the worker resumes from the last saved step after the retry time shown in the assignment.

The worker loads Zion’s shared instructions and the selected assistant’s role instructions from [prompts.ts](supabase/functions/ai-workroom/prompts.ts). The campaign workflow includes the Social Media Specialist. Assistants receive the same assignment ID, relevant source excerpts, and earlier handoffs. The Reviewer can request one targeted revision and recheck. In a family assignment, Enrollment writes one reply and the Reviewer receives the original assignment, sources, and the actual reply. Select the optional Records and Policy checkbox if approved guidance or a template needs to be retrieved. When the Reviewer finds a fixable issue, Enrollment revises once and the Reviewer rechecks. The Workroom withholds a draft from approval when the recheck still finds material issues. The saved deliverable is editable, and the internal handoffs are available under Assistant contributions.

Select up to 10 PDFs, DOCX files, or supported text files in the assignment form. The files may total up to 3 MB and 32,000 extracted characters. Each PDF needs selectable text and may contain up to 40 pages. Redact material before upload. Groq receives the assignment, each attachment’s extracted text labeled [A1], [A2], and so on, and excerpts from relevant references that are approved, effective, and marked for AI use. Open Original assignment in history to download the original files. Only the optional public search query goes to Brave Search. Public search results include URLs and search excerpts for staff verification.

To export a website file proposal, attach one current top-level HTML, CSS, or JS file along with any supporting documents. The Workroom can preview the HTML markup in isolation. Use the local checkout for full styling, form behavior, links, and mobile checks. After approving the draft, export the file proposal and run the branch helper from the site checkout:

```sh
node scripts/workroom-website-branch.mjs /path/to/zion-website-proposal.json
```

The helper checks the attachment against the tracked base file and creates a separate branch and working directory. Open that directory in VS Code to inspect the diff and run the site's usual checks before publishing.

## Provider references

- [Supabase Edge Function authentication](https://supabase.com/docs/guides/functions/auth)
- [Supabase scheduled Edge Functions](https://supabase.com/docs/guides/functions/schedule-functions)
- [Groq supported models](https://console.groq.com/docs/models)
- [Brave Search API](https://api-dashboard.search.brave.com/api-reference/web/search/get)
