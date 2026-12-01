import assert from "node:assert/strict";
import { readFamilyResult } from "../supabase/functions/ai-workroom/family-workflow.ts";
import {
  rolePrompts,
  sharedGuidance,
  sharedPrompt,
} from "../supabase/functions/ai-workroom/prompts.ts";
import { processJob } from "../supabase/functions/ai-workroom/worker.ts";
import {
  assignmentStages,
  type Role,
  workflows,
} from "../supabase/functions/ai-workroom/workflows.ts";

Deno.test("campaign routes to Social Media, revises once, and saves the package apart from internal handoffs", async () => {
  const id = "c2a84c82-6d63-4ccc-af24-8ec3157e6d0e";
  const job = {
    id,
    lease: "fixture-lease",
    title: "Fictional midyear enrollment campaign",
    assignment:
      "Prepare a zero-spend Facebook post and a short video. Funding eligibility and student media permissions are unconfirmed.",
    workflow: "coordinated",
    sources: null,
    attachments: [
      { name: "campaign-notes.txt", text: "The school may accept inquiries." },
      { name: "index.html", text: "<p>Sample enrollment copy.</p>" },
    ],
    contributions: [],
  };
  const calls: Role[] = [
    "chief",
    "enrollment",
    "records",
    "marketing",
    "social",
    "website",
    "reviewer",
    "social",
    "reviewer",
    "chief",
  ];
  const patches: Array<
    {
      stages?: Role[];
      status?: string;
      failure?: string;
      sources?: Array<{ id: string; title: string; excerpt: string }>;
      contributions?: Array<{ revisionRequested?: boolean }>;
    }
  > = [];
  let storedDraft: string | undefined;
  let callIndex = 0;
  const originalFetch = globalThis.fetch;
  const originalKey = Deno.env.get("GROQ_API_KEY");
  Deno.env.set("GROQ_API_KEY", "mock-workroom-key");

  try {
    globalThis.fetch = async (url, request) => {
      assert.equal(url, "https://api.groq.com/openai/v1/chat/completions");
      const input = JSON.parse(request?.body as string);
      const role = calls[callIndex++];
      const [system, detail] = input.messages;
      assert.ok(
        system.content.startsWith(sharedPrompt + "\n\n" + rolePrompts[role]),
      );
      const context = JSON.parse(detail.content);
      assert.equal(context.assignmentId, id);
      assert.equal(context.assignment, job.assignment);
      assert.deepEqual(
        context.sources,
        job.attachments.map(({ name, text }, index) => ({
          id: `A${index + 1}`,
          title: name,
          excerpt: text,
        })),
      );
      if (role === "website" || callIndex === calls.length) {
        assert.match(system.content, /replacement file for attachment A2/);
      }
      if (callIndex === 1) {
        assert.ok(
          context.workflows.some(([key, label]: string[]) =>
            key === "other" && label === "Other"
          ),
        );
      }
      if (callIndex > 2) assert.ok(context.handoffs.length > 0);

      let output = "campaign";
      if (role === "reviewer") {
        if (callIndex === 9) {
          assert.match(system.content, /used its one revision/);
        }
        output =
          "Confirm funding language.\n\n## Internal handoff\nStatus: needs_revision\nRevision owner: social";
      } else if (callIndex === calls.length) {
        output =
          "Fictional campaign package\n\n## Internal handoff\nStatus: needs_staff_decision";
      } else if (callIndex > 1) {
        if (role === "social" && callIndex === 8) {
          assert.match(system.content, /Revise your earlier deliverable/);
        }
        output =
          "Fictional contribution\n\n## Internal handoff\nStatus: ready_for_review";
      }
      return Response.json({ choices: [{ message: { content: output } }] });
    };

    const server = {
      rpc(name: string, values: { p_draft?: string } = {}) {
        if (name === "workroom_claim_job") {
          return { maybeSingle: async () => ({ data: job }) };
        }
        if (name === "workroom_select_references") return { data: [] };
        assert.equal(name, "workroom_complete_job");
        storedDraft = values.p_draft;
        return { error: null };
      },
      from(table: string) {
        assert.equal(table, "workroom_jobs");
        const query = {
          update: (values: typeof patches[number]) => {
            patches.push(structuredClone(values));
            return query;
          },
          eq: () => query,
          select: () => query,
          maybeSingle: async () => ({ data: { id } }),
        };
        return query;
      },
    };

    await processJob(server as unknown as Parameters<typeof processJob>[0]);
    assert.equal(
      patches.find((patch) => patch.status === "failed")?.failure,
      undefined,
    );
    assert.equal(callIndex, calls.length);
    assert.deepEqual(patches[0].sources?.map((source) => source.id), ["A1", "A2"]);
    assert.deepEqual(
      patches.filter((patch) => patch.stages).at(-1)?.stages,
      calls.slice(1),
    );
    assert.equal(
      patches.at(-1)?.contributions?.filter((step) => step.revisionRequested)
        .length,
      1,
    );
    assert.equal(storedDraft, "Fictional campaign package");
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) Deno.env.delete("GROQ_API_KEY");
    else Deno.env.set("GROQ_API_KEY", originalKey);
  }
});

