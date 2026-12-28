// Additive, repeatable import. Never imports credentials or guesses identities by name.
import { Client } from "pg";
import { readFileSync } from "node:fs";
const apply = process.argv.includes("--apply");
if (!process.env.DATABASE_URL)
  throw new Error(
    "Set DATABASE_URL for the intended project; it is never printed.",
  );
const identities = process.env.WW_IDENTITY_MAP_FILE
  ? JSON.parse(readFileSync(process.env.WW_IDENTITY_MAP_FILE, "utf8"))
  : {};
const client = new Client({
  connectionString: process.env.DATABASE_URL,
  application_name: "word-weaver-legacy-import",
});
const tables = [
  "classrooms",
  "class_members",
  "writing_activities",
  "writing_prompts",
  "story_threads",
  "story_segments",
];
const rows = {};
const counts = {};
const missing = new Set();
const validUsers = new Set();
const changedThreads = new Set();
const text = (value) =>
  String(value || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
const identity = (value) => {
  const id = identities[value] || value;
  if (!validUsers.has(id)) {
    missing.add(String(value || "(missing author)"));
    return null;
  }
  return id;
};
try {
  await client.connect();
  await client.query("begin");
  await client.query("set local statement_timeout='60s'");
  const users = await client.query("select id from public.ww_profiles");
  for (const user of users.rows) validUsers.add(user.id);
  for (const table of tables) {
    rows[table] = [];
    const exists = (
      await client.query("select to_regclass($1) name", [`public.${table}`])
    ).rows[0].name;
    if (!exists) {
      counts[table] = 0;
      continue;
    }
    let cursor = "";
    for (;;) {
      const batch = await client.query(
        `select id,record,created_date from public.${table} where id>$1 order by id limit 1000`,
        [cursor],
      );
      if (!batch.rows.length) break;
      rows[table].push(
        ...batch.rows.map((row) => ({
          ...row.record,
          id: row.id,
          created_at: row.created_date,
        })),
      );
      cursor = batch.rows.at(-1).id;
    }
    counts[table] = rows[table].length;
  }
  for (const c of rows.classrooms) identity(c.teacher_id);
  for (const member of rows.class_members) identity(member.user_id);
  for (const a of rows.writing_activities)
    identity(a.teacher_id || a.created_by);
  for (const t of rows.story_threads) identity(t.starter_id);
  for (const segment of rows.story_segments) identity(segment.author_id);
  console.log(
    JSON.stringify(
      {
        mode: apply ? "apply" : "dry-run",
        records: counts,
        unresolvedIdentityCount: missing.size,
        unresolvedIdentityIds: [...missing],
      },
      null,
      2,
    ),
  );
  if (!apply) {
    await client.query("rollback");
    process.exitCode = missing.size ? 2 : 0;
  } else {
    if (!process.env.WW_MIGRATION_APPROVED)
      throw new Error(
        "Apply requires WW_MIGRATION_APPROVED set to the reviewed project reference.",
      );
    const target = new URL(process.env.DATABASE_URL);
    const approved = process.env.WW_MIGRATION_APPROVED;
    const local =
      (!target.hostname ||
        ["localhost", "127.0.0.1"].includes(target.hostname)) &&
      approved === "local-rehearsal";
    if (
      !local &&
      target.hostname !== `db.${approved}.supabase.co` &&
      !decodeURIComponent(target.username).endsWith(`.${approved}`)
    )
      throw new Error(
        "The approved project reference does not match the database connection.",
      );
    if (missing.size)
      throw new Error(
        "Resolve every identity using WW_IDENTITY_MAP_FILE before applying. No records were imported.",
      );
    await client.query(
      "create table if not exists ww_private.legacy_ids(kind text,legacy_id text,new_id uuid not null default gen_random_uuid(),primary key(kind,legacy_id))",
    );
    const mapped = async (kind, id) => {
      if (!id) throw new Error(`Missing ${kind} identity`);
      return (
        await client.query(
          "insert into ww_private.legacy_ids(kind,legacy_id) values($1,$2) on conflict(kind,legacy_id) do update set legacy_id=excluded.legacy_id returning new_id",
          [kind, id],
        )
      ).rows[0].new_id;
    };
    const classMap = new Map(),
      activityMap = new Map(),
      promptMap = new Map(),
      threadMap = new Map();
    for (const c of rows.classrooms) {
      const id = await mapped("class", c.id);
      classMap.set(c.id, id);
      await client.query(
        "insert into public.ww_classes(id,owner_id,name,archived,created_at) values($1,$2,$3,$4,$5) on conflict(id) do nothing",
        [
          id,
          identity(c.teacher_id),
          text(c.name).slice(0, 100) || "Imported classroom",
          !!c.archived,
          c.created_at,
        ],
      );
    }
    for (const m of rows.class_members) {
      if (!classMap.has(m.class_id))
        throw new Error("A membership references a missing classroom.");
      await client.query(
        "insert into public.ww_members(class_id,user_id) values($1,$2) on conflict do nothing",
        [classMap.get(m.class_id), identity(m.user_id)],
      );
    }
    for (const a of rows.writing_activities) {
      const id = await mapped("activity", a.id);
      activityMap.set(a.id, id);
      const owner = identity(a.teacher_id || a.created_by);
      const cid = classMap.get(a.class_id);
      const min = Math.min(
        2000,
        Math.max(1, Number(a.min_words_per_segment) || 20),
      );
      const max = Math.min(
        2000,
        Math.max(min, Number(a.max_words_per_segment) || 500),
      );
      await client.query(
        "insert into public.ww_activities(id,owner_id,class_id,title,description,genre,status,audience,min_words,max_words,created_at) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) on conflict(id) do nothing",
        [
          id,
          owner,
          cid || null,
          text(a.title).slice(0, 140) || "Imported activity",
          text(a.description).slice(0, 4000),
          text(a.genre).slice(0, 60) || "Other",
          "closed",
          cid ? "class" : "public",
          min,
          max,
          a.created_at,
        ],
      );
    }
    for (const p of rows.writing_prompts) {
      if (!activityMap.has(p.activity_id))
        throw new Error("A prompt references a missing activity.");
      const id = await mapped("prompt", p.id);
      promptMap.set(p.id, id);
      const bank = (p.word_bank_items || [])
        .map((item) =>
          typeof item === "string" ? item : item.word || item.lemma || "",
        )
        .filter(Boolean)
        .map((word) => word.slice(0, 80))
        .slice(0, 100);
      await client.query(
        "insert into public.ww_prompts(id,activity_id,body,word_bank) values($1,$2,$3,$4) on conflict(id) do nothing",
        [
          id,
          activityMap.get(p.activity_id),
          text(p.text).slice(0, 8000) || "Imported story prompt",
          bank,
        ],
      );
    }
    for (const t of rows.story_threads) {
      if (!activityMap.has(t.activity_id) || !promptMap.has(t.prompt_id))
        throw new Error("A story references a missing activity or prompt.");
      const id = await mapped("thread", t.id);
      threadMap.set(t.id, id);
      const insertedThread = await client.query(
        "insert into public.ww_threads(id,activity_id,prompt_id,starter_id,title,request_id,created_at,prompt_snapshot) values($1,$2,$3,$4,$5,$6,$7,(select to_jsonb(p) from public.ww_prompts p where p.id=$3)) on conflict(id) do nothing returning id",
        [
          id,
          activityMap.get(t.activity_id),
          promptMap.get(t.prompt_id),
          identity(t.starter_id),
          text(t.title).slice(0, 140) || "Imported story",
          crypto.randomUUID(),
          t.created_at,
        ],
      );
      if (insertedThread.rows.length) changedThreads.add(id);
    }
    for (const s of rows.story_segments.sort(
      (a, b) => Number(a.sequence) - Number(b.sequence),
    )) {
      if (!threadMap.has(s.thread_id))
        throw new Error("A contribution references a missing story.");
      const id = await mapped("segment", s.id);
      const insertedSegment = await client.query(
        "insert into public.ww_segments(id,thread_id,author_id,sequence,content,request_id,created_at) values($1,$2,$3,$4,$5,$6,$7) on conflict(id) do nothing returning id",
        [
          id,
          threadMap.get(s.thread_id),
          identity(s.author_id),
          Number(s.sequence),
          String(s.content || ""),
          crypto.randomUUID(),
          s.created_at,
        ],
      );
      if (insertedSegment.rows.length)
        changedThreads.add(threadMap.get(s.thread_id));
    }
    await client.query(
      "update public.ww_threads t set segment_count=(select count(*) from public.ww_segments where thread_id=t.id),total_words=(select coalesce(sum(word_count),0) from public.ww_segments where thread_id=t.id and not hidden),published=false where id=any($1::uuid[])",
      [[...changedThreads.values()]],
    );
    await client.query("commit");
    console.log(
      "Import committed. Imported activities are closed and stories unpublished for teacher review. Legacy records were not modified.",
    );
  }
} catch (error) {
  await client.query("rollback").catch(() => {});
  console.error(error instanceof Error ? error.message : "Migration failed.");
  process.exitCode = 1;
} finally {
  await client.end();
}
