import { type Role, roles } from "./workflows.ts";

type Finding = { quote: string; support: string; correction: string };
type Verdict = "ready_for_review" | "needs_revision" | "needs_staff_decision";
type Records = { role: "records"; guidance: string; sourceIds: string[] };
type Enrollment = { role: "enrollment"; email: string; staffChecks: string[] };
type Review = { role: "reviewer"; verdict: Verdict; findings: Finding[] };
export type FamilyResult = Records | Enrollment | Review;
export type FamilyStep = {
  role: Role;
  text: string;
  familyResult?: FamilyResult;
  revisionRequested?: boolean;
};

export function familyMaterial(steps: FamilyStep[], role: Role) {
  const enrollment = steps.findLast((step) => step.role === "enrollment");
  const result = enrollment?.familyResult;
  const previousReview = steps.at(-1);
  const records = steps.findLast((step) =>
    step.familyResult?.role === "records"
  )?.familyResult;
  const draft = result?.role === "enrollment"
    ? result.email
    : enrollment?.text.split(
      /^\s*(?:#{1,6} +|\*\*)?(?:internal handoff|staff(?:-only)? (?:notes|checks|follow-ups))\b/im,
      1,
    )[0].trim();
  if (role === "reviewer") {
    return {
      draft,
      staffChecks: result?.role === "enrollment" ? result.staffChecks : [],
    };
  }
  if (role === "records") return {};
  return {
    ...(records?.role === "records"
      ? {
        approvedGuidance: {
          text: records.guidance,
          sourceIds: records.sourceIds,
        },
      }
      : {}),
    ...(previousReview?.revisionRequested &&
        previousReview.familyResult?.role === "reviewer"
      ? {
        draftToRevise: draft,
        findingsToResolve: previousReview.familyResult.findings,
      }
      : {}),
  };
}

export function familyDirection(role: Role) {
  const format =
    "Return only a JSON object with the named keys. Use the exact role key for this call. The app will write the internal handoff.";
  if (role === "records") {
    return format +
      '\nShape: {"role":"records","guidance":"...","sourceIds":["R1"]}. Return only relevant approved visit guidance supported by R sources. If none applies, say so and use an empty sourceIds array. Do not write an email or use general style guidance as visit policy.';
  }
  if (role === "enrollment") {
    return format +
      '\nShape: {"role":"enrollment","email":"...","staffChecks":["..."]}. Draft one warm family reply using the original inquiry and supplied facts. When revising, apply findings only when their corrections match the supplied facts. Match the certainty of each fact. For tentative visit days, say that the days might work and staff will check availability. Avoid wording such as “we are available” or “we can offer” for tentative days even if the exact time remains unconfirmed. Do not promise an exact slot, time choices, a tour, access to other parents, or an itinerary unless explicitly supported. Preserve conditional invitations and relevant questions for the family. Put only the outstanding confirmations from the original assignment in staffChecks. Use a short action for each; name an owner only if supplied. Remove unsupported promises entirely, including from staffChecks. Keep staff checks and sources out of the email.';
  }
  return format +
    '\nShape: {"role":"reviewer","verdict":"needs_revision","findings":[{"quote":"exact draft wording","support":"what the original inquiry and supplied evidence support","correction":"a specific fix"}]}. Review the family-facing draft against the original assignment and supplied sources. Staff checks are provided separately. Their absence from the family email is correct. Never suggest placing them in the email or mark their absence as a defect. Do not rewrite or repeat the draft. Check each distinct promise separately, even if several appear in one sentence. Check scheduling and guaranteed slots, tours, access to other parents, itineraries, and any promised activity or follow-up. Flag unsupported commitments. Preserve conditional invitations and relevant questions. Use needs_revision for any unsupported or fixable commitment, needs_staff_decision only for an issue that needs a staff decision (quote the wording to withhold), or ready_for_review with no findings when the draft passes. A conditional item left appropriately for staff confirmation may pass.';
}

export function familyResponseFormat(role: Role, model: string) {
  if (!/^openai\/gpt-oss-(?:20|120)b$/.test(model)) {
    return { type: "json_object" };
  }
  const string = { type: "string" };
  const strings = { type: "array", items: string };
  function object(properties: Record<string, unknown>) {
    return {
      type: "object",
      properties,
      required: Object.keys(properties),
      additionalProperties: false,
    };
  }
  const payload = role === "records"
    ? { guidance: string, sourceIds: strings }
    : role === "enrollment"
    ? { email: string, staffChecks: strings }
    : {
      verdict: {
        type: "string",
        enum: ["ready_for_review", "needs_revision", "needs_staff_decision"],
      },
      findings: {
        type: "array",
        items: object({ quote: string, support: string, correction: string }),
      },
    };
  return {
    type: "json_schema",
    json_schema: {
      name: "workroom_family_" + role,
      strict: true,
      schema: object({ role: { type: "string", enum: [role] }, ...payload }),
    },
  };
}

function canonical(value: string) {
  return value.normalize("NFKC").replace(/[’‘]/g, "'").replace(/[“”]/g, '"')
    .replace(/\s+/g, " ").trim().toLowerCase();
}

function nonempty(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function strings(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(nonempty);
}

const visitChecks = [
  {
    promise:
      /\b(?:lock in|reserve|secure|book|guarantee) (?:an? |the |your )?(?:visit |time )?(?:slot|time|visit)\b/i,
    evidence:
      /\b(?:lock in|reserve|secure|book|guarantee) (?:an? |the |your )?(?:visit |time )?(?:slot|time|visit)\b|\bconfirmed (?:visit|booking|slot|appointment|time)\b/i,
    support:
      "The supplied facts do not establish a booking or a confirmed visit time.",
    correction:
      "Offer the possible days conditionally and leave the exact time for staff to confirm.",
  },
  {
    promise:
      /\b(?:meet|chat with|talk with|speak with|connect with) (?:the |some |any )?(?:other|current|zion|host) (?:parents|families)\b/i,
    evidence:
      /\b(?:other|current|zion|host) (?:parents|families)\b|\bparent (?:hosts?|ambassadors?)\b/i,
    support:
      "The supplied facts do not establish that other parents are available to meet visitors.",
    staffTopic:
      /\b(?:other|current|zion|host) (?:parents|families)\b|\bparent (?:hosts?|ambassadors?)\b/i,
    correction: "Remove the promise of access to other parents.",
  },
  {
    promise:
      /\b(?:send|share|email|provide|receive|get) (?:an? |the |your )?(?:detailed |visit )?itinerary\b/i,
    evidence: /\bitinerary\b|\bconfirmed visit (?:schedule|agenda)\b/i,
    support:
      "The supplied facts do not include an itinerary or a commitment to provide one.",
    staffTopic: /\bitinerary\b/i,
    correction: "Remove the promise to send an itinerary.",
  },
];

const weekdays = "Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday";
const tentativeVisitDays = new RegExp(
  `\\b(?:${weekdays})\\b[^.!?\\n]{0,70}\\b(?:may|might|could) (?:work|be (?:possible|available))\\b`,
  "i",
);
const assertsAvailability = new RegExp(
  `\\bwe(?:['’]re available| are available| have availability)(?: for (?:a |your )?(?:school )?visit)?(?=[^.!?\\n]{0,45}\\b(?:${weekdays})\\b)`,
  "gi",
);

const availableDays = new RegExp(
  `\\b((?:(?:${weekdays})s?\\s*(?:,|and|or)\\s*)*(?:${weekdays})s?) (?:are|is) available\\b`,
  "gi",
);
const assumesVisit = new RegExp(
  `\\b(excited|delighted|happy|thrilled) to (welcome|host|see)(?= [^.!?\\n]{0,65}\\b(?:next week|${weekdays})\\b)`,
  "gi",
);
const visitVerb = {
  welcome: "welcoming",
  host: "hosting",
  see: "seeing",
} as const;
const pluralDay = new RegExp(`\\b(${weekdays})s\\b`, "gi");

function keepVisitDaysTentative(email: string, evidence: string) {
  if (!tentativeVisitDays.test(evidence)) return email;
  return email.replace(assertsAvailability, "A visit might work")
    .replace(
      assumesVisit,
      (_match, feeling: string, verb: string) =>
        feeling + " about the possibility of " +
        visitVerb[verb.toLowerCase() as keyof typeof visitVerb],
    )
    .replace(
      availableDays,
      (_match, days: string) => days.replace(pluralDay, "$1") + " might work",
    );
}

function groundedStaffChecks(checks: string[], evidence: string) {
  return checks.map((text) => text.trim()).filter((text) =>
    !visitChecks.some((check) =>
      check.staffTopic?.test(text) && !check.evidence.test(evidence)
    )
  ).map((text) => {
    const owner = text.match(/\s+(?:[-–—]\s*)?Owner:\s*(.+)$/i);
    return owner && !canonical(evidence).includes(canonical(owner[1]))
      ? text.slice(0, owner.index).trim()
      : text;
  }).filter(Boolean);
}

function visitFindings(draft: string, evidence: string): Finding[] {
  const findings = visitChecks.flatMap(
    ({ promise, evidence: supportedBy, support, correction }) => {
      const quote = draft.match(promise)?.[0];
      return quote && !supportedBy.test(evidence)
        ? [{ quote, support, correction }]
        : [];
    },
  );
  const staffLabel = draft.match(
    /(?:staff(?:-only)? (?:notes?|checks?|follow-ups?))\s*:|^\s*#{1,6} +Staff (?:notes?|checks?|follow-ups?)\b/im,
  )?.[0];
  if (staffLabel) {
    findings.push({
      quote: staffLabel,
      support:
        "The family reply is the external copy. The assignment has a separate staff note.",
      correction:
        "Move internal staff instructions to staffChecks and leave the family email itself free of staff notes.",
    });
  }
  return findings;
}

export function readFamilyResult(
  role: Role,
  raw: string,
  suppliedRecordIds: string[],
  draft?: string,
  visitEvidence = "",
  staffChecks: string[] = [],
): FamilyResult {
  const result = JSON.parse(
    raw.replace(/^```(?:json)?\s*|\s*```$/gi, ""),
  ) as Record<string, unknown>;
  if (!result || result.role !== role) {
    throw new Error("The response did not identify the assigned role.");
  }
  if (
    role === "records" && nonempty(result.guidance) &&
    strings(result.sourceIds) &&
    result.sourceIds.every((id) => suppliedRecordIds.includes(id))
  ) {
    return {
      role,
      guidance: result.sourceIds.length
        ? result.guidance.trim()
        : "No applicable approved visit record was supplied.",
      sourceIds: result.sourceIds,
    };
  }
  if (
    role === "enrollment" && nonempty(result.email) &&
    strings(result.staffChecks)
  ) {
    return {
      role,
      email: keepVisitDaysTentative(result.email.trim(), visitEvidence),
      staffChecks: groundedStaffChecks(result.staffChecks, visitEvidence),
    };
  }
  if (
    role === "reviewer" && nonempty(draft) && Array.isArray(result.findings)
  ) {
    const verdict = result.verdict;
    const scopedFindings = result.findings.filter((finding) => {
      const quote = typeof finding?.quote === "string"
        ? canonical(finding.quote)
        : "";
      // Some reviews treat the absent staff note as a quote from the email.
      // Discard only that complaint when a separate staff note exists.
      return !staffChecks.length || canonical(draft).includes(quote) ||
        !/\b(?:no|missing|absent|lack(?:s|ing)?)\b.*\bstaff(?:-only)? (?:notes?|checks?)\b|\bstaff(?:-only)? (?:notes?|checks?)\b.*\b(?:missing|absent|not provided)\b/
          .test(quote);
    });
    const findings = scopedFindings.filter((finding): finding is Finding =>
      finding &&
      nonempty(finding.quote) && nonempty(finding.support) &&
      nonempty(finding.correction) &&
      canonical(draft).includes(canonical(finding.quote))
    );
    const onlyOutOfScope = !!result.findings.length &&
      scopedFindings.length === 0;
    if (
      findings.length === scopedFindings.length &&
      ((verdict === "ready_for_review" && !findings.length) ||
        ((verdict === "needs_revision" || verdict === "needs_staff_decision") &&
          (findings.length || onlyOutOfScope)))
    ) {
      const extra = visitFindings(draft, visitEvidence);
      const independentFindings = findings.filter((finding) =>
        !extra.some((check) =>
          canonical(finding.quote).includes(canonical(check.quote))
        )
      );
      return {
        role,
        verdict: extra.length
          ? "needs_revision"
          : onlyOutOfScope
          ? "ready_for_review"
          : verdict,
        findings: [...independentFindings, ...extra],
      };
    }
  }
  throw new Error(
    "The response did not contain a valid result for the assigned role.",
  );
}

export function familyDraft(result: Enrollment) {
  const notes = result.staffChecks.length
    ? result.staffChecks.map((item) => "- " + item).join("\n")
    : "No staff checks supplied.";
  return "## Family reply\n\n" + result.email + "\n\n## Staff notes\n\n" +
    notes;
}

export function familyHandoff(result: FamilyResult) {
  const heading = "\n\n## Internal handoff\nRole: " + roles[result.role][0];
  if (result.role === "records") {
    return result.guidance + (result.sourceIds.length
      ? "\n\nSources: " + result.sourceIds.map((id) =>
        "[" + id + "]"
      ).join(", ")
      : "") +
      heading + "\nStatus: ready_for_review";
  }
  if (result.role === "enrollment") {
    return familyDraft(result) + heading +
      "\nStatus: ready_for_review\nOpen items: " +
      (result.staffChecks.join("; ") || "None supplied");
  }
  const findings = result.findings.map((finding) =>
    "- “" + finding.quote + "”\n  Evidence: " + finding.support +
    "\n  Correction: " + finding.correction
  ).join("\n");
  return (findings || "The Enrollment draft is ready for staff review.") +
    heading + "\nStatus: " + result.verdict +
    (result.verdict === "needs_revision" ? "\nRevision owner: enrollment" : "");
}
