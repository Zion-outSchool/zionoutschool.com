import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Feather,
  ArrowUpRight,
  Plus,
  Users,
  BookOpen,
  MessageSquare,
  Sparkles,
} from "lucide-react";
import { api, rpc } from "./api";
import { useSession } from "./session";
import { Busy, ErrorBox, Empty, Modal } from "./ui";
import type { Activity } from "./types";
export function ActivityCard({ activity }: { activity: Activity }) {
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const image = activity.preview_image_url;
  const showImage = !!image && image !== failedImage;
  return (
    <Link className="activity-card card" to={`/activities/${activity.id}`}>
      <div className="card-top">
        <span className="tag">{activity.genre}</span>
        <span className={`status ${activity.status}`}>{activity.status}</span>
      </div>
      <div
        className={`activity-illustration${showImage ? " has-image" : ""}`}
        aria-hidden={showImage ? undefined : true}
      >
        {showImage ? (
          <img
            src={image}
            alt={`Writing prompt illustration for ${activity.title}`}
            loading="lazy"
            decoding="async"
            onError={() => setFailedImage(image)}
          />
        ) : (
          <>
            <BookOpen size={42} />
            <i />
            <i />
          </>
        )}
      </div>
      <h3>{activity.title}</h3>
      <p>
        {activity.description ||
          "A new world is waiting for your classroom’s imagination."}
      </p>
      <div className="card-bottom">
        <span>
          {activity.min_words}–{activity.max_words} words per turn
        </span>
        <ArrowUpRight size={20} />
      </div>
    </Link>
  );
}
function NewClass({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const cache = useQueryClient();
  const navigate = useNavigate();
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const id = await rpc<string>("class_save", {
        p_id: null,
        p_name: name,
        p_archived: false,
      });
      await cache.invalidateQueries({ queryKey: ["home"] });
      onClose();
      navigate(`/classrooms/${id}`);
    } catch (error) {
      setError(error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal title="Create a classroom" onClose={onClose}>
      <form className="form-stack" onSubmit={submit}>
        {Boolean(error) && <ErrorBox error={error} />}
        <label>
          Classroom name
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={100}
            placeholder="Year 7 · Creative Writing"
          />
        </label>
        <p className="muted">
          You’ll get a class code and individual invitations for your students.
        </p>
        <button className="button primary" disabled={busy}>
          {busy ? "Creating…" : "Create classroom"}
        </button>
      </form>
    </Modal>
  );
}
export function Home() {
  const { profile } = useSession();
  const [newClass, setNewClass] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [filters] = useSearchParams();
  const data = useQuery({
    queryKey: ["home", profile?.id],
    queryFn: api.home,
    enabled: !!profile,
    refetchInterval: 50 * 60 * 1000,
  });
  if (!profile)
    return (
      <section className="landing">
        <span className="eyebrow">INK RELAY · CLASSROOM STORYTELLING</span>
        <h1>
          Every voice adds
          <br />
          <em>another possibility.</em>
        </h1>
        <p>
          A thoughtful space to write together. Start with a spark, build on
          each other’s ideas, and help every student find their voice.
        </p>
        <div className="actions">
          <Link to="/signin" className="button primary">
            Enter your writing space <ArrowUpRight size={18} />
          </Link>
          <Link to="/library" className="button secondary">
            Explore the story shelf
          </Link>
        </div>
        <div className="landing-features">
          {[
            [
              Feather,
              "Write together",
              "Pass the story from one imagination to the next.",
            ],
            [
              MessageSquare,
              "Grow with feedback",
              "Encouragement and clear next steps from your teacher.",
            ],
            [
              Sparkles,
              "Find a starting point",
              "Thoughtful prompts and optional AI writing support.",
            ],
          ].map(([Icon, title, text]) => {
            const C = Icon as typeof Feather;
            return (
              <div className="card" key={String(title)}>
                <C size={26} />
                <h3>{String(title)}</h3>
                <p>{String(text)}</p>
              </div>
            );
          })}
        </div>
      </section>
    );
  if (data.isPending) return <Busy />;
  if (data.error)
    return <ErrorBox error={data.error} retry={() => data.refetch()} />;
  const home = data.data!;
  const teacher = profile.role === "teacher";
  const selectedClass = filters.get("class");
  const activities = selectedClass
    ? home.activities.filter((activity) => activity.class_id === selectedClass)
    : home.activities;
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">YOUR WRITING SPACE</span>
          <h1>
            Hello, {profile.display_name.split(" ")[0]}
            <span className="accent">.</span>
          </h1>
          <p>
            {teacher
              ? "Make room for imagination. Your next classroom story starts here."
              : "Your ideas belong here. Let’s see where the story goes next."}
          </p>
        </div>
        <div className="actions">
          {teacher && (
            <>
              <button
                className="button secondary"
                onClick={() => setNewClass(true)}
              >
                <Users size={17} />
                New classroom
              </button>
              <Link to="/activities/new" className="button primary">
                <Plus size={18} />
                Create activity
              </Link>
            </>
          )}
        </div>
      </div>
      <section className="welcome-banner">
        <div>
          <span className="eyebrow">THE NEXT CHAPTER</span>
          <h2>
            One idea.
            <br />A world of possibilities.
          </h2>
          <p>
            {teacher
              ? "Invite your class to build something none of them could imagine alone."
              : "Read what came before. Add something only you could write."}
          </p>
        </div>
        <div className="banner-art" aria-hidden="true">
          <Feather size={82} />
          <span>Pass it on.</span>
        </div>
      </section>
      <section className="section">
        <div className="section-heading">
          <h2>{teacher ? "Your classrooms" : "Your classes"}</h2>
          <span className="muted">
            {home.classes.filter((c) => !c.archived).length} active
          </span>
          {teacher && (
            <button
              className="text-button"
              onClick={() => setShowArchived(!showArchived)}
            >
              {showArchived ? "Hide archived" : "Show archived classes"}
            </button>
          )}
        </div>
        <div className="class-grid">
          {home.classes
            .filter((c) => showArchived || !c.archived)
            .map((c) => (
              <Link
                className="class-card"
                key={c.id}
                to={teacher ? `/classrooms/${c.id}` : `/?class=${c.id}`}
              >
                <Users size={22} />
                <div>
                  <h3>
                    {c.name}
                    {c.archived ? " · Archived" : ""}
                  </h3>
                  <span>
                    {teacher
                      ? "Manage writers and review work"
                      : "Your classroom writing community"}
                  </span>
                </div>
                <ArrowUpRight size={18} />
              </Link>
            ))}
        </div>
        {!home.classes.length && (
          <Empty title="A classroom is a beginning">
            {teacher
              ? "Create your first classroom, then invite your writers."
              : "Use the invitation from your teacher to join a class."}
          </Empty>
        )}
      </section>
      <section className="section">
        <div className="section-heading">
          <h2>
            {selectedClass ? "Classroom activities" : "On your writing desk"}
          </h2>
          {selectedClass && (
            <Link className="text-button" to="/">
              Show all my activities
            </Link>
          )}
          <span className="muted">Recent activities · newest first</span>
        </div>
        <div className="activity-grid">
          {activities.map((activity) => (
            <ActivityCard key={activity.id} activity={activity} />
          ))}
        </div>
        {!activities.length && (
          <Empty title="A blank page, full of possibility">
            {teacher
              ? "Create an activity with a prompt to get started."
              : "Your teacher’s writing activities will appear here."}
          </Empty>
        )}
      </section>
      <section className="quiet-callout">
        <div>
          <h3>There’s a whole shelf of stories waiting.</h3>
          <p>Explore prompts and classroom stories shared by teachers.</p>
        </div>
        <Link to="/library" className="button secondary">
          Visit the story shelf <ArrowUpRight size={17} />
        </Link>
      </section>
      {newClass && <NewClass onClose={() => setNewClass(false)} />}
    </>
  );
}
