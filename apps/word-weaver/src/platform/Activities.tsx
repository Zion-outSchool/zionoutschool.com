import { useState, type FormEvent } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  Feather,
  Sparkles,
  Plus,
  ImagePlus,
} from "lucide-react";
import { api, rpc, requireClient } from "./api";
import { useSession } from "./session";
import { useAction } from "./actions";
import { Busy, Empty, ErrorBox, Modal, dateLabel } from "./ui";
import type { Activity, Prompt, Standard } from "./types";

type PromptInput = {
  body: string;
  word_bank: string[];
  image_path: string | null;
};
const ACTIVITY_GENRES: readonly string[] = [
  "Adventure",
  "Fantasy",
  "Mystery",
  "Science fiction",
  "Realistic fiction",
  "Historical fiction",
  "Drama",
  "Humor",
  "Other",
];
function GenreSelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const genres = ACTIVITY_GENRES.includes(value)
    ? ACTIVITY_GENRES
    : [value, ...ACTIVITY_GENRES];
  return (
    <label>
      Genre
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {genres.map((genre) => (
          <option key={genre}>{genre}</option>
        ))}
      </select>
    </label>
  );
}
export function NewActivity() {
  const { profile } = useSession();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const cache = useQueryClient();
  const action = useAction();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [genre, setGenre] = useState("Adventure");
  const [classId, setClassId] = useState(params.get("class") || "");
  const [audience, setAudience] = useState("class");
  const [minimum, setMinimum] = useState(20);
  const [maximum, setMaximum] = useState(500);
  const [deadline, setDeadline] = useState("");
  const [prompts, setPrompts] = useState<PromptInput[]>([
    { body: "", word_bank: [], image_path: null },
  ]);
  const [selected, setSelected] = useState<string[]>([]);
  const [standards, setStandards] = useState<string[]>([]);
  const [theme, setTheme] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const home = useQuery({ queryKey: ["home", profile?.id], queryFn: api.home });
  const allStandards = useQuery({
    queryKey: ["standards"],
    queryFn: api.standards,
  });
  const roster = useQuery({
    queryKey: ["classroom", classId],
    queryFn: () => api.classroom(classId),
    enabled: !!classId,
  });
  if (profile?.role !== "teacher")
    return (
      <Empty title="Teachers create the starting point">
        Your classroom activities are waiting on your writing desk.
      </Empty>
    );
  const patch = (index: number, change: Partial<PromptInput>) =>
    setPrompts((current) =>
      current.map((prompt, i) =>
        i === index ? { ...prompt, ...change } : prompt,
      ),
    );
  const generate = () =>
    action.run(async () => {
      setAiBusy(true);
      try {
        const result = await api.ai<{ prompts: PromptInput[] }>("prompts", {
          content: theme,
        });
        setPrompts(
          result.prompts.map((prompt) => ({ ...prompt, image_path: null })),
        );
      } finally {
        setAiBusy(false);
      }
    });
  const illustrate = (index: number) =>
    action.run(async () => {
      setAiBusy(true);
      try {
        const result = await api.ai<{ path: string }>("image", {
          content: prompts[index].body,
        });
        patch(index, { image_path: result.path });
      } finally {
        setAiBusy(false);
      }
    });
  const upload = (index: number, file: File) =>
    action.run(async () => {
      if (
        file.size > 5 * 1024 * 1024 ||
        !["image/jpeg", "image/png", "image/webp"].includes(file.type)
      )
        throw new Error("Choose a PNG, JPEG or WebP image under 5 MB.");
      const extension =
        file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1];
      const path = `${profile.id}/${crypto.randomUUID()}.${extension}`;
      const result = await requireClient()
        .storage.from("writing-media")
        .upload(path, file, { upsert: false, contentType: file.type });
      if (result.error) throw result.error;
      patch(index, { image_path: path });
    });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    action.run(async () => {
      if (minimum > maximum)
        throw new Error("The maximum word count must be at least the minimum.");
      if (audience === "selected" && !selected.length)
        throw new Error("Select at least one writer.");
      const id = await rpc<string>("activity_save", {
        p_id: null,
        p_data: {
          title,
          description,
          genre,
          class_id: classId || null,
          audience,
          min_words: minimum,
          max_words: maximum,
          deadline: deadline ? new Date(deadline).toISOString() : null,
          status: "active",
          prompts,
          students: audience === "selected" ? selected : [],
          standards,
        },
      });
      await cache.invalidateQueries({ queryKey: ["home"] });
      navigate(`/activities/${id}`);
    });
  };
  return (
    <>
      <Link className="back-link" to="/">
        <ArrowLeft size={15} />
        Writing desk
      </Link>
      <div className="page-heading">
        <div>
          <span className="eyebrow">SET THE SCENE</span>
          <h1>A spark for your writers.</h1>
          <p>Give them a beginning. Leave the possibilities open.</p>
        </div>
      </div>
      <form className="activity-builder" onSubmit={submit}>
        <div className="stack">
          <section className="card padded form-stack">
            <h2>The invitation to write</h2>
            <label>
              Activity title
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                required
                maxLength={140}
                placeholder="The door that wasn’t there yesterday"
              />
            </label>
            <label>
              Instructions for your writers
              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                rows={4}
                maxLength={4000}
                placeholder="What would you like your writers to explore?"
              />
            </label>
            <div className="form-columns">
              <GenreSelect value={genre} onChange={setGenre} />
              <label>
                Classroom
                <select
                  value={classId}
                  onChange={(event) => {
                    setClassId(event.target.value);
                    setSelected([]);
                  }}
                  required={audience !== "public"}
                >
                  <option value="">
                    {audience === "public"
                      ? "No classroom"
                      : "Choose a classroom"}
                  </option>
                  {home.data?.classes
                    .filter((c) => !c.archived)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </label>
            </div>
            <label>
              Who can participate?
              <select
                value={audience}
                onChange={(event) => setAudience(event.target.value)}
              >
                <option value="class">Everyone in this classroom</option>
                <option value="selected">Selected classroom writers</option>
                <option value="public">All signed-in writers</option>
              </select>
            </label>
            {audience === "public" && (
              <p className="notice">
                The activity description and prompts will be public. Stories
                stay private to signed-in participants until you publish them.
              </p>
            )}
            {audience === "selected" && (
              <fieldset>
                <legend>Choose writers</legend>
                {roster.data?.students
                  .filter((student) => student.active)
                  .map((student) => (
                    <label className="check-label" key={student.id}>
                      <input
                        type="checkbox"
                        checked={selected.includes(student.id)}
                        onChange={(event) =>
                          setSelected(
                            event.target.checked
                              ? [...selected, student.id]
                              : selected.filter((id) => id !== student.id),
                          )
                        }
                      />
                      {student.display_name}
                    </label>
                  ))}
              </fieldset>
            )}
          </section>
          <section className="card padded form-stack">
            <div className="section-heading">
              <h2>Story prompts</h2>
              <span className="tag">{prompts.length} starting points</span>
            </div>
            <div className="ai-idea">
              <label>
                Need a little inspiration?
                <input
                  value={theme}
                  onChange={(event) => setTheme(event.target.value)}
                  placeholder="A floating library, a lost letter, an unlikely friendship…"
                  maxLength={2000}
                />
              </label>
              <button
                type="button"
                className="button secondary"
                disabled={!theme.trim() || aiBusy || action.busy}
                onClick={generate}
              >
                <Sparkles size={17} />
                {aiBusy ? "Imagining…" : "Suggest prompts"}
              </button>
              <small>
                AI replaces the prompt list below. Review and edit before
                creating the activity.
              </small>
            </div>
            {prompts.map((prompt, index) => (
              <div className="prompt-builder form-stack" key={index}>
                <label>
                  Prompt {index + 1}
                  <textarea
                    rows={5}
                    value={prompt.body}
                    onChange={(event) =>
                      patch(index, { body: event.target.value })
                    }
                    required
                    minLength={1}
                    maxLength={8000}
                    placeholder="Write the opening that invites the next writer in…"
                  />
                </label>
                <label>
                  Optional word bank
                  <input
                    value={prompt.word_bank.join(", ")}
                    onChange={(event) =>
                      patch(index, {
                        word_bank: event.target.value
                          .split(",")
                          .map((word) => word.trimStart())
                          .slice(0, 100),
                      })
                    }
                    placeholder="lantern, whisper, rustling, beyond"
                    maxLength={4000}
                  />
                </label>
                <div className="actions">
                  <button
                    className="button secondary"
                    type="button"
                    disabled={!prompt.body.trim() || aiBusy || action.busy}
                    onClick={() => illustrate(index)}
                  >
                    <Sparkles size={15} />
                    Illustrate prompt
                  </button>
                  <label className="button secondary file-label">
                    <ImagePlus size={16} />
                    Upload image
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (file) upload(index, file);
                      }}
                    />
                  </label>
                  {prompt.image_path && (
                    <span className="tag">Illustration attached</span>
                  )}
                  {prompts.length > 1 && (
                    <button
                      type="button"
                      className="text-button"
                      onClick={() =>
                        setPrompts(prompts.filter((_, i) => i !== index))
                      }
                    >
                      Remove prompt
                    </button>
                  )}
                </div>
              </div>
            ))}
            <button
              type="button"
              className="button secondary"
              disabled={prompts.length >= 20}
              onClick={() =>
                setPrompts([
                  ...prompts,
                  { body: "", word_bank: [], image_path: null },
                ])
              }
            >
              <Plus size={16} />
              Add a starting point
            </button>
          </section>
        </div>
        <aside className="stack">
          <section className="card padded form-stack">
            <h3>Make room for everyone</h3>
            <div className="form-columns">
              <label>
                Minimum words
                <input
                  type="number"
                  value={minimum}
                  min={1}
                  max={2000}
                  onChange={(event) => setMinimum(Number(event.target.value))}
                  required
                />
              </label>
              <label>
                Maximum words
                <input
                  type="number"
                  value={maximum}
                  min={minimum}
                  max={2000}
                  onChange={(event) => setMaximum(Number(event.target.value))}
                  required
                />
              </label>
            </div>
            <label>
              Deadline <small>Optional · your local time</small>
              <input
                type="datetime-local"
                value={deadline}
                onChange={(event) => setDeadline(event.target.value)}
              />
            </label>
            <p className="muted">
              Writers take turns. Each contribution can be revised, and you can
              lock or close a story whenever you need to.
            </p>
          </section>
          <section className="card padded form-stack">
            <h3>Writing standards</h3>
            <p className="muted">
              Choose the standards you’ll look for when reviewing this activity.
            </p>
            <div className="standard-picker">
              {allStandards.data?.map((standard) => (
                <label className="check-label" key={standard.id}>
                  <input
                    type="checkbox"
                    checked={standards.includes(standard.id)}
                    onChange={(event) =>
                      setStandards(
                        event.target.checked
                          ? [...standards, standard.id]
                          : standards.filter((id) => id !== standard.id),
                      )
                    }
                  />
                  <span>
                    <b>{standard.code}</b>
                    <small>{standard.label}</small>
                  </span>
                </label>
              ))}
            </div>
            <Link to="/standards" className="text-button">
              Manage standards
            </Link>
          </section>
          {Boolean(action.error) && <ErrorBox error={action.error} />}
          <button
            className="button primary full"
            disabled={action.busy || aiBusy}
          >
            {action.busy ? "Creating…" : "Open this activity"}
            <ArrowRight size={17} />
          </button>
        </aside>
      </form>
    </>
  );
}
function PromptImage({ path }: { path: string | null }) {
  const image = useQuery({
    queryKey: ["image", path],
    queryFn: async () => {
      const result = await requireClient()
        .storage.from("writing-media")
        .createSignedUrl(path!, 3600);
      if (result.error) throw result.error;
      return result.data.signedUrl;
    },
    enabled: !!path,
    staleTime: 3000000,
  });
  return image.data ? (
    <img
      className="prompt-image"
      src={image.data}
      alt="Illustration for this writing prompt"
    />
  ) : null;
}
function EditPrompt({
  prompt,
  onClose,
  onSaved,
}: {
  prompt: Prompt;
  onClose: () => void;
  onSaved: () => Promise<unknown>;
}) {
  const [body, setBody] = useState(prompt.body);
  const [bank, setBank] = useState(prompt.word_bank.join(", "));
  const action = useAction();
  return (
    <Modal title="Edit the starting point" onClose={onClose}>
      <form
        className="form-stack"
        onSubmit={(event) => {
          event.preventDefault();
          action.run(
            () =>
              rpc("prompt_save", {
                p_prompt: prompt.id,
                p_body: body,
                p_bank: bank
                  .split(",")
                  .map((word) => word.trim())
                  .filter(Boolean),
                p_image: prompt.image_path,
                p_version: prompt.version,
              }),
            async () => {
              await onSaved();
              onClose();
            },
          );
        }}
      >
        <label>
          Prompt
          <textarea
            rows={8}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            required
            maxLength={8000}
          />
        </label>
        <label>
          Optional word bank
          <input
            value={bank}
            onChange={(event) => setBank(event.target.value)}
            maxLength={4000}
          />
        </label>
        <p className="muted">
          New stories use the updated prompt. Existing stories keep the starting
          point they began with.
        </p>
        {Boolean(action.error) && <ErrorBox error={action.error} />}
        <button className="button primary" disabled={action.busy}>
          Save starting point
        </button>
      </form>
    </Modal>
  );
}
function ActivitySettings({
  activity,
  standards,
  onClose,
  onSaved,
}: {
  activity: Activity;
  standards: Standard[];
  onClose: () => void;
  onSaved: () => Promise<unknown>;
}) {
  const [title, setTitle] = useState(activity.title);
  const [description, setDescription] = useState(activity.description);
  const [genre, setGenre] = useState(activity.genre);
  const [min, setMin] = useState(activity.min_words);
  const [max, setMax] = useState(activity.max_words);
  const [deadline, setDeadline] = useState(() => {
    if (!activity.deadline) return "";
    const date = new Date(activity.deadline);
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  });
  const [selected, setSelected] = useState(
    standards.map((standard) => standard.id),
  );
  const all = useQuery({ queryKey: ["standards"], queryFn: api.standards });
  const action = useAction();
  return (
    <Modal title="Activity settings" onClose={onClose}>
      <form
        className="form-stack"
        onSubmit={(event) => {
          event.preventDefault();
          action.run(
            () =>
              rpc("activity_save", {
                p_id: activity.id,
                p_data: {
                  ...activity,
                  title,
                  description,
                  genre,
                  min_words: min,
                  max_words: max,
                  standards: selected,
                },
              }),
            async () => {
              await onSaved();
              onClose();
            },
          );
        }}
      >
        <label>
          Title
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            required
            maxLength={140}
          />
        </label>
        <label>
          Instructions
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={4}
            maxLength={4000}
          />
        </label>
        <GenreSelect value={genre} onChange={setGenre} />
        <div className="form-columns">
          <label>
            Minimum words
            <input
              type="number"
              min={1}
              max={2000}
              value={min}
              onChange={(event) => setMin(Number(event.target.value))}
              required
            />
          </label>
          <label>
            Maximum words
            <input
              type="number"
              min={min}
              max={2000}
              value={max}
              onChange={(event) => setMax(Number(event.target.value))}
              required
            />
          </label>
        </div>
        <label>
          Deadline · your local time
          <input
            type="datetime-local"
            value={deadline}
            onChange={(event) => setDeadline(event.target.value)}
          />
        </label>
        <fieldset>
          <legend>Activity standards</legend>
          {all.data?.map((standard) => (
            <label className="check-label" key={standard.id}>
              <input
                type="checkbox"
                checked={selected.includes(standard.id)}
                onChange={(event) =>
                  setSelected(
                    event.target.checked
                      ? [...selected, standard.id]
                      : selected.filter((id) => id !== standard.id),
                  )
                }
              />
              <span>
                {standard.code} · {standard.label}
              </span>
            </label>
          ))}
        </fieldset>
        {Boolean(action.error) && <ErrorBox error={action.error} />}
        <button className="button primary" disabled={action.busy}>
          Save activity
        </button>
      </form>
    </Modal>
  );
}
export function ActivityPage() {
  const [editingPrompt, setEditingPrompt] = useState<Prompt | null>(null);
  const [settings, setSettings] = useState(false);
  const { id = "" } = useParams();
  const { profile } = useSession();
  const [cursor, setCursor] = useState<{ date: string; id: string } | null>(
    null,
  );
  const query = useQuery({
    queryKey: ["activity", id, cursor],
    queryFn: () => api.activity(id, cursor?.date, cursor?.id),
  });
  const action = useAction();
  const cache = useQueryClient();
  if (query.isPending) return <Busy />;
  if (query.error)
    return <ErrorBox error={query.error} retry={() => query.refetch()} />;
  const { activity, prompts, threads, standards } = query.data!;
  const refresh = () =>
    Promise.all([
      cache.invalidateQueries({ queryKey: ["activity", id] }),
      cache.invalidateQueries({ queryKey: ["home"] }),
      cache.invalidateQueries({ queryKey: ["library"] }),
    ]);
  const owner = activity.owner_id === profile?.id;
  const open =
    activity.status === "active" &&
    (!activity.deadline || new Date(activity.deadline) > new Date());
  return (
    <>
      <Link to="/" className="back-link">
        <ArrowLeft size={15} />
        Writing desk
      </Link>
      <div className="page-heading">
        <div>
          <span className="eyebrow">
            {activity.genre} ·{" "}
            {activity.audience === "public"
              ? "Open writing community"
              : "CLASSROOM WRITING"}
          </span>
          <h1>{activity.title}</h1>
          <p className="preserve">{activity.description}</p>
          <div className="actions">
            <span className="tag">
              {activity.min_words}–{activity.max_words} words per turn
            </span>
            <span className="tag">{dateLabel(activity.deadline)}</span>
            <span className={`status ${activity.status}`}>
              {open ? "Open for writing" : "Closed for writing"}
            </span>
          </div>
        </div>
        {owner && (
          <div className="actions">
            <button
              className="button secondary"
              onClick={() => setSettings(true)}
            >
              Activity settings
            </button>
            <button
              className="button secondary"
              disabled={action.busy}
              onClick={() =>
                action.run(
                  () =>
                    rpc("activity_save", {
                      p_id: id,
                      p_data: {
                        ...activity,
                        status:
                          activity.status === "active" ? "closed" : "active",
                      },
                    }),
                  async () => {
                    await query.refetch();
                    await cache.invalidateQueries({ queryKey: ["home"] });
                  },
                )
              }
            >
              {activity.status === "active"
                ? "Close activity"
                : "Reopen activity"}
            </button>
          </div>
        )}
      </div>
      {Boolean(action.error) && <ErrorBox error={action.error} />}
      <section className="section">
        <div className="section-heading">
          <h2>Choose your beginning.</h2>
          <span className="muted">
            {prompts.length} {prompts.length === 1 ? "prompt" : "prompts"}
          </span>
        </div>
        <div className="prompt-grid">
          {prompts.map((prompt, index) => (
            <article className="prompt-card card" key={prompt.id}>
              <PromptImage path={prompt.image_path} />
              <div className="padded">
                <span className="eyebrow">
                  STARTING POINT {String(index + 1).padStart(2, "0")}
                </span>
                <p className="prompt-body">{prompt.body}</p>
                {owner && (
                  <button
                    className="text-button"
                    onClick={() => setEditingPrompt(prompt)}
                  >
                    Edit starting point
                  </button>
                )}
                {!!prompt.word_bank.length && (
                  <div className="word-bank">
                    {prompt.word_bank.filter(Boolean).map((word, i) => (
                      <span className="tag" key={i}>
                        {word}
                      </span>
                    ))}
                  </div>
                )}
                <Link
                  className={`button ${open ? "primary" : "secondary"}`}
                  to={`/activities/${id}/write?prompt=${prompt.id}`}
                  aria-disabled={!open}
                  onClick={(event) => {
                    if (!open) event.preventDefault();
                  }}
                >
                  <Feather size={17} />
                  Start a story
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>
      <section className="section">
        <div className="section-heading">
          <h2>Stories taking shape.</h2>
          <button className="text-button" onClick={() => query.refetch()}>
            Refresh
          </button>
        </div>
        <div className="story-list">
          {threads.map((thread) => (
            <Link
              className="story-row card"
              to={`/stories/${thread.id}`}
              key={thread.id}
            >
              <span className="story-mark">
                <Feather size={23} />
              </span>
              <div>
                <h3>{thread.title}</h3>
                <p>
                  {thread.segment_count} turns · {thread.total_words} words ·
                  Updated {dateLabel(thread.updated_at)}
                </p>
              </div>
              <div className="actions">
                {thread.published && <span className="tag">Published</span>}
                {thread.locked && <span className="tag">Locked</span>}
                <ArrowRight size={18} />
              </div>
            </Link>
          ))}
        </div>
        {!threads.length && (
          <Empty title="Be the first voice in this story">
            Choose a starting point above and begin something wonderful.
          </Empty>
        )}
        <div className="actions">
          {cursor && (
            <button
              className="button secondary"
              onClick={() => setCursor(null)}
            >
              First page
            </button>
          )}
          {threads.length === 30 && (
            <button
              className="button secondary"
              onClick={() => {
                const last = threads.at(-1)!;
                setCursor({ date: last.created_at, id: last.id });
              }}
            >
              Next stories
            </button>
          )}
        </div>
      </section>
      {!!standards.length && (
        <details className="card padded">
          <summary>Writing goals for this activity</summary>
          {standards.map((standard: Standard) => (
            <p key={standard.id}>
              <b>{standard.code}</b> {standard.label}
            </p>
          ))}
        </details>
      )}
      {editingPrompt && (
        <EditPrompt
          prompt={editingPrompt}
          onClose={() => setEditingPrompt(null)}
          onSaved={refresh}
        />
      )}
      {settings && (
        <ActivitySettings
          activity={activity}
          standards={standards}
          onClose={() => setSettings(false)}
          onSaved={refresh}
        />
      )}
    </>
  );
}
export { PromptImage };
