import { useState } from "react";
import { NavLink, Route, Routes } from "react-router-dom";
import { useSession } from "./lib/session";
import { applyTheme, getTheme } from "./lib/theme";
import Dashboard from "./pages/Dashboard";
import Inventory from "./pages/Inventory";
import Movements from "./pages/Movements";
import Vendors from "./pages/Vendors";
import VendorDetail from "./pages/VendorDetail";
import Labourers from "./pages/Labourers";
import LabourerDetail from "./pages/LabourerDetail";
import Projects from "./pages/Projects";
import Reports from "./pages/Reports";
import Sessions from "./pages/Sessions";
import Settings from "./pages/Settings";

const NAV = [
  { to: "/", label: "Dashboard", icon: "📊", end: true },
  { to: "/inventory", label: "Inventory", icon: "📦" },
  { to: "/movements", label: "Movements", icon: "🔁" },
  { to: "/vendors", label: "Vendors", icon: "🏭" },
  { to: "/labourers", label: "Labourers", icon: "👷" },
  { to: "/projects", label: "Projects", icon: "🏗️" },
  { to: "/reports", label: "Reports", icon: "📈" },
  { to: "/sessions", label: "Sessions", icon: "🗂️" },
  { to: "/settings", label: "Settings", icon: "⚙️" },
];

export default function App() {
  const { active, sessions, setActive } = useSession();
  const [theme, setTheme] = useState(getTheme());
  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    applyTheme(next);
    setTheme(next);
  }
  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">🏗️</span>
          <span>Civil Warehouse</span>
        </div>
        <nav>
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => (isActive ? "active" : "")}>
              <span className="nav-icon">{n.icon}</span>
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-foot">
          <label className="field" style={{ margin: 0 }}>
            <span className="field-label">Active session</span>
            <select value={active?.id ?? ""} onChange={(e) => setActive(e.target.value)}>
              {sessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} {s.status === "closed" ? "(closed)" : ""}
                </option>
              ))}
            </select>
          </label>
          <button className="btn theme-toggle" onClick={toggleTheme}>
            {theme === "dark" ? "☀️  Light mode" : "🌙  Dark mode"}
          </button>
        </div>
      </aside>
      <main className="content">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/inventory" element={<Inventory />} />
          <Route path="/movements" element={<Movements />} />
          <Route path="/vendors" element={<Vendors />} />
          <Route path="/vendors/:id" element={<VendorDetail />} />
          <Route path="/labourers" element={<Labourers />} />
          <Route path="/labourers/:id" element={<LabourerDetail />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/sessions" element={<Sessions />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </main>
    </div>
  );
}
