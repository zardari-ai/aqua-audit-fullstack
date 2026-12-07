import { useEffect } from "react";
import {
  Link,
  Navigate,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useDashboard } from "../context/DashboardContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { PAGES, PAGE_ORDER } from "../lib/pageMeta.js";
import { fmtInt, initials } from "../lib/format.js";
import { exportDistrictsCsv } from "../lib/csv.js";
import BrandMark from "./BrandMark.jsx";
import BootScreen from "./BootScreen.jsx";
import OverviewPage from "../pages/OverviewPage.jsx";
import DistrictsPage from "../pages/DistrictsPage.jsx";
import ModelPage from "../pages/ModelPage.jsx";
import AuditPage from "../pages/AuditPage.jsx";
import PlannerPage from "../pages/PlannerPage.jsx";
import DataPage from "../pages/DataPage.jsx";
import AdminPage from "../pages/AdminPage.jsx";

const ROLE_LABEL = { admin: "Administrator", user: "Analyst" };

function AdminOnly({ children }) {
  const { isAdmin } = useAuth();
  const toast = useToast();

  useEffect(() => {
    if (!isAdmin) toast("Administrators only — signed in as an analyst.", "error");
  }, [isAdmin, toast]);

  if (!isAdmin) return <Navigate to="/overview" replace />;
  return children;
}

export default function Layout() {
  const { user, isAdmin, logout } = useAuth();
  const { dashboard, loading, error, reload, province, setProvince, provinces } =
    useDashboard();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const pageKey = (location.pathname.replace(/^\//, "") || "overview").split("/")[0];
  const meta = PAGES[pageKey] || PAGES.overview;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (["INPUT", "SELECT", "TEXTAREA"].includes(event.target.tagName)) return;
      const order = isAdmin ? PAGE_ORDER : PAGE_ORDER.filter((key) => key !== "admin");
      const index = Number(event.key) - 1;
      if (Number.isInteger(index) && index >= 0 && index < order.length) {
        navigate(`/${order[index]}`);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isAdmin, navigate]);

  const handleSignOut = async () => {
    await logout();
    navigate("/overview", { replace: true });
    toast("Signed out.", "ok");
  };

  if (loading) return <BootScreen label="Loading the district dataset…" />;

  if (error || !dashboard) {
    return (
      <div className="auth-screen">
        <div className="boot-panel">
          <BrandMark size={30} />
          <strong>Dataset unavailable</strong>
          <span>{error || "No dashboard payload was returned."}</span>
          <div className="boot-actions">
            <button type="button" className="btn btn-primary" onClick={reload}>
              Try again
            </button>
            <button type="button" className="btn btn-ghost" onClick={handleSignOut}>
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  const overview = dashboard.overview;

  return (
    <div className="shell">
      <aside className="rail">
        <Link className="brand" to="/overview" aria-label="Overview">
          <BrandMark />
          <span className="brand-copy">
            <strong>Aqua Audit</strong>
            <small>Water intelligence</small>
          </span>
        </Link>

        <nav className="nav" aria-label="Dashboard sections">
          {PAGE_ORDER.filter((key) => !PAGES[key].adminOnly || isAdmin).map((key) => (
            <NavLink
              key={key}
              to={`/${key}`}
              className={({ isActive }) =>
                `nav-link${PAGES[key].adminOnly ? " nav-admin" : ""}${isActive ? " active" : ""}`
              }
            >
              <span className="nav-num">{PAGES[key].num}</span>
              <svg viewBox="0 0 24 24" width="17" height="17">
                <path d={PAGES[key].icon} fill="currentColor" />
              </svg>
              <span>{PAGES[key].label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="rail-foot">
          <span>Audited run</span>
          <strong>Gradient Boosting · 5×5 CV</strong>
          <small>
            {fmtInt.format(overview.pointObservations)} point rows ·{" "}
            {overview.districtCount} districts
          </small>
        </div>
      </aside>

      <div className="stage">
        <header className="topbar">
          <div className="titles">
            <p className="eyebrow">{meta.eyebrow}</p>
            <h1>{meta.title}</h1>
            {meta.subtitle ? <p>{meta.subtitle}</p> : null}
          </div>
          <div className="tools">
            <label className="select">
              Province
              <select
                value={province}
                onChange={(event) => setProvince(event.target.value)}
              >
                <option>All provinces</option>
                {provinces.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
            <button
              className="btn btn-primary"
              type="button"
              onClick={() => exportDistrictsCsv(dashboard.districts)}
            >
              Download CSV
            </button>
            <button className="btn btn-ghost" type="button" onClick={() => window.print()}>
              Print / PDF
            </button>
            <div className="account">
              <span className="avatar" data-role={user.role}>
                {initials(user.name, user.username)}
              </span>
              <span className="account-copy">
                <strong>{user.name}</strong>
                <small>
                  <span>{ROLE_LABEL[user.role] || user.role}</span> · signed in
                </small>
              </span>
              <button
                className="btn btn-ghost btn-small"
                type="button"
                onClick={handleSignOut}
              >
                Sign out
              </button>
            </div>
          </div>
        </header>

        <main className="content">
          <Routes>
            <Route path="/" element={<Navigate to="/overview" replace />} />
            <Route path="/overview" element={<OverviewPage />} />
            <Route path="/districts" element={<DistrictsPage />} />
            <Route path="/model" element={<ModelPage />} />
            <Route path="/audit" element={<AuditPage />} />
            <Route path="/planner" element={<PlannerPage />} />
            <Route path="/data" element={<DataPage />} />
            <Route
              path="/admin"
              element={
                <AdminOnly>
                  <AdminPage />
                </AdminOnly>
              }
            />
            <Route path="*" element={<Navigate to="/overview" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
