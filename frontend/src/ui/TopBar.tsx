import { SearchBox } from "../search/SearchBox";
import { UserMenu } from "./UserMenu";
import styles from "./TopBar.module.css";

/** Across the main area, above the page header: search on the left, your initials on the right. */
export function TopBar() {
  return (
    <header className={styles.bar}>
      <SearchBox />
      <div className={styles.end}>
        <UserMenu />
      </div>
    </header>
  );
}
