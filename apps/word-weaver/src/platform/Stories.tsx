import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  ArrowLeft,
  Feather,
  Sparkles,
  Download,
  Flag,
  Bookmark,
  RefreshCw,
  Lock,
  Globe,
  Pencil,
} from "lucide-react";
import { api, rpc } from "./api";
import { useSession } from "./session";
import { useDraft } from "./drafts";
import { useAction } from "./actions";
import { Busy, ErrorBox, Modal, dateLabel, Empty } from "./ui";
import type {
  WritingActivity,
  Prompt,
  Thread,
  Feedback,
  Segment,
} from "./types";
const words = (value: string) =>
  value.trim().split(/\s+/).filter(Boolean).length;
function downloadText(title: string, text: string) {
  const url = URL.createObjectURL(
    new Blob([text], { type: "text/plain;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `${title.replace(/[^a-z0-9 -]/gi, "").slice(0, 80) || "my-writing"}.txt`;
  link.click();
  URL.revokeObjectURL(url);
}
export function Composer({
  activity,
  prompts,
  thread,
  onSaved,
}: {
  activity: WritingActivity;
  prompts: Prompt[];
  thread?: Thread;
  onSaved: (id: string) => Promise<void> | void;
}) {
  const [params] = useSearchParams();
  const kind = thread ? "continue" : "start";
  const scope = thread?.id || activity.id;
  const draft = useDraft(
    kind,
    scope,
    params.get("prompt") || prompts[0]?.id || null,
  );
  const action = useAction();
  const [feedback, setFeedback] = useState<{
    content: string;
    result: Feedback;
  } | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<unknown>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const cache = useQueryClient();
  const currentPrompt =
    prompts.find((prompt) => prompt.id === draft.draft.promptId) || prompts[0];
  const count = words(draft.draft.content);
  const valid = count >= activity.min_words && count <= activity.max_words;
  const contentRef = useRef(draft.draft.content);
  contentRef.current = draft.draft.content;
  const check = async () => {
    setAiBusy(true);
    setAiError(null);
    const content = draft.draft.content;
    try {
      const result = await api.ai<Feedback>("feedback", {
        activityId: activity.id,
        content,
      });
      if (contentRef.current === content) setFeedback({ content, result });
    } catch (error) {
      setAiError(error);
    } finally {
      setAiBusy(false);
    }
  };
  const insert = (word: string) => {
    const element = textarea.current;
    if (!element) return;
    const start = element.selectionStart,
      end = element.selectionEnd;
    const value = draft.draft.content;
    const prefix = start && !/\s/.test(value[start - 1]) ? " " : "";
    const suffix = end < value.length && !/\s/.test(value[end]) ? " " : "";
    const text = prefix + word + suffix;
    draft.change({ content: value.slice(0, start) + text + value.slice(end) });
    requestAnimationFrame(() => {
      element.focus();
      element.setSelectionRange(start + text.length, start + text.length);
    });
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    action.run(async () => {
      if (!valid || !currentPrompt)
        throw new Error("Check your prompt and the activity word limits.");
      await draft.saveNow();
      const id = thread
        ? await rpc<string>("append_story", {
            p_thread: thread.id,
            p_content: draft.draft.content,
            p_version: thread.version,
            p_request: draft.draft.requestId,
          })
        : await rpc<string>("start_story", {
            p_activity: activity.id,
            p_prompt: currentPrompt.id,
            p_prompt_version: currentPrompt.version,
            p_title: draft.draft.title,
            p_content: draft.draft.content,
            p_request: draft.draft.requestId,
          });
      draft.clear();
      await cache.invalidateQueries({ queryKey: ["home"] });
      await cache.invalidateQueries({ queryKey: ["library"] });
      await cache.invalidateQueries({ queryKey: ["activity", activity.id] });
      await onSaved(thread?.id || id);
    });
  };
  if (!draft.ready) return <Busy text="Recovering your draft…" />;
  return (
    <form className="composer-layout" onSubmit={submit}>
      <div className="card padded form-stack">
        <div className="section-heading">
          <div>
            <span className="eyebrow">YOUR TURN</span>
            <h2>
              {thread ? "What happens next?" : "Give your story a beginning."}
            </h2>
          </div>
          <button
            className="icon-button"
            type="button"
            aria-label="Download a copy of your draft"
            onClick={() =>
              downloadText(draft.draft.title || "My draft", draft.draft.content)
            }
          >
            <Download size={19} />
          </button>
        </div>
        {!thread && (
          <>
            <label>
              Starting point
              <select
                value={currentPrompt?.id || ""}
                onChange={(event) =>
                  draft.change({ promptId: event.target.value })
                }
              >
                {prompts.map((prompt, index) => (
                  <option key={prompt.id} value={prompt.id}>
                    Prompt {index + 1} · {prompt.body.slice(0, 70)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Story title
              <input
                value={draft.draft.title}
                onChange={(event) =>
                  draft.change({ title: event.target.value })
                }
                maxLength={140}
                required
                placeholder="Give this adventure a name"
              />
            </label>
          </>
        )}
        <label className="editor-label">
          {thread ? "Your contribution" : "Your opening"}
          <textarea
            className="writing-editor"
            ref={textarea}
            value={draft.draft.content}
            onChange={(event) => draft.change({ content: event.target.value })}
            rows={14}
            maxLength={16000}
            required
            spellCheck
            placeholder="There’s no perfect first sentence. Just begin…"
          />
        </label>
        <div className="editor-footer">
          <span className={valid ? "valid" : "muted"}>
            {count} words · {activity.min_words}–{activity.max_words} required
          </span>
          <span role="status">{draft.status}</span>
        </div>
        {draft.conflict && (
          <div className="notice">
            <p>
              A different version exists. Download a copy if you’d like to
              compare before choosing.
            </p>
            <div className="actions">
              <button
                type="button"
                className="button secondary"
                onClick={() => action.run(() => draft.resolveConflict(true))}
              >
                Keep this draft
              </button>
              <button
                type="button"
                className="button secondary"
                onClick={() => action.run(() => draft.resolveConflict(false))}
              >
                Use saved draft
              </button>
            </div>
          </div>
        )}
        {Boolean(action.error) && <ErrorBox error={action.error} />}
        <div className="actions spread">
          <button
            type="button"
            className="text-button"
            onClick={() => draft.retry()}
          >
            Retry draft sync
          </button>
          <button
            className="button primary"
            disabled={action.busy || !valid || draft.conflict}
          >
            {action.busy
              ? "Adding your voice…"
              : thread
                ? "Add to the story"
                : "Begin this story"}
            <Feather size={17} />
          </button>
        </div>
      </div>
      <aside className="stack">
        <div className="card padded">
          <span className="eyebrow">THE STARTING POINT</span>
          <p className="prompt-body small">{currentPrompt?.body}</p>
          {!!currentPrompt?.word_bank.length && (
            <>
              <h4>A few words to spark an idea</h4>
              <div className="word-bank">
                {currentPrompt.word_bank.filter(Boolean).map((word, index) => (
                  <button
                    type="button"
                    key={index}
                    className="word-chip"
                    onClick={() => insert(word)}
                  >
                    {word}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
        <div className="card padded writing-tips">
          <h3>Leave a thread to follow.</h3>
          <ul>
            <li>Build on what came before.</li>
            <li>Give a character something to want.</li>
            <li>Let details and dialogue set the scene.</li>
            <li>Leave room for the next imagination.</li>
          </ul>
        </div>
        <div className="card padded form-stack">
          <span className="eyebrow">
            <Sparkles size={15} />A LITTLE SUPPORT
          </span>
          <h3>Another perspective.</h3>
          <p className="muted">
            Ask for encouraging feedback and ideas for revision. AI feedback is
            optional, and your teacher makes the assessment.
          </p>
          <button
            type="button"
            className="button secondary"
            disabled={aiBusy || count < 5}
            onClick={check}
          >
            {aiBusy ? "Reading your draft…" : "Get writing feedback"}
          </button>
          {Boolean(aiError) && <ErrorBox error={aiError} />}{" "}
          {feedback && feedback.content === draft.draft.content && (
            <div className="feedback">
              <p>{feedback.result.overall_feedback}</p>
              <h4>What’s working</h4>
              <ul>
                {feedback.result.strengths.map((text, index) => (
                  <li key={index}>{text}</li>
                ))}
              </ul>
              <h4>Try next</h4>
              <ul>
                {feedback.result.improvements.map((text, index) => (
                  <li key={index}>{text}</li>
                ))}
              </ul>
              {feedback.result.safety === "review" && (
                <p className="notice">
                  Your teacher may be able to help with this draft.
                </p>
              )}
            </div>
          )}
        </div>
      </aside>
    </form>
  );
}
export function WritePage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const data = useQuery({
    queryKey: ["activity", id],
    queryFn: () => api.activity(id),
  });
  if (data.isPending) return <Busy />;
  if (data.error) return <ErrorBox error={data.error} />;
  const { activity, prompts } = data.data!;
  const closed =
    activity.status !== "active" ||
    (activity.deadline && new Date(activity.deadline) <= new Date());
  return (
    <>
      <Link className="back-link" to={`/activities/${id}`}>
        <ArrowLeft size={15} />
        {activity.title}
      </Link>
      {closed ? (
        <Empty title="This activity is closed">
          You can still read the stories. Your saved draft will be here if your
          teacher reopens the activity.
        </Empty>
      ) : (
        <Composer
          activity={activity}
          prompts={prompts}
          onSaved={(story) => navigate(`/stories/${story}`)}
        />
      )}
    </>
  );
}
function EditContribution({
  segment,
  onClose,
  onSaved,
}: {
  segment: Segment;
  onClose: () => void;
  onSaved: () => Promise<unknown>;
}) {
  const { profile } = useSession();
  const key = `ww:edit:${profile!.id}:${segment.id}`;
  const initial = (() => {
    try {
      const value = JSON.parse(localStorage.getItem(key) || "null");
      return value &&
        typeof value.content === "string" &&
        Number.isInteger(value.version)
        ? value
        : { content: segment.content, version: segment.version };
    } catch {
      return { content: segment.content, version: segment.version };
    }
  })();
  const [content, setContent] = useState<string>(initial.content);
  const [version, setVersion] = useState<number>(initial.version);
  const action = useAction();
  const [storageError, setStorageError] = useState(false);
  const change = (value: string) => {
    setContent(value);
    try {
      localStorage.setItem(key, JSON.stringify({ content: value, version }));
    } catch {
      setStorageError(true);
    }
  };
  const save = (event: FormEvent) => {
    event.preventDefault();
    action.run(
      () =>
        rpc("edit_segment", {
          p_segment: segment.id,
          p_content: content,
          p_version: version,
        }),
      async () => {
        localStorage.removeItem(key);
        await onSaved();
        onClose();
      },
    );
  };
  return (
    <Modal title="Revise your contribution" onClose={onClose}>
      <form className="form-stack" onSubmit={save}>
        <p className="muted">
          Your previous version is preserved. An edit returns the contribution
          to your teacher’s review queue and removes any public publication
          until the teacher approves it again.
        </p>
        {version !== segment.version && (
          <div className="notice">
            Your saved edit is based on an older version.
            <div className="actions">
              <button
                className="button secondary"
                type="button"
                onClick={() => {
                  setVersion(segment.version);
                  setContent(segment.content);
                }}
              >
                Use the latest writing
              </button>
              <button
                className="button secondary"
                type="button"
                onClick={() => setVersion(segment.version)}
              >
                Keep my edit against the latest version
              </button>
            </div>
          </div>
        )}
        <label>
          Your writing
          <textarea
            rows={12}
            value={content}
            onChange={(event) => change(event.target.value)}
            maxLength={16000}
            required
          />
        </label>
        {storageError && (
          <p role="alert">
            Device storage is unavailable. Download a copy before closing.
          </p>
        )}
        {Boolean(action.error) && <ErrorBox error={action.error} />}
        <div className="actions">
          <button
            className="button secondary"
            type="button"
            onClick={() => downloadText("My revision", content)}
          >
            Download a copy
          </button>
          <button
            className="text-button"
            type="button"
            onClick={() => {
              localStorage.removeItem(key);
              onClose();
            }}
          >
            Discard saved edit
          </button>
          <button
            className="button primary"
            disabled={action.busy || version !== segment.version}
          >
            {action.busy ? "Saving…" : "Save revision"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
export function StoryPage() {
  const { id = "" } = useParams();
  const { profile } = useSession();
  const cache = useQueryClient();
  const [writing, setWriting] = useState(false);
  const [editing, setEditing] = useState<Segment | null>(null);
  const [reporting, setReporting] = useState<Segment | null>(null);
  const [reason, setReason] = useState("");
  const [publish, setPublish] = useState(false);
  const action = useAction();
  const data = useInfiniteQuery({
    queryKey: ["story", id, profile?.id],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => api.story(id, pageParam),
    getNextPageParam: (last) =>
      last.segments.length === 100 ? last.segments.at(-1)!.sequence : undefined,
  });
  useEffect(() => {
    const first = data.data?.pages[0];
    if (first?.subscribed)
      rpc("subscribe", { p_thread: id, p_subscribed: true }).catch(() => {});
  }, [id, data.data?.pages[0]?.subscribed]);
  if (data.isPending) return <Busy />;
  if (data.error)
    return <ErrorBox error={data.error} retry={() => data.refetch()} />;
  const story = data.data!.pages[0];
  const { thread, activity, prompt } = story;
  const segments = data.data!.pages.flatMap((page) => page.segments);
  const last = segments.at(-1);
  const allLoaded = segments.length >= thread.segment_count;
  const open =
    story.can_write &&
    activity.status === "active" &&
    !thread.locked &&
    (!activity.deadline || new Date(activity.deadline) > new Date());
  const moderate = (args: Record<string, unknown>) =>
    action.run(
      () =>
        rpc("moderate", {
          p_thread: id,
          p_segment: null,
          p_hidden: null,
          p_locked: null,
          p_published: false,
          ...args,
        }),
      async () => {
        setPublish(false);
        await Promise.all([
          data.refetch(),
          cache.invalidateQueries({ queryKey: ["home"] }),
          cache.invalidateQueries({ queryKey: ["library"] }),
        ]);
      },
    );
  return (
    <>
      <Link
        className="back-link"
        to={story.can_write ? `/activities/${activity.id}` : "/library"}
      >
        <ArrowLeft size={15} />
        {story.can_write ? activity.title : "Story shelf"}
      </Link>
      <div className="story-heading">
        <span className="eyebrow">
          A STORY IN {thread.segment_count}{" "}
          {thread.segment_count === 1 ? "TURN" : "TURNS"}
        </span>
        <h1>{thread.title}</h1>
        <p>
          {thread.total_words.toLocaleString()} words · Updated{" "}
          {dateLabel(thread.updated_at)}
          {thread.published ? " · Shared on the public shelf" : ""}
        </p>
        <div className="actions center">
          {story.can_write && (
            <button
              className="button secondary"
              disabled={action.busy}
              onClick={() =>
                action.run(
                  () =>
                    rpc("subscribe", {
                      p_thread: id,
                      p_subscribed: !story.subscribed,
                    }),
                  () => data.refetch().then(() => {}),
                )
              }
            >
              <Bookmark size={16} />
              {story.subscribed ? "Following story" : "Follow story"}
            </button>
          )}
          <button className="button secondary" onClick={() => data.refetch()}>
            <RefreshCw size={16} />
            Refresh
          </button>
          {allLoaded && (
            <button
              className="button secondary"
              onClick={() =>
                downloadText(
                  thread.title,
                  `${thread.title}\n\n${segments.map((segment) => (segment.hidden ? "[Hidden by teacher]" : segment.content)).join("\n\n")}`,
                )
              }
            >
              <Download size={16} />
              Save story
            </button>
          )}
          {story.can_moderate && (
            <>
              <button
                className="button secondary"
                disabled={action.busy}
                onClick={() =>
                  moderate({ p_locked: !thread.locked, p_published: false })
                }
              >
                <Lock size={16} />
                {thread.locked ? "Unlock story" : "Lock story"}
              </button>
              <button
                className="button secondary"
                disabled={action.busy}
                onClick={() =>
                  thread.published
                    ? moderate({ p_published: false })
                    : setPublish(true)
                }
              >
                <Globe size={16} />
                {thread.published
                  ? "Remove from public shelf"
                  : "Publish story"}
              </button>
            </>
          )}
        </div>
      </div>
      {Boolean(action.error) && <ErrorBox error={action.error} />}
      <div className="reading-layout">
        <aside className="reading-aside">
          <span className="eyebrow">THE SPARK</span>
          <p>{prompt.body}</p>
          <span className="tag">{activity.genre}</span>
          {thread.locked && (
            <p className="notice">This story is locked for writing.</p>
          )}
        </aside>
        <div className="reading-paper">
          {segments.map((segment) => (
            <article
              className={`story-segment ${segment.hidden ? "hidden-segment" : ""}`}
              key={segment.id}
            >
              <div className="segment-heading">
                <span>
                  <b>{String(segment.sequence).padStart(2, "0")}</b>{" "}
                  {segment.author_name}
                </span>
                <div className="actions">
                  {segment.is_own && open && (
                    <button
                      className="text-button"
                      onClick={() => setEditing(segment)}
                    >
                      <Pencil size={14} />
                      Revise
                    </button>
                  )}
                  {story.can_write && (
                    <button
                      className="icon-button"
                      aria-label={`Report contribution ${segment.sequence}`}
                      onClick={() => {
                        setReporting(segment);
                        setReason("");
                      }}
                    >
                      <Flag size={15} />
                    </button>
                  )}
                  {story.can_moderate && (
                    <button
                      className="text-button"
                      disabled={action.busy}
                      onClick={() =>
                        moderate({
                          p_segment: segment.id,
                          p_hidden: !segment.hidden,
                        })
                      }
                    >
                      {segment.hidden ? "Restore" : "Hide"}
                    </button>
                  )}
                </div>
              </div>
              <p className="story-text">
                {segment.hidden && !story.can_moderate && !segment.is_own
                  ? "[Hidden by teacher]"
                  : segment.content}
              </p>
              {segment.review && (
                <details className="teacher-feedback" open>
                  <summary>
                    {segment.review.reviewed_version !== segment.version
                      ? "Feedback on a previous version"
                      : segment.review.decision === "revise"
                        ? "Your teacher invites you to revise"
                        : "A note from your teacher"}
                  </summary>
                  <p>
                    {segment.review.feedback ||
                      "Your teacher has reviewed this contribution."}
                  </p>
                  <div className="word-bank">
                    {Object.entries(segment.review.rubric).map(
                      ([key, value]) => (
                        <span className="tag" key={key}>
                          {key}: {value}/4
                        </span>
                      ),
                    )}
                  </div>
                </details>
              )}
            </article>
          ))}
          {data.hasNextPage && (
            <button
              className="button secondary full"
              disabled={data.isFetchingNextPage}
              onClick={() => data.fetchNextPage()}
            >
              {data.isFetchingNextPage ? "Loading…" : "Read the next 100 turns"}
            </button>
          )}
        </div>
      </div>
      {!profile && (
        <div className="quiet-callout">
          <p>Your voice could be part of the next story.</p>
          <Link className="button primary" to="/signin">
            Join the writing community
          </Link>
        </div>
      )}
      {open && allLoaded && (
        <section className="section">
          {last?.is_own ? (
            <div className="notice">
              You wrote the last turn. Leave a little room for another
              imagination before continuing.
            </div>
          ) : writing ? (
            <>
              <div className="section-heading">
                <h2>Your voice, next.</h2>
                <button
                  className="text-button"
                  onClick={() => setWriting(false)}
                >
                  Close editor · draft stays saved
                </button>
              </div>
              <Composer
                activity={activity}
                prompts={[prompt]}
                thread={thread}
                onSaved={async () => {
                  setWriting(false);
                  await data.refetch();
                }}
              />
            </>
          ) : (
            <div className="continue-card">
              <Feather size={28} />
              <h2>Where does the story go from here?</h2>
              <p>Add a surprise, follow a detail, or open a new door.</p>
              <button
                className="button primary"
                onClick={() => setWriting(true)}
              >
                Take the next turn{" "}
                <ArrowLeft className="arrow-forward" size={17} />
              </button>
            </div>
          )}
        </section>
      )}
      {editing && (
        <EditContribution
          segment={editing}
          onClose={() => setEditing(null)}
          onSaved={() => data.refetch()}
        />
      )}
      {reporting && (
        <Modal
          title="Ask your teacher to take a look"
          onClose={() => setReporting(null)}
        >
          <form
            className="form-stack"
            onSubmit={(event) => {
              event.preventDefault();
              action.run(
                () =>
                  rpc("report_segment", {
                    p_segment: reporting.id,
                    p_reason: reason,
                  }),
                () => {
                  setReporting(null);
                  action.setMessage("Your teacher has received the report.");
                },
              );
            }}
          >
            <label>
              What needs attention?
              <textarea
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                minLength={3}
                maxLength={1000}
                rows={4}
                required
              />
            </label>
            {Boolean(action.error) && <ErrorBox error={action.error} />}
            <button className="button primary" disabled={action.busy}>
              Send report to teacher
            </button>
          </form>
        </Modal>
      )}
      {publish && (
        <Modal
          title="Share this story with the world?"
          onClose={() => setPublish(false)}
        >
          <p>
            The story text and prompt will be visible to anyone with the link.
            Student names and teacher feedback stay private. Read the complete
            story and resolve reports before sharing.
          </p>
          <p>
            New contributions and edits remove the story from the public shelf
            until you approve it again.
          </p>
          <button
            className="button primary"
            disabled={action.busy}
            onClick={() => moderate({ p_published: true })}
          >
            Publish to the story shelf
          </button>
          {Boolean(action.error) && <ErrorBox error={action.error} />}
        </Modal>
      )}
      {action.message && (
        <p className="notice" role="status">
          {action.message}
        </p>
      )}
    </>
  );
}
