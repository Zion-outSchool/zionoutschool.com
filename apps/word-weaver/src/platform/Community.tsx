import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  BookOpen,
  Feather,
  Sparkles,
  Upload,
  Download,
} from "lucide-react";
import { api, rpc, requireClient } from "./api";
import { useSession } from "./session";
import { useAction } from "./actions";
import { Busy, ErrorBox, Empty, dateLabel, downloadCsv } from "./ui";
import type { Standard } from "./types";
import { portalMode } from "./portal-config";
export function LibraryPage() {
  const [cursor, setCursor] = useState<{ date: string; id: string } | null>(
    null,
  );
  const query = useQuery({
    queryKey: ["library", cursor],
    queryFn: () => api.library(cursor?.date, cursor?.id),
  });
  if (query.isPending) return <Busy />;
  if (query.error)
    return <ErrorBox error={query.error} retry={() => query.refetch()} />;
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">THE STORY SHELF</span>
          <h1>Imagination, passed on.</h1>
          <p>
            Prompts to begin with. Stories to get lost in. Shared by teachers,
            written together.
          </p>
        </div>
      </div>
      <section className="section">
        <h2>Stories worth a little wandering.</h2>
        <div className="activity-grid">
          {query.data!.stories.map((story) => (
            <Link
              className="card shelf-story"
              to={`/stories/${story.id}`}
              key={story.id}
            >
              <Feather size={30} />
              <h3>{story.title}</h3>
              <p>
                {story.segment_count} voices in the relay · {story.total_words}{" "}
                words
              </p>
              <span className="text-button">
                Read the story <ArrowRight size={16} />
              </span>
            </Link>
          ))}
        </div>
        {!query.data!.stories.length && (
          <Empty title="A shelf waiting to be filled">
            Stories appear here when their teachers choose to publish them.
          </Empty>
        )}
      </section>
      <section className="section">
        <h2>Open invitations to write.</h2>
        <div className="activity-grid">
          {query.data!.activities.map((activity) => (
            <Link
              to={`/activities/${activity.id}`}
              className="activity-card card"
              key={activity.id}
            >
              <span className="tag">{activity.genre}</span>
              <div className="activity-illustration" aria-hidden="true">
                <BookOpen size={42} />
                <i />
                <i />
              </div>
              <h3>{activity.title}</h3>
              <p>{activity.description}</p>
              <span className="text-button">
                Explore the starting points <ArrowRight size={16} />
              </span>
            </Link>
          ))}
        </div>
        {!query.data!.activities.length && (
          <Empty title="The next adventure is coming">
            Public writing activities will appear here.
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
          {query.data!.activities.length === 30 && (
            <button
              className="button secondary"
              onClick={() => {
                const last = query.data!.activities.at(-1)!;
                setCursor({ date: last.created_at, id: last.id });
              }}
            >
              More activities
            </button>
          )}
        </div>
      </section>
    </>
  );
}
export function FeedPage() {
  const { profile } = useSession();
  const query = useQuery({
    queryKey: ["feed", profile?.id],
    queryFn: () =>
      rpc<
        {
          id: string;
          title: string;
          updated_at: string;
          segment_count: number;
          total_words: number;
          unread: boolean;
        }[]
      >("feed"),
    refetchInterval: 60000,
    refetchIntervalInBackground: false,
  });
  if (query.isPending) return <Busy />;
  if (query.error)
    return <ErrorBox error={query.error} retry={() => query.refetch()} />;
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">FOLLOW THE THREAD</span>
          <h1>The stories you’re part of.</h1>
          <p>New turns, fresh surprises, and worlds that keep growing.</p>
        </div>
        <button className="button secondary" onClick={() => query.refetch()}>
          Refresh
        </button>
      </div>
      <div className="story-list">
        {query.data!.map((story) => (
          <Link
            className="story-row card"
            key={story.id}
            to={`/stories/${story.id}`}
          >
            <span className="story-mark">
              <Feather size={22} />
            </span>
            <div>
              <h3>{story.title}</h3>
              <p>
                {story.segment_count} turns · {story.total_words} words ·{" "}
                {dateLabel(story.updated_at)}
              </p>
            </div>
            {story.unread && <span className="tag new">New writing</span>}
            <ArrowRight size={18} />
          </Link>
        ))}
      </div>
      {!query.data!.length && (
        <Empty title="Follow a story, find a thread">
          Stories you start, contribute to, or follow appear here.
        </Empty>
      )}
    </>
  );
}
function JoinClass() {
  const [code, setCode] = useState("");
  const [token, setToken] = useState("");
  const action = useAction();
  const cache = useQueryClient();
  return (
    <form
      className="card padded form-stack"
      onSubmit={(event) => {
        event.preventDefault();
        action.run(
          () => rpc("join_class", { p_code: code, p_token: token }),
          async () => {
            setCode("");
            setToken("");
            await cache.invalidateQueries({ queryKey: ["home"] });
            action.setMessage(
              "You have joined your classroom. Find its activities on your writing desk.",
            );
          },
        );
      }}
    >
      <h2>{portalMode ? "Join a writing classroom" : "Join another classroom"}</h2>
      <p className="muted">
        Use the class code and a fresh invitation from your teacher. You keep
        {portalMode ? "your existing school account." : "the same account and username."}
      </p>
      <label>
        Class code
        <input
          value={code}
          onChange={(event) => setCode(event.target.value.toUpperCase())}
          required
          maxLength={20}
        />
      </label>
      <label>
        Invitation code
        <input
          value={token}
          onChange={(event) => setToken(event.target.value.trim())}
          required
          minLength={40}
          maxLength={40}
        />
      </label>
      {Boolean(action.error) && <ErrorBox error={action.error} />}
      <p role="status">{action.message}</p>
      <button className="button primary" disabled={action.busy}>
        Join classroom
      </button>
    </form>
  );
}
export function ProfilePage() {
  const { profile, logout } = useSession();
  const [name, setName] = useState(profile!.display_name);
  const cache = useQueryClient();
  const action = useAction();
  const submit = (event: FormEvent) => {
    event.preventDefault();
    action.run(
      () => rpc("profile_save", { p_name: name }),
      async () => {
        await cache.invalidateQueries({ queryKey: ["profile"] });
        action.setMessage("Your name has been updated.");
      },
    );
  };
  return (
    <div className="narrow">
      <span className="eyebrow">YOUR PROFILE</span>
      <h1>Your name on the page.</h1>
      <form className="card padded form-stack" onSubmit={submit}>
        {portalMode ? <div><h2>{profile!.display_name}</h2><p>Your name and sign-in are managed through your school account.</p></div> : <label>
          Display name
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={80}
            required
          />
        </label>}
        <p className="muted">
          Role: {profile!.role}. Your display name is visible in your classroom.
          Public stories use anonymous writer labels.
        </p>
        {Boolean(action.error) && <ErrorBox error={action.error} />}
        <p role="status">{action.message}</p>
        {!portalMode && <button className="button primary" disabled={action.busy}>
          Save profile
        </button>}
        <button
          className="button secondary"
          type="button"
          onClick={() => action.run(logout)}
        >
          Sign out
        </button>
      </form>
      {profile?.role === "student" && (
        <section className="section">
          <JoinClass />
        </section>
      )}
    </div>
  );
}
export function StandardsPage() {
  const query = useQuery({ queryKey: ["standards"], queryFn: api.standards });
  const [source, setSource] = useState("");
  const [candidates, setCandidates] = useState<Partial<Standard>[]>([]);
  const [code, setCode] = useState("");
  const [label, setLabel] = useState("");
  const action = useAction();
  const { profile } = useSession();
  if (profile?.role !== "teacher")
    return <Empty title="Standards are managed by teachers" />;
  const extract = (file?: File) =>
    action.run(async () => {
      let filePath: string | undefined;
      try {
        if (file) {
          if (file.size > 5 * 1024 * 1024 || file.type !== "application/pdf")
            throw new Error("Choose a PDF under 5 MB.");
          const magic = await file.slice(0, 4).text();
          if (magic !== "%PDF") throw new Error("This file is not a PDF.");
          filePath = `${profile.id}/${crypto.randomUUID()}.pdf`;
          const upload = await requireClient()
            .storage.from("writing-documents")
            .upload(filePath, file, { contentType: "application/pdf" });
          if (upload.error) throw upload.error;
        }
        const result = await api.ai<{ standards: Partial<Standard>[] }>(
          "standards",
          { content: source, filePath },
        );
        setCandidates(result.standards);
      } finally {
        if (filePath) {
          const cleanup = await requireClient()
            .storage.from("writing-documents")
            .remove([filePath]);
          if (cleanup.error)
            action.setMessage(
              "The document could not be removed. Remove it from your private storage when available.",
            );
        }
      }
    });
  const save = (items: Partial<Standard>[]) =>
    action.run(
      () => rpc("standards_save", { p_items: items }),
      async () => {
        setCandidates([]);
        setCode("");
        setLabel("");
        await query.refetch();
        action.setMessage(
          "Standards saved. Duplicate codes are kept unchanged.",
        );
      },
    );
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">TEACH WITH INTENTION</span>
          <h1>Goals with room to grow.</h1>
          <p>
            Add your curriculum standards, assign them to activities, and record
            evidence as you review writing.
          </p>
        </div>
        <button
          className="button secondary"
          onClick={() =>
            downloadCsv("writing-standards.csv", [
              ["Code", "Description", "Jurisdiction", "Grade"],
              ...(query.data || []).map((standard) => [
                standard.code,
                standard.label,
                standard.jurisdiction,
                standard.grade,
              ]),
            ])
          }
        >
          <Download size={16} />
          Export standards
        </button>
      </div>
      {Boolean(action.error) && <ErrorBox error={action.error} />}{" "}
      {action.message && (
        <p role="status" className="notice">
          {action.message}
        </p>
      )}
      <div className="two-columns">
        <section className="card padded form-stack">
          <h2>Add a standard</h2>
          <form
            className="form-stack"
            onSubmit={(event) => {
              event.preventDefault();
              save([{ code, label, jurisdiction: "", grade: "" }]);
            }}
          >
            <label>
              Standard code
              <input
                value={code}
                onChange={(event) => setCode(event.target.value)}
                maxLength={80}
                required
                placeholder="W.7.3"
              />
            </label>
            <label>
              Description
              <textarea
                value={label}
                onChange={(event) => setLabel(event.target.value)}
                maxLength={2000}
                required
                rows={4}
              />
            </label>
            <button className="button primary" disabled={action.busy}>
              Save standard
            </button>
          </form>
        </section>
        <section className="card padded form-stack">
          <span className="eyebrow">
            <Sparkles size={15} />
            OPTIONAL ASSISTANCE
          </span>
          <h2>Bring your curriculum along.</h2>
          <label>
            Paste standards text
            <textarea
              value={source}
              onChange={(event) => setSource(event.target.value)}
              maxLength={16000}
              rows={5}
              placeholder="Paste the codes and descriptions from your curriculum…"
            />
          </label>
          <div className="actions">
            <button
              className="button secondary"
              disabled={!source.trim() || action.busy}
              onClick={() => extract()}
            >
              <Sparkles size={16} />
              Extract standards
            </button>
            <label className="button secondary file-label">
              <Upload size={16} />
              Read a PDF
              <input
                type="file"
                accept="application/pdf"
                disabled={action.busy}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) extract(file);
                  event.target.value = "";
                }}
              />
            </label>
          </div>
          <small>
            Review extracted standards before saving. Documents are stored
            privately for processing, then removed.
          </small>
        </section>
      </div>
      {!!candidates.length && (
        <section className="card padded form-stack">
          <h2>Check before saving</h2>
          {candidates.map((standard, index) => (
            <div className="form-columns" key={index}>
              <label>
                Code
                <input
                  value={standard.code || ""}
                  onChange={(event) =>
                    setCandidates(
                      candidates.map((item, i) =>
                        i === index
                          ? { ...item, code: event.target.value }
                          : item,
                      ),
                    )
                  }
                  required
                  maxLength={80}
                />
              </label>
              <label>
                Description
                <textarea
                  value={standard.label || ""}
                  onChange={(event) =>
                    setCandidates(
                      candidates.map((item, i) =>
                        i === index
                          ? { ...item, label: event.target.value }
                          : item,
                      ),
                    )
                  }
                  maxLength={2000}
                  required
                />
              </label>
              <button
                className="text-button"
                onClick={() =>
                  setCandidates(candidates.filter((_, i) => i !== index))
                }
              >
                Remove
              </button>
            </div>
          ))}
          <button
            className="button primary"
            disabled={
              action.busy ||
              candidates.some(
                (item) => !item.code?.trim() || !item.label?.trim(),
              )
            }
            onClick={() => save(candidates)}
          >
            Save checked standards
          </button>
        </section>
      )}
      <section className="section">
        <h2>Your standards collection</h2>
        {query.isPending ? (
          <Busy />
        ) : query.error ? (
          <ErrorBox error={query.error} />
        ) : (
          <div className="card padded">
            {query.data?.map((standard) => (
              <div className="standard-row" key={standard.id}>
                <b>{standard.code}</b>
                <p>{standard.label}</p>
              </div>
            ))}
            {!query.data?.length && (
              <Empty title="Set a direction for your writers">
                Add standards manually or review an AI extraction.
              </Empty>
            )}
          </div>
        )}
      </section>
    </>
  );
}
