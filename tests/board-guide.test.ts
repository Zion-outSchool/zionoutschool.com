import assert from "node:assert/strict";
import { answerExplicitBoundary, briefPassages, budgetPassages, choosePassages, isSynopsisRequest, type Passage, questionScope, validateAnswer } from "../supabase/functions/board-guide/review.ts";

const passages: Passage[] = [
  { ordinal: 1, section_id: "A1", heading: "A1 Scope", page: 4, first_line: 3,
    body: "First line\nA fictional board records its decision.\nEnd of section." },
  { ordinal: 2, section_id: "A1", heading: "A1 Scope", page: 5, first_line: 1, body: "This paragraph continues the section." },
  { ordinal: 3, section_id: "A2", heading: "A2 Notice", page: 5, first_line: 10, body: "Notice is sent two weeks in advance." },
];

Deno.test("explicit sections override the visible section and unknown references ask for a source", () => {
  assert.equal(choosePassages(passages, "A1", "What does a2 mean?", 1)[0], 3);
  assert.equal(choosePassages(passages, "A1", "Explain this section.", 2)[0], 2);
  assert.equal(choosePassages(passages, "A1", "Compare A2 with D9.")[0], 3);
  assert.deepEqual(choosePassages(passages, "A1", "What does C9 say?"), []);
});

Deno.test("citations use exact authorized quotes and derive their original line number", () => {
  const response = validateAnswer(JSON.stringify({
    answer: "The proposed provision requires a record.",
    citations: [{ ordinal: 1, quote: "A fictional board records its decision." }],
  }), passages);
  assert.equal(response.citations[0].firstLine, 4);
  assert.equal(response.citations[0].page, 4);
  for (const citation of [
    { ordinal: 9, quote: "A fictional board records its decision." },
    { ordinal: 1, quote: "The board must publish every decision." },
  ]) {
    assert.throws(() => validateAnswer(JSON.stringify({ answer: "Fiction", citations: [citation] }), passages));
  }
});

Deno.test("an uncited model answer is replaced with a qualified response", () => {
  assert.match(validateAnswer('{"answer":"The proposal is adopted.","citations":[]}', passages).answer, /don’t establish/);
});

Deno.test("navigation summaries cannot substantiate an answer", () => {
  const source = {
    ...passages[0],
    body: "A1 Scope\nIn this section — summary only\n• Fictional orientation description.\nActual operative proposal wording.",
  };
  assert.throws(() => validateAnswer(JSON.stringify({
    answer: "An unsupported interpretation.",
    citations: [{ ordinal: 1, quote: "Fictional orientation description." }],
  }), [source]), /navigation summary/);
  assert.equal(validateAnswer(JSON.stringify({
    answer: "A cited interpretation.",
    citations: [{ ordinal: 1, quote: "Actual operative proposal wording." }],
  }), [source]).citations[0].firstLine, 6);
});

Deno.test("wrapped excerpts restore source line breaks without accepting altered punctuation", () => {
  const source = { ...passages[0], body: "The Board keeps\nits members’ signed minutes." };
  const reply = (quote: string) => validateAnswer(JSON.stringify({
    answer: "The proposal requires signed minutes.", citations: [{ ordinal: 1, quote }],
  }), [source]);
  const citation = reply("The Board keeps its members’ signed minutes.").citations[0];
  assert.equal(citation.quote, source.body);
  assert.equal(citation.lastLine, source.first_line + 1);
  assert.throws(() => reply("The Board keeps its members' signed minutes."), /absent/);
});

Deno.test("oversized secondary content is excluded from the model input", () => {
  const huge = { ...passages[1], body: "界".repeat(7800) };
  assert.deepEqual(budgetPassages([passages[0], huge], [1, 2]).map(item => item.ordinal), [1]);
});

Deno.test("scope checks distinguish private-record requests from policy questions", () => {
  assert.equal(questionScope("Can you pull that confidential personnel record?"), "private_records");
  assert.equal(questionScope("What does the proposal say about confidential personnel records?"), "proposal");
  assert.equal(questionScope("Can you confirm the date the bylaws took effect?"), "external_status");
});

Deno.test("the TLDR is reserved for broad synopsis requests and has a bounded input", () => {
  for (const question of ["Give me a synopsis of the bylaws", "Can we get a TL;DR?", "What's the big picture?"]) {
    assert.equal(isSynopsisRequest(question, false), true);
  }
  for (const question of ["Summarize A5", "Summarize this section", "Summarize Part D",
    "Give me an overview of quorum", "Summarize the Network bylaws", "What does Schedule A require?"]) {
    assert.equal(isSynopsisRequest(question, false), false);
  }
  assert.equal(isSynopsisRequest("Can you summarize this?", true), false);
  const sample = passages[0];
  const excerpts = briefPassages([sample, ...Array.from({ length: 6 }, (_, index) => ({
    ...sample, ordinal: index + 2, content_kind: "explanation",
    body: "A line in the synthetic explanation.\n".repeat(100),
  }))]);
  assert.deepEqual(excerpts.map((row) => row.ordinal), [2, 3, 4, 5]);
  assert.ok(excerpts.reduce((sum, row) => sum + row.body.length, 0) <= 4500);
});

Deno.test("an explicit ban on tie-breaking does not prescribe the chair's ordinary vote", () => {
  const source = { ...passages[0], body: "A tie defeats the motion. The chair has no tie-breaking vote." };
  const reply = answerExplicitBoundary("Since the chair breaks ties, how should she vote?", [source]);
  assert.match(reply?.answer || "", /ordinary voting rights/);
  assert.equal(reply?.citations.length, 2);
  assert.equal(answerExplicitBoundary("Since the chair breaks ties, how should she vote?", [
    { ...source, body: "A chair can break ties." },
  ]), undefined);
});