Deno.test("an older assignment retains the expected handoff order", () => {
  assert.deepEqual(assignmentStages("family", true, false), [
    "enrollment",
    "reviewer",
  ]);
  assert.deepEqual(assignmentStages("family", false, false), [
    "enrollment",
    "reviewer",
  ]);
  assert.deepEqual(assignmentStages("family", false, false, true), [
    "records",
    "enrollment",
    "reviewer",
  ]);
  assert.ok(assignmentStages("campaign", false, true).includes("research"));
});

Deno.test("Other is selectable and uses the general drafting and review workflow", () => {
  assert.equal(workflows.other.label, "Other");
  assert.deepEqual(assignmentStages("other", false, false), [
    "chief",
    "drafter",
    "reviewer",
  ]);
});

Deno.test("Groq throttling preserves progress and schedules a retry, while oversized jobs explain the limit", async () => {
  const originalFetch = globalThis.fetch;
  const originalKey = Deno.env.get("GROQ_API_KEY");
  Deno.env.set("GROQ_API_KEY", "mock-workroom-key");
  try {
    for (const status of [429, 413]) {
      const contributions = [{
        role: "drafter",
        text: "Fictional first draft",
      }];
      const job = {
        id: "retry-fixture",
        lease: "retry-lease",
        title: "Fictional document",
        workflow: "other",
        assignment: "Review a sample draft",
        sources: [],
        stages: ["drafter", "reviewer"],
        contributions,
        attempts: 2,
      };
      const updates: Array<
        {
          status?: string;
          failure?: string;
          available_at?: string;
          lease?: string | null;
        }
      > = [];
      const server = {
        rpc(name: string) {
          assert.equal(name, "workroom_claim_job");
          return { maybeSingle: async () => ({ data: job }) };
        },
        from(table: string) {
          assert.equal(table, "workroom_jobs");
          const query = {
            update: (values: typeof updates[number]) => {
              updates.push(values);
              return query;
            },
            eq: () => query,
            select: () => query,
            maybeSingle: async () => ({ data: { id: job.id } }),
          };
          return query;
        },
      };
      globalThis.fetch = async () =>
        Response.json(
          {
            error: {
              message: "Limit 8000, Requested 9000. Private sample detail.",
            },
          },
          { status, headers: { "retry-after": "120" } },
        );
      const startedAt = Date.now();
      await processJob(server as unknown as Parameters<typeof processJob>[0]);
      assert.equal(updates.length, 1);
      assert.equal(updates[0].lease, null);
      assert.doesNotMatch(updates[0].failure!, /Private sample/);
      assert.deepEqual(contributions, [{
        role: "drafter",
        text: "Fictional first draft",
      }]);
      if (status === 429) {
        assert.equal(updates[0].status, "queued");
        assert.ok(Date.parse(updates[0].available_at!) >= startedAt + 120_000);
        assert.match(updates[0].failure!, /retry automatically/);
      } else {
        assert.equal(updates[0].status, "failed");
        assert.match(updates[0].failure!, /shorter excerpt/);
      }
    }
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) Deno.env.delete("GROQ_API_KEY");
    else Deno.env.set("GROQ_API_KEY", originalKey);
  }
});

