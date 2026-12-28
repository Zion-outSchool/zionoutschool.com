import { useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  Printer,
  Download,
  ArrowLeft,
  Users,
  ClipboardCheck,
  BarChart3,
  Shield,
} from "lucide-react";
import { api, rpc } from "./api";
import { useAction } from "./actions";
import { Busy, ErrorBox, Empty, Modal, dateLabel, downloadCsv } from "./ui";
import type { Invitation, ReviewItem } from "./types";
import { appBase, portalMode } from "./portal-config";
function ReviewCard({
  item,
  onSaved,
}: {
  item: ReviewItem;
  onSaved: () => Promise<unknown>;
}) {
  const [feedback, setFeedback] = useState(item.review?.feedback || "");
  const [decision, setDecision] = useState(item.review?.decision || "reviewed");
  const [scores, setScores] = useState<Record<string, number>>(
    item.review?.rubric || { ideas: 3, craft: 3, conventions: 3 },
  );
  const [standards, setStandards] = useState<string[]>(item.evidence || []);
  const action = useAction();
  const submit = (event: FormEvent) => {
    event.preventDefault();
    action.run(
      () =>
        rpc("review_segment", {
          p_segment: item.id,
          p_version: item.version,
          p_decision: decision,
          p_feedback: feedback,
          p_rubric: scores,
          p_standards: standards,
        }),
      async () => {
        await onSaved();
        action.setMessage("Review saved.");
      },
    );
  };
  return (
    <article className="card review-card">
      <div className="section-heading">
        <div>
          <span className="eyebrow">{item.activity_title}</span>
          <h3>
            <Link to={`/stories/${item.thread_id}`}>{item.thread_title}</Link>
          </h3>
          <p className="muted">
            {item.author_name} · Turn {item.sequence} · {item.word_count} words
          </p>
        </div>
        <span className="tag">
          {!item.review || item.review.reviewed_version !== item.version
            ? "Needs review"
            : item.review.decision === "revise"
              ? "Revision requested"
              : "Reviewed"}
        </span>
      </div>
      {item.context && (
        <details>
          <summary>Read the preceding story</summary>
          <p className="story-text context">{item.context}</p>
        </details>
      )}
      <p className="story-text contribution">{item.content}</p>
      <form className="form-stack" onSubmit={submit}>
        {Boolean(action.error) && <ErrorBox error={action.error} />}
        <div className="rubric">
          {["ideas", "craft", "conventions"].map((key) => (
            <label key={key}>
              {key}
              <select
                value={scores[key] || 3}
                onChange={(event) =>
                  setScores({ ...scores, [key]: Number(event.target.value) })
                }
              >
                {[1, 2, 3, 4].map((score) => (
                  <option key={score} value={score}>
                    {score} ·{" "}
                    {["Developing", "Emerging", "Secure", "Strong"][score - 1]}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <label>
          Feedback for the writer
          <textarea
            value={feedback}
            onChange={(event) => setFeedback(event.target.value)}
            maxLength={8000}
            required={decision === "revise"}
            rows={3}
            placeholder="Name a strength and offer a specific next step."
          />
        </label>
        {!!item.standards.length && (
          <fieldset>
            <legend>Evidence demonstrated in this contribution</legend>
            {item.standards.map((standard) => (
              <label key={standard.id} className="check-label">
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
                  <b>{standard.code}</b> {standard.label}
                </span>
              </label>
            ))}
          </fieldset>
        )}
        <div className="actions">
          <label>
            Review outcome
            <select
              value={decision}
              onChange={(event) =>
                setDecision(event.target.value as "reviewed" | "revise")
              }
            >
              <option value="reviewed">Reviewed</option>
              <option value="revise">Request revision</option>
            </select>
          </label>
          <button className="button primary" disabled={action.busy}>
            {action.busy ? "Saving…" : "Save review"}
          </button>
          <span role="status">{action.message}</span>
        </div>
      </form>
    </article>
  );
}
function Reviews({ classId }: { classId: string }) {
  const [all, setAll] = useState(false);
  const [cursor, setCursor] = useState<{ date: string; id: string } | null>(
    null,
  );
  const data = useQuery({
    queryKey: ["reviews", classId, all, cursor],
    queryFn: () => api.reviews(classId, all, cursor?.date, cursor?.id),
  });
  return (
    <section>
      <div className="section-heading">
        <div>
          <h2>Thoughtful feedback, one voice at a time.</h2>
          <p className="muted">
            Reviews are visible to the writer and you. Edits return work to the
            review queue.
          </p>
        </div>
        <label className="check-label">
          <input
            type="checkbox"
            checked={all}
            onChange={(event) => {
              setAll(event.target.checked);
              setCursor(null);
            }}
          />
          Include reviewed writing
        </label>
      </div>
      {data.isPending ? (
        <Busy />
      ) : data.error ? (
        <ErrorBox error={data.error} retry={() => data.refetch()} />
      ) : (
        <>
          <div className="stack">
            {data.data?.map((item) => (
              <ReviewCard
                key={`${item.id}-${item.version}`}
                item={item}
                onSaved={() => data.refetch()}
              />
            ))}
          </div>
          {!data.data?.length && (
            <Empty title="You’re caught up">
              New contributions and revised writing will appear here.
            </Empty>
          )}
          <div className="actions">
            {cursor && (
              <button
                className="button secondary"
                onClick={() => setCursor(null)}
              >
                Back to first page
              </button>
            )}
            {data.data?.length === 30 && (
              <button
                className="button secondary"
                onClick={() => {
                  const last = data.data.at(-1)!;
                  setCursor({ date: last.created_at, id: last.id });
                }}
              >
                Next 30 contributions
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
function MetricsPanel({ classId }: { classId: string }) {
  const [period, setPeriod] = useState("30");
  const since =
    period === "all"
      ? null
      : new Date(Date.now() - Number(period) * 86400000)
          .toISOString()
          .slice(0, 10) + "T00:00:00Z";
  const data = useQuery({
    queryKey: ["metrics", classId, period],
    queryFn: () => api.metrics(classId, since),
  });
  if (data.isPending) return <Busy />;
  if (data.error)
    return <ErrorBox error={data.error} retry={() => data.refetch()} />;
  const rows = data.data!.students;
  const totals = rows.reduce(
    (sum, row) => ({
      words: sum.words + Number(row.words),
      contributions: sum.contributions + Number(row.contributions),
      reviewed: sum.reviewed + Number(row.reviewed),
      writers: sum.writers + (row.contributions > 0 ? 1 : 0),
    }),
    { words: 0, contributions: 0, reviewed: 0, writers: 0 },
  );
  return (
    <section className="stack">
      <div className="section-heading">
        <h2>Every contribution counts.</h2>
        <div className="actions">
          <label>
            Period
            <select
              value={period}
              onChange={(event) => setPeriod(event.target.value)}
            >
              <option value="7">7 days</option>
              <option value="30">30 days</option>
              <option value="all">All time</option>
            </select>
          </label>
          <button
            className="button secondary"
            onClick={() =>
              downloadCsv("writing-participation.csv", [
                [
                  "Student",
                  "Active",
                  "Contributions",
                  "Words",
                  "Stories started",
                  "Reviewed",
                  "Revision requests",
                ],
                ...rows.map((row) => [
                  row.display_name,
                  row.active,
                  row.contributions,
                  row.words,
                  row.stories_started,
                  row.reviewed,
                  row.revisions,
                ]),
              ])
            }
          >
            <Download size={16} />
            Export CSV
          </button>
        </div>
      </div>
      <div className="metric-grid">
        {[
          [totals.writers, "Active writers"],
          [totals.contributions, "Contributions"],
          [totals.words, "Words written"],
          [totals.reviewed, "Reviewed contributions"],
        ].map(([value, label]) => (
          <div className="metric card" key={label}>
            <strong>{value.toLocaleString()}</strong>
            <span>{label}</span>
          </div>
        ))}
      </div>
      <div className="table-wrap card">
        <table>
          <caption className="sr-only">Student writing participation</caption>
          <thead>
            <tr>
              {[
                "Writer",
                "Contributions",
                "Words",
                "Stories started",
                "Reviewed",
                "Revisions",
              ].map((label) => (
                <th key={label}>{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <th scope="row">
                  {row.display_name}
                  {!row.active && <small>Inactive</small>}
                </th>
                <td>{row.contributions}</td>
                <td>{row.words}</td>
                <td>{row.stories_started}</td>
                <td>{row.reviewed}</td>
                <td>{row.revisions}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card padded">
        <h3>Standards evidence</h3>
        <p className="muted">
          Evidence is attached by a teacher to a particular version of a
          contribution. These counts show recorded evidence, not a claim of
          mastery.
        </p>
        {data.data!.standards.map((standard) => (
          <div className="standard-row" key={standard.id}>
            <div>
              <b>{standard.code}</b>
              <p>{standard.label}</p>
            </div>
            <span className="tag">
              {standard.evidence_count} contributions · {standard.students}{" "}
              writers
            </span>
          </div>
        ))}
        {!data.data!.standards.length && (
          <p className="muted">
            Assign standards to an activity to begin collecting evidence.
          </p>
        )}
      </div>
    </section>
  );
}
function Reports({ classId }: { classId: string }) {
  const [guidance, setGuidance] = useState<
    Record<string, { flagged: boolean; categories: string[] }>
  >({});
  const data = useQuery({
    queryKey: ["reports", classId],
    queryFn: () => api.reports(classId),
  });
  const action = useAction();
  if (data.isPending) return <Busy />;
  if (data.error) return <ErrorBox error={data.error} />;
  return (
    <section>
      <h2>A safe space to share.</h2>
      <p className="muted">
        Read each report in context. Hide or retain the contribution to resolve
        the report.
      </p>
      {Boolean(action.error) && <ErrorBox error={action.error} />}
      <div className="stack">
        {data.data!.map((report) => (
          <article className="card padded" key={report.id}>
            <Link to={`/stories/${report.thread_id}`}>
              <h3>{report.title}</h3>
            </Link>
            <p className="notice">Reported: {report.reason}</p>
            <p className="story-text">{report.content}</p>
            <button
              className="button secondary"
              disabled={action.busy}
              onClick={() =>
                action.run(async () => {
                  const result = await api.ai<{
                    flagged: boolean;
                    categories: string[];
                  }>("moderation", { content: report.content });
                  setGuidance({ ...guidance, [report.id]: result });
                })
              }
            >
              Get AI moderation guidance
            </button>
            {guidance[report.id] && (
              <p className="notice">
                {guidance[report.id].flagged
                  ? "The assistant suggests teacher review: " +
                    guidance[report.id].categories.join(", ")
                  : "The assistant did not flag this writing. Use your own judgment and classroom context."}
              </p>
            )}
            <div className="actions">
              {[true, false].map((hidden) => (
                <button
                  key={String(hidden)}
                  className={`button ${hidden ? "primary" : "secondary"}`}
                  disabled={action.busy}
                  onClick={() =>
                    action.run(
                      () =>
                        rpc("moderate", {
                          p_thread: report.thread_id,
                          p_segment: report.segment_id,
                          p_hidden: hidden,
                          p_locked: null,
                          p_published: false,
                        }),
                      () => data.refetch().then(() => {}),
                    )
                  }
                >
                  {hidden ? "Hide contribution" : "Keep contribution"}
                </button>
              ))}
            </div>
          </article>
        ))}
      </div>
      {!data.data!.length && (
        <Empty title="No open reports">
          Your classroom’s reports will appear here for review.
        </Empty>
      )}
    </section>
  );
}
export function ClassroomPage() {
  const { id = "" } = useParams();
  const [tab, setTab] = useState("writers");
  const [inviting, setInviting] = useState(false);
  const [names, setNames] = useState("");
  const [issued, setIssued] = useState<Invitation[]>([]);
  const [recovery, setRecovery] = useState<{
    name: string;
    token: string;
  } | null>(null);
  const cache = useQueryClient();
  const action = useAction();
  const data = useQuery({
    queryKey: ["classroom", id],
    queryFn: () => api.classroom(id),
  });
  if (data.isPending) return <Busy />;
  if (data.error)
    return <ErrorBox error={data.error} retry={() => data.refetch()} />;
  const { classroom, students, invitations } = data.data!;
  const refresh = async () => {
    await data.refetch();
    await cache.invalidateQueries({ queryKey: ["home"] });
  };
  const invite = (event: FormEvent) => {
    event.preventDefault();
    action.run(async () => {
      const result = await rpc<Invitation[]>("invite_students", {
        p_class: id,
        p_names: names
          .split("\n")
          .map((name) => name.trim())
          .filter(Boolean),
      });
      setIssued(result);
      setInviting(false);
      setNames("");
    }, refresh);
  };
  return (
    <>
      <Link to="/" className="back-link">
        <ArrowLeft size={15} />
        Writing desk
      </Link>
      <div className="page-heading">
        <div>
          <span className="eyebrow">YOUR CLASSROOM</span>
          <h1>{classroom.name}</h1>
          <p>
            {students.filter((student) => student.active).length} writers ·
            Class code <b className="code">{classroom.join_code}</b>
            {classroom.archived ? " · Archived" : ""}
          </p>
        </div>
        <div className="actions">
          <button
            className="button secondary"
            disabled={action.busy}
            onClick={() =>
              action.run(
                () =>
                  rpc("class_save", {
                    p_id: id,
                    p_name: classroom.name,
                    p_archived: !classroom.archived,
                  }),
                refresh,
              )
            }
          >
            {classroom.archived ? "Restore classroom" : "Archive classroom"}
          </button>
          <Link className="button primary" to={`/activities/new?class=${id}`}>
            <Plus size={17} />
            Create activity
          </Link>
        </div>
      </div>
      <nav className="tabs" aria-label="Classroom sections">
        {[
          ["writers", Users, "Writers"],
          ["review", ClipboardCheck, "Review writing"],
          ["metrics", BarChart3, "Participation"],
          ["reports", Shield, "Reports"],
        ].map(([value, Icon, label]) => {
          const C = Icon as typeof Users;
          return (
            <button
              key={String(value)}
              className={tab === value ? "selected" : ""}
              aria-current={tab === value ? "page" : undefined}
              onClick={() => setTab(String(value))}
            >
              <C size={17} />
              {String(label)}
            </button>
          );
        })}
      </nav>
      {Boolean(action.error) && <ErrorBox error={action.error} />}{" "}
      {tab === "review" ? (
        <Reviews classId={id} />
      ) : tab === "metrics" ? (
        <MetricsPanel classId={id} />
      ) : tab === "reports" ? (
        <Reports classId={id} />
      ) : (
        <section className="stack">
          <div className="section-heading">
            <div>
              <h2>A classroom full of storytellers.</h2>
              <p className="muted">
                Invite writers individually. Invitation codes can be used once
                and expire after seven days.
              </p>
            </div>
            <button
              className="button primary"
              disabled={classroom.archived}
              onClick={() => setInviting(true)}
            >
              <Plus size={17} />
              Invite writers
            </button>
          </div>
          <div className="table-wrap card">
            <table>
              <caption className="sr-only">Classroom writers</caption>
              <thead>
                <tr>
                  <th>Writer</th>
                  <th>{portalMode ? "Account" : "Username"}</th>
                  <th>Status</th>
                  <th>Manage</th>
                </tr>
              </thead>
              <tbody>
                {students.map((student) => (
                  <tr key={student.id}>
                    <th>{student.display_name}</th>
                    <td>{student.username || (portalMode ? "School account" : "Google account")}</td>
                    <td>
                      <span className="tag">
                        {student.active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td>
                      <div className="actions">
                        <button
                          className="text-button"
                          disabled={action.busy}
                          onClick={() =>
                            action.run(
                              () =>
                                rpc("member_save", {
                                  p_class: id,
                                  p_user: student.id,
                                  p_active: !student.active,
                                }),
                              refresh,
                            )
                          }
                        >
                          {student.active ? "Deactivate" : "Reactivate"}
                        </button>
                        {student.username && student.active && (
                          <button
                            className="text-button"
                            disabled={action.busy}
                            onClick={() =>
                              action.run(async () => {
                                const token = await rpc<string>(
                                  "issue_recovery",
                                  { p_class: id, p_user: student.id },
                                );
                                setRecovery({
                                  name: student.display_name,
                                  token,
                                });
                              })
                            }
                          >
                            Issue recovery code
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!students.length && (
              <Empty title="Your writers are on their way">
                Invite your first students to begin.
              </Empty>
            )}
          </div>
          {!!invitations.length && (
            <div className="card padded">
              <h3>Invitations</h3>
              {invitations.map((invite) => (
                <div key={invite.id} className="list-row">
                  <div>
                    <b>{invite.display_name}</b>
                    <small>
                      {invite.claimed_at
                        ? "Activated"
                        : invite.revoked
                          ? "Revoked"
                          : new Date(invite.expires_at) < new Date()
                            ? "Expired"
                            : `Expires ${dateLabel(invite.expires_at)}`}
                    </small>
                  </div>
                  {!invite.claimed_at && !invite.revoked && (
                    <button
                      className="text-button"
                      disabled={action.busy}
                      onClick={() =>
                        action.run(
                          () => rpc("invite_revoke", { p_invite: invite.id }),
                          refresh,
                        )
                      }
                    >
                      Revoke
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}
      {inviting && (
        <Modal title="Invite your writers" onClose={() => setInviting(false)}>
          <form className="form-stack" onSubmit={invite}>
            <label>
              Student names, one per line
              <textarea
                rows={7}
                autoFocus
                value={names}
                onChange={(event) => setNames(event.target.value)}
                placeholder={"Alex Morgan\nSam Rivera"}
                required
                maxLength={8000}
              />
              <small>
                Up to 100 students at a time. Share each code privately with its
                writer.
              </small>
            </label>
            {Boolean(action.error) && <ErrorBox error={action.error} />}
            <button className="button primary" disabled={action.busy}>
              {action.busy ? "Creating invitations…" : "Create invitations"}
            </button>
          </form>
        </Modal>
      )}
      {!!issued.length && (
        <Modal title="Your invitation cards" onClose={() => setIssued([])}>
          <p>
            These codes are shown once. Print or download the cards before
            closing this window.
          </p>
          <div className="invitation-cards">
            {issued.map((invite) => (
              <article className="invitation" key={invite.id}>
                <span className="eyebrow">WORD WEAVER · WRITER INVITATION</span>
                <h3>{invite.display_name}</h3>
                <p>{classroom.name}</p>
                <p>
                  Class code: <b>{classroom.join_code}</b>
                </p>
                <p>
                  Invitation: <code>{invite.token}</code>
                </p>
                <p>{portalMode ? "In the student portal, open Word Weaver → your profile → Join a writing classroom. Use these codes with your existing school account." : `Open ${window.location.origin}${appBase}activate`}</p>
              </article>
            ))}
          </div>
          <div className="actions no-print">
            <button className="button primary" onClick={() => window.print()}>
              <Printer size={16} />
              Print cards
            </button>
            <button
              className="button secondary"
              onClick={() =>
                downloadCsv("writer-invitations.csv", [
                  ["Writer", "Class", "Class code", "Invitation code"],
                  ...issued.map((invite) => [
                    invite.display_name,
                    classroom.name,
                    classroom.join_code,
                    invite.token || "",
                  ]),
                ])
              }
            >
              <Download size={16} />
              Download
            </button>
          </div>
        </Modal>
      )}
      {recovery && (
        <Modal
          title={`Recovery for ${recovery.name}`}
          onClose={() => setRecovery(null)}
        >
          <p>
            Give this code privately to the student. It expires in 15 minutes
            and can be used once at <b>/recover</b>.
          </p>
          <code className="recovery-code">{recovery.token}</code>
          <p>
            The student will choose a new password. Existing refresh sessions
            are revoked after recovery.
          </p>
        </Modal>
      )}
    </>
  );
}
