import { Component, useState, useEffect, type ReactNode } from "react";
import {
  BrowserRouter,
  Link,
  NavLink,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Feather,
  LayoutDashboard,
  BookOpen,
  Rss,
  GraduationCap,
  LogOut,
  Menu,
  X,
  ArrowUpRight,
} from "lucide-react";
import { configured } from "./api";
import { appBase, portalMode, portalPath } from "./portal-config";
import { SessionProvider, useSession } from "./session";
import { Busy, ErrorBox } from "./ui";
import { Home } from "./Home";
import { SignIn, Callback } from "./AuthPages";
import { ClassroomPage } from "./Classroom";
import { NewActivity, ActivityPage } from "./Activities";
import { StoryPage, WritePage } from "./Stories";
import { FeedPage, LibraryPage, ProfilePage, StandardsPage } from "./Community";
const cache = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30000, retry: 1, refetchOnWindowFocus: true },
    mutations: { retry: false },
  },
});
class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error) {
    console.error("Application rendering failed", error.name);
  }
  render() {
    return this.state.failed ? (
      <div className="fatal">
        <h1>Your writing space needs a moment.</h1>
        <p>Reload to try again. Your saved drafts will be restored.</p>
        <button
          className="button primary"
          onClick={() => window.location.reload()}
        >
          Reload application
        </button>
      </div>
    ) : (
      this.props.children
    );
  }
}
function Protected({ teacher = false }: { teacher?: boolean }) {
  const { session, profile, loading, error } = useSession();
  const location = useLocation();
  if (loading) return <Busy />;
  if (error) return <ErrorBox error={error} />;
  if (!session)
    return (
      <Navigate
        to="/signin"
        state={{ from: location.pathname + location.search }}
        replace
      />
    );
  if (teacher && profile?.role !== "teacher")
    return <Navigate to="/" replace />;
  return <Outlet />;
}
function Shell() {
  const { profile, session, loading, error, logout } = useSession();
  const [menu, setMenu] = useState(false);
  const [logoutError, setLogoutError] = useState<unknown>(null);
  const location = useLocation();
  useEffect(() => {
    setMenu(false);
    window.scrollTo(0, 0);
    document.getElementById("main-content")?.focus();
  }, [location.pathname]);
  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenu(false);
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, []);
  const links = [
    ["/", "Writing desk", LayoutDashboard],
    ["/library", "Story shelf", BookOpen],
    ...(profile ? [["/feed", "Following", Rss]] : []),
    ...(profile?.role === "teacher"
      ? [["/standards", "Writing standards", GraduationCap]]
      : []),
  ];
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <aside className={`sidebar ${menu ? "mobile-open" : ""}`}>
        <Link to="/" className="brand" onClick={() => setMenu(false)}>
          <span className="brand-mark">
            <Feather size={23} />
          </span>
          <span>
            word weaver<small>CLASSROOM STORYTELLING</small>
          </span>
        </Link>
        <button
          className="mobile-close icon-button"
          aria-label="Close navigation"
          onClick={() => setMenu(false)}
        >
          <X />
        </button>
        <div className="nav-label">YOUR SPACE</div>
        <nav aria-label="Main navigation">
          {portalMode && <a href={portalPath}><ArrowUpRight size={19} />Student portal</a>}
          {links.map(([url, label, Icon]) => {
            const I = Icon as typeof Feather;
            return (
              <NavLink
                end={url === "/"}
                className={({ isActive }) => (isActive ? "active" : "")}
                key={String(url)}
                to={String(url)}
                onClick={() => setMenu(false)}
              >
                <I size={19} />
                {String(label)}
              </NavLink>
            );
          })}
        </nav>
        <div className="sidebar-note">
          <span>“</span>
          <p>There is no greater power on this earth than story.</p>
          <small>A little imagination goes a long way.</small>
        </div>
        <div className="account">
          {profile ? (
            <>
              <Link to="/profile" className="account-link">
                <span className="avatar">
                  {profile.display_name.slice(0, 1).toUpperCase()}
                </span>
                <span>
                  <b>{profile.display_name}</b>
                  <small>
                    {profile.role === "teacher"
                      ? "Teacher space"
                      : "Writer space"}
                  </small>
                </span>
              </Link>
              <button
                className="icon-button"
                aria-label="Sign out"
                onClick={() => logout().catch(setLogoutError)}
              >
                <LogOut size={17} />
              </button>
            </>
          ) : session ? (
            <button
              className="button secondary"
              onClick={() => logout().catch(setLogoutError)}
            >
              Sign out of this account
            </button>
          ) : (
            <Link to="/signin" className="button primary full">
              Sign in <ArrowUpRight size={17} />
            </Link>
          )}
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div>
            <button
              className="icon-button menu-button"
              aria-label="Open navigation"
              aria-expanded={menu}
              onClick={() => setMenu(true)}
            >
              <Menu />
            </button>
            <span>
              {location.pathname.startsWith("/classrooms")
                ? "Classroom workshop"
                : location.pathname.startsWith("/stories")
                  ? "Ink relay"
                  : "A little room for imagination"}
            </span>
          </div>
          <span className="topbar-label">
            {profile ? "WRITE · CONNECT · GROW" : "EVERY VOICE BELONGS"}
          </span>
        </header>
        <main id="main-content" tabIndex={-1} className="page">
          {Boolean(logoutError) && <ErrorBox error={logoutError} />}{" "}
          {loading ? <Busy /> : error ? <>
            <ErrorBox error={error} />
            {portalMode && <a className="button secondary" href={portalPath}>Return to student portal</a>}
          </> : <Outlet />}
        </main>
        <footer>
          Made for the stories only your classroom can tell.
          <span>Word Weaver · Ink Relay</span>
        </footer>
      </div>
    </div>
  );
}
function Setup() {
  return (
    <div className="setup-page">
      <Feather size={42} />
      <span className="eyebrow">WORD WEAVER</span>
      <h1>
        A writing space,
        <br />
        ready for its classroom.
      </h1>
      <p>Connect your Supabase project to open the writing desk.</p>
      <div className="card padded">
        <h2>Finish local setup</h2>
        <ol>
          <li>
            Apply the versioned migrations in <code>supabase/migrations</code>.
          </li>
          <li>
            Set the project URL and publishable key in <code>.env.local</code>.
          </li>
          <li>
            Deploy the sign-in and AI functions, then configure teacher Google
            sign-in.
          </li>
        </ol>
        <p>
          See <code>docs/DEPLOYMENT.md</code> for the full setup and
          verification steps.
        </p>
      </div>
    </div>
  );
}
export default function App() {
  if (!configured) return <Setup />;
  return (
    <Boundary>
      <QueryClientProvider client={cache}>
        <SessionProvider>
          <BrowserRouter basename={appBase}>
            <Routes>
              <Route element={<Shell />}>
                <Route index element={<Home />} />
                <Route path="signin" element={<SignIn />} />
                <Route path="activate" element={<SignIn mode="activate" />} />
                <Route path="recover" element={<SignIn mode="recover" />} />
                <Route path="auth/callback" element={<Callback />} />
                <Route path="library" element={<LibraryPage />} />
                <Route path="stories/:id" element={<StoryPage />} />
                <Route element={<Protected />}>
                  <Route path="feed" element={<FeedPage />} />
                  <Route path="profile" element={<ProfilePage />} />
                  <Route path="activities/:id" element={<ActivityPage />} />
                  <Route path="activities/:id/write" element={<WritePage />} />
                </Route>
                <Route element={<Protected teacher />}>
                  <Route path="classrooms/:id" element={<ClassroomPage />} />
                  <Route path="activities/new" element={<NewActivity />} />
                  <Route path="standards" element={<StandardsPage />} />
                </Route>
                <Route path="Home" element={<Navigate to="/" replace />} />
                <Route
                  path="TeacherDashboard"
                  element={<Navigate to="/" replace />}
                />
                <Route path="InkRelay" element={<Navigate to="/" replace />} />
                <Route
                  path="InkRelayLanding"
                  element={<Navigate to="/" replace />}
                />
                <Route
                  path="InkRelayTeacher"
                  element={<Navigate to="/" replace />}
                />
                <Route
                  path="MyFeed"
                  element={<Navigate to="/feed" replace />}
                />
                <Route
                  path="PublicRelays"
                  element={<Navigate to="/library" replace />}
                />
                <Route
                  path="SignIn"
                  element={<Navigate to="/signin" replace />}
                />
                <Route
                  path="ClassSignIn"
                  element={<Navigate to="/signin" replace />}
                />
                <Route
                  path="*"
                  element={
                    <section className="empty">
                      <h1>This page hasn’t been written.</h1>
                      <p>Find your way back to the writing desk.</p>
                      <Link className="button primary" to="/">
                        Go home
                      </Link>
                    </section>
                  }
                />
              </Route>
            </Routes>
          </BrowserRouter>
        </SessionProvider>
      </QueryClientProvider>
    </Boundary>
  );
}
