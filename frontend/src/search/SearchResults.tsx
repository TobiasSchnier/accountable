import { Briefcase, Building2, User } from "lucide-react";
import { formatAmount } from "../format";
import { StageBadge, StatusBadge } from "../ui/Badge";
import type { Match, SearchResults as Results } from "./queries";
import styles from "./Search.module.css";

/** One row of the results: where it leads, and what it shows. */
export type Hit = {
  key: string;
  to: string;
  kind: Kind;
  name: string;
  match: Match;
  detail: React.ReactNode;
};

type Kind = "organizations" | "contacts" | "deals";

const GROUPS: { kind: Kind; heading: string; one: string; icon: typeof Building2 }[] = [
  { kind: "organizations", heading: "Organizations", one: "organization", icon: Building2 },
  { kind: "contacts", heading: "Contacts", one: "contact", icon: User },
  { kind: "deals", heading: "Deals", one: "deal", icon: Briefcase },
];

/** Every row in the order shown, so the arrow keys can move through all three groups. */
export function hitsOf(results: Results): Hit[] {
  return [
    ...results.organizations.results.map((o) => ({
      key: `organizations-${o.id}`,
      to: `/organizations/${o.id}`,
      kind: "organizations" as const,
      name: o.name,
      match: o.match,
      detail: o.industry,
    })),
    ...results.contacts.results.map((c) => ({
      key: `contacts-${c.id}`,
      to: `/contacts/${c.id}`,
      kind: "contacts" as const,
      name: c.name,
      match: c.match,
      detail: (
        <>
          {c.organization_name ? <span>{c.organization_name}</span> : null}
          <StatusBadge status={c.status} />
        </>
      ),
    })),
    ...results.deals.results.map((d) => ({
      key: `deals-${d.id}`,
      to: `/deals/${d.id}`,
      kind: "deals" as const,
      name: d.name,
      match: d.match,
      detail: (
        <>
          <span>{d.organization_name}</span>
          <StageBadge stage={d.stage} small />
          <span className="mono">{formatAmount(d.value)}</span>
        </>
      ),
    })),
  ];
}

/** The name with the part that matched in semibold. Positions count characters, as the backend does. */
export function Highlighted({ name, match }: { name: string; match: Match }) {
  const characters = Array.from(name);
  return (
    <>
      {characters.slice(0, match.start).join("")}
      <strong className={styles.matched}>{characters.slice(match.start, match.end).join("")}</strong>
      {characters.slice(match.end).join("")}
    </>
  );
}

type Props = {
  id: string;
  text: string;
  results: Results;
  active: number;
  onHover: (index: number) => void;
  onOpen: (hit: Hit) => void;
};

/** The panel under the search box: three groups in order, the first 5 of each, and how many more match. */
export function SearchResults({ id, text, results, active, onHover, onOpen }: Props) {
  const hits = hitsOf(results);
  if (hits.length === 0) {
    return (
      <div className={styles.panel} id={id} role="listbox" aria-label="Search results">
        <p className={styles.nothing}>Nothing matches "{text.trim()}".</p>
      </div>
    );
  }
  return (
    <div className={styles.panel} id={id} role="listbox" aria-label="Search results">
      {GROUPS.filter(({ kind }) => results[kind].total > 0).map(({ kind, heading, one, icon: Icon }) => {
        const more = results[kind].total - results[kind].results.length;
        return (
          <div key={kind} role="group" aria-labelledby={`${id}-${kind}`} className={styles.group}>
            <div id={`${id}-${kind}`} className={styles.heading}>
              {heading}
            </div>
            {hits.map((hit, index) =>
              hit.kind === kind ? (
                <div
                  key={hit.key}
                  id={`${id}-${index}`}
                  role="option"
                  aria-selected={index === active}
                  className={`${styles.row} ${index === active ? styles.active : ""}`}
                  onMouseMove={() => onHover(index)}
                  // Before the box loses focus, so the panel is still there to be clicked.
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => onOpen(hit)}
                  // The box keeps the focus and handles the keys. These cover an option focused by other means.
                  tabIndex={-1}
                  onKeyDown={(event) => event.key === "Enter" && onOpen(hit)}
                >
                  <Icon size={16} aria-hidden className={styles.icon} />
                  <div className={styles.text}>
                    <div className={styles.name}>
                      <Highlighted name={hit.name} match={hit.match} />
                    </div>
                    {hit.detail ? <div className={styles.detail}>{hit.detail}</div> : null}
                  </div>
                </div>
              ) : null,
            )}
            {more > 0 ? (
              <div className={styles.more}>
                and {more} more {more === 1 ? one : heading.toLowerCase()}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