Deno.test("family workflow isolates Records and Reviewer, revises Enrollment's email once, and withholds failed or mislabeled reviews", async () => {
  const assignment =
    "A family asks to visit. Tuesday and Thursday might work. Time and music need checking. Ask how many children would visit and what grades they are in.";
  const originalEmail =
    "We'd love to welcome you! Once we hear from you, we’ll lock in the slot. You can chat with other parents, and we’ll send an itinerary. How many children would visit, and what grades are they in? If the timing works, you may be able to join music.";
  const corrections = [
    {
      quote: "we’ll lock in the slot",
      support: "No time has been confirmed.",
      correction: "Ask which day may work, then check with staff.",
    },
    {
      quote: "chat with other parents",
      support: "Parent availability was not supplied.",
      correction: "Remove the promise.",
    },
    {
      quote: "we’ll send an itinerary",
      support: "No itinerary was agreed.",
      correction: "Remove the promise.",
    },
  ];
  const revisedEmail =
    "We'd love to welcome you! Would Tuesday or Thursday work for your family? How many children would visit, and what grades are they in? If the timing works, you may be able to join music.";
  const staffChecks = [
    "Confirm the exact visit time.",
    "Check whether music fits.",
  ];
  const brokenModes = [
    "passes_after_revision",
    "mislabeled",
    "unresolved_after_revision",
  ] as const;
  const originalFetch = globalThis.fetch;
  const originalKey = Deno.env.get("GROQ_API_KEY");
  Deno.env.set("GROQ_API_KEY", "mock-workroom-key");
  try {
    for (const mode of brokenModes) {
      const includeRecords = mode === "passes_after_revision";
      const contributions: Array<{ role: Role; text: string }> = [];
      const job = {
        id: "example-family-visit",
        lease: "example-lease",
        title: "Fictional visit request",
        assignment,
        workflow: "family",
        sources: [],
        ...(includeRecords
          ? { stages: assignmentStages("family", false, false, true) }
          : {}),
        contributions,
        attempts: 0,
      };
      const calls: Role[] = [
        ...(includeRecords ? ["records" as const] : []),
        "enrollment",
        "reviewer",
        ...(mode === "mislabeled"
          ? []
          : ["enrollment" as const, "reviewer" as const]),
      ];
      let callIndex = 0;
      let enrollmentCalls = 0;
      let reviewerCalls = 0;
      let draft: string | undefined;
      let failure: string | undefined;
      const server = {
        rpc(name: string, value: { p_draft?: string } = {}) {
          if (name === "workroom_claim_job") {
            return { maybeSingle: async () => ({ data: job }) };
          }
          assert.equal(name, "workroom_complete_job");
          draft = value.p_draft;
          return { error: null };
        },
        from() {
          const query = {
            update: (value: { failure?: string }) => {
              if (value.failure) failure = value.failure;
              return query;
            },
            eq: () => query,
            select: () => query,
            maybeSingle: async () => ({ data: { id: job.id } }),
          };
          return query;
        },
      };
      globalThis.fetch = async (_url, request) => {
        const role = calls[callIndex++];
        const payload = JSON.parse(request?.body as string);
        assert.ok(
          ["json_object", "json_schema"].includes(payload.response_format.type),
        );
        if (payload.response_format.type === "json_schema") {
          assert.deepEqual(
            payload.response_format.json_schema.schema.properties.role.enum,
            [role],
          );
        }
        assert.ok(
          payload.messages[0].content.startsWith(
            sharedGuidance + "\n\n" + rolePrompts[role],
          ),
        );
        const content = JSON.parse(payload.messages[1].content);
        assert.equal(content.assignment, assignment);
        assert.equal(content.handoffs, undefined);
        if (role === "records") {
          assert.equal(content.draft, undefined);
          assert.match(payload.messages[0].content, /Do not write an email/);
          return Response.json({
            choices: [{
              message: {
                content:
                  '{"role":"records","guidance":"None supplied","sourceIds":[]}',
              },
            }],
          });
        }
        let output;
        if (role === "enrollment") {
          const revision = enrollmentCalls++ > 0;
          if (revision) {
            assert.ok(
              corrections.every((item) =>
                content.findingsToResolve.some(
                  (finding: { quote: string }) =>
                    item.quote.includes(finding.quote),
                )
              ),
            );
            assert.equal(content.draftToRevise, originalEmail);
          }
          output = {
            role,
            email: revision && mode !== "unresolved_after_revision"
              ? revisedEmail
              : originalEmail,
            staffChecks,
          };
        } else {
          assert.equal(role, "reviewer");
          assert.equal(content.approvedGuidance, undefined);
          const recheck = reviewerCalls++ > 0;
          assert.equal(
            content.draft,
            recheck && mode === "passes_after_revision"
              ? revisedEmail
              : originalEmail,
          );
          assert.match(
            payload.messages[0].content,
            /Do not rewrite or repeat the draft/,
          );
          output = mode === "mislabeled"
            ? { role: "enrollment", email: originalEmail, staffChecks }
            : recheck && mode === "passes_after_revision"
            ? { role, verdict: "ready_for_review", findings: [] }
            : { role, verdict: "needs_revision", findings: corrections };
        }
        return Response.json({
          choices: [{ message: { content: JSON.stringify(output) } }],
        });
      };
      await processJob(server as unknown as Parameters<typeof processJob>[0]);
      assert.equal(callIndex, calls.length);
      if (mode === "passes_after_revision") {
        assert.equal(failure, undefined);
        assert.match(
          contributions[0].text,
          /No applicable approved visit record/,
        );
        assert.match(contributions[0].text, /Role: Records and Policy/);
        const review = contributions[2].text;
        for (const finding of corrections) {
          assert.ok(review.includes(finding.quote.replace("we’ll ", "")));
        }
        assert.match(review, /Role: Reviewer\nStatus: needs_revision/);
        assert.equal(
          draft,
          "## Family reply\n\n" + revisedEmail + "\n\n## Staff notes\n\n- " +
            staffChecks.join("\n- "),
        );
        assert.doesNotMatch(
          draft,
          /lock in|other parents|itinerary|Internal handoff/,
        );
      } else {
        assert.equal(draft, undefined);
        assert.match(
          failure || "",
          mode === "mislabeled"
            ? /Reviewer returned an invalid response/
            : /needs staff attention/,
        );
      }
    }
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) Deno.env.delete("GROQ_API_KEY");
    else Deno.env.set("GROQ_API_KEY", originalKey);
  }
});

