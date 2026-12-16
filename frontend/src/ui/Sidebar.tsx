import { NavLink } from "react-router";
import { Building2, Kanban, Briefcase, LayoutDashboard, Users } from "lucide-react";
import { formatDate, todayISO } from "../format";
import { ModeSwitch } from "./ModeSwitch";
import styles from "./Sidebar.module.css";

const SECTIONS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/organizations", label: "Organizations", icon: Building2, end: false },
  { to: "/contacts", label: "Contacts", icon: Users, end: false },
  { to: "/deals", label: "Deals", icon: Briefcase, end: false },
  { to: "/pipeline", label: "Pipeline", icon: Kanban, end: false },
];

export function Sidebar() {
  return (
    <aside className={styles.side}>
      <div className={styles.brand}>
        <div className={styles.mark} aria-hidden="true">
          <i style={{ height: 12, background: "var(--green)" }} />
          <i style={{ height: 19, background: "var(--marigold)" }} />
          <i style={{ height: 26, background: "var(--coral)" }} />
        </div>
        <div className={styles.word}>Accountable</div>
      </div>
      <div className={styles.tagline}>Sales, accounted for.</div>
      <nav className={styles.nav} aria-label="Sections">
        {SECTIONS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) => (isActive ? `${styles.item} ${styles.active}` : styles.item)}
          >
            <Icon size={18} aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
      <div className={styles.today}>
        <div className={styles.todayLabel}>Today</div>
        <div className={styles.todayValue}>{formatDate(todayISO())}</div>
      </div>
      <ModeSwitch />
    </aside>
  );
}
