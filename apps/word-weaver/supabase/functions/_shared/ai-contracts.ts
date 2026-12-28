import { z } from "zod";
export const feedbackSchema = z.object({
  strengths: z.array(z.string().max(500)).max(5),
  improvements: z.array(z.string().max(500)).max(5),
  overall_feedback: z.string().max(1500),
  safety: z.enum(["clear", "review"]),
  rubric: z.object({
    ideas: z.number().int().min(1).max(4),
    craft: z.number().int().min(1).max(4),
    conventions: z.number().int().min(1).max(4),
  }),
});
export const promptSchema = z.object({
  prompts: z
    .array(
      z.object({
        body: z.string().min(10).max(4000),
        word_bank: z.array(z.string().max(80)).max(12),
      }),
    )
    .min(1)
    .max(5),
});
export const standardsSchema = z.object({
  standards: z
    .array(
      z.object({
        code: z.string().min(1).max(80),
        label: z.string().min(1).max(2000),
        jurisdiction: z.string().max(100),
        grade: z.string().max(50),
      }),
    )
    .min(1)
    .max(200),
});
const stringArray = { type: "array", items: { type: "string" } };
export const feedbackJson = {
  type: "object",
  additionalProperties: false,
  required: [
    "strengths",
    "improvements",
    "overall_feedback",
    "safety",
    "rubric",
  ],
  properties: {
    strengths: stringArray,
    improvements: stringArray,
    overall_feedback: { type: "string" },
    safety: { type: "string", enum: ["clear", "review"] },
    rubric: {
      type: "object",
      additionalProperties: false,
      required: ["ideas", "craft", "conventions"],
      properties: {
        ideas: { type: "integer" },
        craft: { type: "integer" },
        conventions: { type: "integer" },
      },
    },
  },
};
export const promptJson = {
  type: "object",
  additionalProperties: false,
  required: ["prompts"],
  properties: {
    prompts: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["body", "word_bank"],
        properties: { body: { type: "string" }, word_bank: stringArray },
      },
    },
  },
};
export const standardsJson = {
  type: "object",
  additionalProperties: false,
  required: ["standards"],
  properties: {
    standards: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["code", "label", "jurisdiction", "grade"],
        properties: {
          code: { type: "string" },
          label: { type: "string" },
          jurisdiction: { type: "string" },
          grade: { type: "string" },
        },
      },
    },
  },
};
export function responseText(value: unknown): string {
  const result = z
    .object({
      status: z.literal("completed"),
      output: z.array(
        z.object({
          content: z
            .array(z.object({ type: z.string(), text: z.string().optional() }))
            .optional(),
        }),
      ),
    })
    .parse(value);
  const output = result.output
    .flatMap((item) => item.content ?? [])
    .filter((item) => item.type === "output_text")
    .map((item) => item.text ?? "")
    .join("");
  if (!output) throw new Error("The assistant returned no usable text.");
  return output;
}
