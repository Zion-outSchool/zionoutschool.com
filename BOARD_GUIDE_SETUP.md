# Board Guide proposal-review pilot

The Family Portal displays Board Guide after a verified portal user accepts a School Board invitation. The separate designation leaves the account’s portal role and household permissions in place. Portal Administration can manage Board Access. An administrator also needs a Board designation to open the reader or see Board records.

## Run in an isolated environment

1. Start or use a disposable Supabase project with the portal accounts schema and its `current_portal_role()` function. Apply [supabase_board_guide.sql](supabase_board_guide.sql), then [supabase_board_document_fidelity.sql](supabase_board_document_fidelity.sql). These migrations create the Board permissions, source hierarchy, private PDFs, questions, concerns, and access history.
2. Generate the private proposal import outside the public checkout and run it in the test project's SQL Editor or PostgreSQL connection. The import verifies the review excerpts against every page, uses the source PDF's shaded panels to classify reader guides, and checks every printed TOC destination against the actual body headings and page order. It stores whole paragraphs with stable source positions. The PDF verification requires `pypdf` and `pdfplumber`.

   ```sh
   python3 scripts/prepare-board-proposal.py /path/to/Zion_Groq_Bylaws_Review_Package.zip /path/to/private/proposal.sql \
     --pdf /path/to/Zion_School_Bylaws.pdf
   ```

   Upload the original PDF, without resaving or converting it, to the test project's private `board-source-pdfs` bucket at `school-bylaws/<PDF SHA-256>.pdf`, using the SHA-256 printed by the importer. The reader downloads from Storage using the member's session and verifies that digest before offering the file. Keep the PDF and generated SQL out of Git.

3. Serve the website with the test project's URL and publishable key in the test copy of `supabase-portal.js`. Serve the `board-guide` function against that same project. Start with [the environment example](supabase/functions/board-guide/.env.example). `BOARD_MODEL_MODE=mock` creates deterministic, labeled replies. Use `groq` only after authorizing the materials for provider use and adding `GROQ_API_KEY` as a server secret. The default, `disabled`, leaves the reader and concerns available.
4. Apply [supabase_board_onboarding.sql](supabase_board_onboarding.sql) and deploy the `board-onboarding` function with the settings in `supabase/config.toml`. Use a fictional invitee and test mail. Create a named invitation in **Board Access**. An invitee uses the same Board link to sign in with their existing account or request a verification code, choose a password and accept directly on the invitation page. The code is sent only when the invitee requests it. The function uses the existing Cloudflare sender settings below.
5. To enable the optional email button after the owner approves delivery, set `BOARD_INVITATION_EMAIL_ENABLED=true` and configure the existing `COMMUNICATION_CLOUDFLARE_ACCOUNT`, `COMMUNICATION_CLOUDFLARE_TOKEN`, and `COMMUNICATION_FROM` secrets for the Board Edge Function. Set `PORTAL_SITE_URL` to the intended portal origin. The UI reports whether the service accepted the request, rejected it, did not confirm it, or was disabled. The link is still available after a failed attempt.
6. Run [the Postgres authorization tests](tests/board-guide.test.sql) and `deno test --allow-env tests/board-guide.test.ts tests/board-guide-edge.test.ts`. Test the reader, citation anchors, concern preview, role revocation, and the PDF page numbering against the accompanying excerpts.

## Pilot limits and release checks

- The reader includes all 33 pages of the School PDF and its independent Part, section and subsection nodes. Each citation opens the same version and paragraph/page. The source is registered as a proposal-review copy. Its blank adoption record does not establish adoption or nonadoption. The Articles and Schedule A, separate Network bylaws, and the other explanatory documents are identified as unavailable dependencies. Register any verified copy as a distinct source, preserving its true status.
- The supplied Bylaws in brief PDF is registered separately as an explanatory source. The reader opens it from **Read the TLDR**. Broad synopsis requests retrieve only bounded TLDR excerpts. Questions naming a section, part, selection, or specific rule use the governing source instead. Prepare the private import with `python3 scripts/prepare-board-summary.py /path/to/Zion_Bylaws_TLDR.pdf /path/to/private/tldr.sql --school-version <matched-source-version>`. Upload the original PDF to the hash-based private path printed by the import.
- The school is the only enabled scope. Invitation email uses the existing Cloudflare delivery credentials and starts disabled. The in-portal custodian upload and verification workflow, formal assignments and verified resolutions are pending. Concern replies, author corrections, status notes and the visible open-concern export are available. Closing a concern is an administrative tracking action.
- Review answer quality with synthetic or explicitly approved sample questions before enabling Groq. Every accepted citation is an exact quote from the supplied review material. Citation matching checks provenance and location. Human reviewers still need to check the answer’s reasoning.
- Before production, confirm real members and scope with the owner, verify backup and restore in the configured Supabase environment, test mail, and approve any transfer of proposal text or questions to the model. Existing private records retain their own access rules. Expired invitations can be replaced from Board Access.

## Local verification

- The complete source import contains 56 passages across all 33 PDF pages. The comparison verified wording and punctuation on every page and checked the order of the 37 contents entries.
- SQL tests covered designation-only reads, invitation expiry and replay, verified-email binding, rate limiting, concern ACLs, and revocation without changing the portal role.
- The Edge Function test used a caller-scoped Supabase mock and a deterministic reply. The browser smoke test used fictional passages and accounts for navigation, submission context, citations, concern preview, and revocation. Outgoing invitation email and production sign-in were outside the local runs.
- Restoring a synthetic PostgreSQL backup preserved the proposal row and denied anonymous reads.

## Answer evaluation

The evaluation uses a fictional 21-passage proposal and exercises the real Edge Function with mocked Supabase calls. The suite scores retrieval, answer facts, and citation guardrails separately where possible. Cases with injected provider replies test the guardrails and do not count as live model answers.

```sh
deno run --allow-env scripts/evaluate-board-guide.ts
```

To call Groq with the same fictional cases, set `GROQ_API_KEY` in the environment and run:

```sh
deno run --allow-env --allow-net=api.groq.com scripts/evaluate-board-guide.ts --live --verbose
```

Use `--cases=01,09,21` to rerun a subset. Keep the real proposal, Board questions, accounts, and credentials outside the evaluation fixtures.

On December 1, 2026, the expanded run received live GPT-OSS 20B replies to 24 distinct fictional prompts. The full regression passed 28 of 30 checks. Both incomplete quorum answers passed a targeted live rerun after the prompt was revised. All 30 local fixture cases and eight offline retrieval probes against the supplied review copy passed. The temporary relay was removed after testing.

## Rollback

Keep the database and audit history. Disable model calls by setting `BOARD_MODEL_MODE=disabled`. Revoke active Board designations and pending invitations from Board Access if the workspace needs to close. Revert the public entry points and function deployment through the release process after deciding how the existing private records will be retained.

Reference documentation checked December 1, 2026. [Supabase user-authorized Edge Functions](https://supabase.com/docs/guides/functions/auth) and [Groq structured outputs](https://console.groq.com/docs/structured-outputs).
