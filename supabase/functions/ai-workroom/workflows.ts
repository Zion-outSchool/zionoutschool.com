export const roles = {
  chief: [
    "Chief of Staff",
    "Route to an appropriate workflow, consolidate the deliverable, and identify outstanding decisions and dependencies.",
  ],
  records: [
    "Records and Policy",
    "Compare approved records, effective dates and scope. Flag missing or conflicting language and any affected materials.",
  ],
  research: [
    "Researcher",
    "Check applicable sources, evidence dates and jurisdictions. Prefer primary sources and explain gaps. For legal matters identify questions for counsel.",
  ],
  reviewer: [
    "Reviewer",
    "Use the original assignment and source excerpts to check specific claims, calculations, commitments and wording. Flag unsupported claims and give actionable corrections.",
  ],
  drafter: [
    "Drafter",
    "Write usable drafts and preserve approved terms. For document review provide clause locations, original excerpts, proposed wording, rationale and questions for counsel.",
  ],
  enrollment: [
    "Enrollment and Family Partnership",
    "Draft warm, practical replies and visit or placement follow-ups. Flag items staff must confirm before responding.",
  ],
  curriculum: [
    "Curriculum and Instruction",
    "Develop Reason & Revelation, mixed-age, Harkness math and student-led council resources. State what students will discover, explain or apply.",
  ],
  operations: [
    "Operations and Finance",
    "Model dated inputs, state assumptions, show the calculations and test scenarios. Identify owners, deadlines and decision thresholds.",
  ],
  marketing: [
    "Marketing and Enrollment Growth",
    "Adapt outreach by channel. Track costs, staff time, qualified inquiries and visits. Flag permissions for student images and stories.",
  ],
  social: [
    "Social Media Specialist",
    "Create channel-specific posts, video concepts and calendars. Check permissions and hand off results to Marketing.",
  ],
  website: [
    "Website Editor",
    "Prepare proposed page copy, file-level changes when current file contents are supplied, and a preview and verification checklist for links, forms and mobile layout.",
  ],
} as const;

export type Role = keyof typeof roles;

export const workflows: Record<string, { label: string; stages: Role[] }> = {
  family: { label: "Family inquiry or visit reply", stages: ["enrollment", "reviewer"] },
  document: {
    label: "Document or agreement review",
    stages: ["records", "reviewer", "research", "drafter", "reviewer"],
  },
  campaign: {
    label: "Enrollment campaign",
    stages: ["enrollment", "records", "marketing", "social", "website", "reviewer", "chief"],
  },
  social: { label: "Social media content", stages: ["social", "reviewer"] },
  website: { label: "Website change", stages: ["records", "website", "reviewer"] },
  curriculum: {
    label: "Curriculum or transcript guidance",
    stages: ["records", "research", "curriculum", "drafter", "reviewer"],
  },
  operations: { label: "Staffing, tuition or operations", stages: ["records", "operations", "reviewer", "chief"] },
  research: { label: "Research brief", stages: ["research", "reviewer"] },
  coordinated: { label: "Chief of Staff routing", stages: [] },
  other: { label: "Other", stages: ["chief", "drafter", "reviewer"] },
};

// Earlier deployments did not save the chosen stages for most jobs.
const previousStages: Partial<Record<string, Role[]>> = {
  family: ["enrollment", "reviewer"],
  document: ["reviewer", "research", "drafter", "reviewer"],
  campaign: ["enrollment", "records", "research", "marketing", "website", "reviewer"],
  curriculum: ["research", "curriculum", "drafter", "reviewer"],
  operations: ["records", "operations", "reviewer"],
};

export function assignmentStages(workflow: string, started: boolean, hasPublicSources: boolean, includeRecords = false) {
  if (started && previousStages[workflow]) return [...previousStages[workflow]!];
  const stages = [...workflows[workflow].stages];
  if (workflow === "family" && includeRecords) stages.unshift("records");
  if (workflow === "campaign" && hasPublicSources) stages.splice(2, 0, "research");
  return stages;
}