Deno.test("a Reviewer green light cannot pass unsupported visit promises or an inline staff note", () => {
  const cleanReview = JSON.stringify({
    role: "reviewer",
    verdict: "ready_for_review",
    findings: [],
  });
  const facts =
    "Thursday may work. Staff must confirm the visit time. Music depends on the schedule.";
  const email =
    "We’ll lock in the slot. You can chat with other parents. We’ll send an itinerary. If the timing works, music may be possible. (Staff note: check the schedule.)";
  const verdict = readFamilyResult("reviewer", cleanReview, [], email, facts);
  assert.equal(verdict.role, "reviewer");
  if (verdict.role !== "reviewer") return;
  assert.equal(verdict.verdict, "needs_revision");
  assert.deepEqual(verdict.findings.map((finding) => finding.quote), [
    "lock in the slot",
    "chat with other parents",
    "send an itinerary",
    "Staff note:",
  ]);
  assert.deepEqual(
    readFamilyResult(
      "reviewer",
      cleanReview,
      [],
      "If the timing works, music may be possible. How many children would visit, and what grades are they in?",
      facts,
    ),
    { role: "reviewer", verdict: "ready_for_review", findings: [] },
  );
});

Deno.test("the reviewer cannot require a staff note inside the family email", () => {
  const raw = JSON.stringify({
    role: "reviewer",
    verdict: "needs_revision",
    findings: [{
      quote: "No staff note provided in the family-facing draft",
      support: "The assignment asks for a staff note.",
      correction: "Put a staff note in the email.",
    }],
  });
  const draft =
    "Thursday might work. If it fits the schedule, music may be possible.";
  assert.deepEqual(
    readFamilyResult("reviewer", raw, [], draft, "", [
      "Check the visit time and music schedule.",
    ]),
    { role: "reviewer", verdict: "ready_for_review", findings: [] },
  );
  assert.throws(() => readFamilyResult("reviewer", raw, [], draft));
});

Deno.test("staff follow-up excludes unsupported work inferred from an earlier draft", () => {
  const raw = JSON.stringify({
    role: "enrollment",
    email:
      "Thursday might work. If it fits the schedule, music may be possible.",
    staffChecks: [
      "Confirm visit time. — Owner: Admissions Coordinator",
      "Check the music schedule.",
      "Arrange to meet other parents.",
      "Prepare an itinerary.",
    ],
  });
  const parsed = readFamilyResult(
    "enrollment",
    raw,
    [],
    undefined,
    "Thursday is tentative; music depends on the schedule.",
  );
  assert.equal(parsed.role, "enrollment");
  if (parsed.role === "enrollment") {
    assert.deepEqual(parsed.staffChecks, [
      "Confirm visit time.",
      "Check the music schedule.",
    ]);
  }
});

Deno.test("an unconfirmed visit day stays tentative in the email presented for review", () => {
  for (
    const [email, expected] of [
      [
        "We have availability on Tuesday or Thursday.",
        "A visit might work on Tuesday or Thursday.",
      ],
      [
        "We’re available for a visit next week on Tuesday.",
        "A visit might work next week on Tuesday.",
      ],
      [
        "Tuesdays and Thursdays are available for a visit.",
        "Tuesday and Thursday might work for a visit.",
      ],
      [
        "We’re excited to welcome you next week.",
        "We’re excited about the possibility of welcoming you next week.",
      ],
    ]
  ) {
    const result = readFamilyResult(
      "enrollment",
      JSON.stringify({ role: "enrollment", email, staffChecks: [] }),
      [],
      undefined,
      "Tuesday or Thursday next week might work, but staff must confirm the time.",
    );
    assert.equal(result.role, "enrollment");
    if (result.role === "enrollment") assert.equal(result.email, expected);
  }
});
