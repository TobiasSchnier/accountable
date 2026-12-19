import { Outlet, createBrowserRouter } from "react-router";
import { SignInPage } from "./auth/SignInPage";
import { useSession } from "./auth/session";
import { Sidebar } from "./ui/Sidebar";
import { LoadError } from "./ui/States";
import { TopBar } from "./ui/TopBar";
import { Toasts } from "./ui/Toasts";
import { DashboardPage } from "./dashboard/DashboardPage";
import { OrganizationsPage } from "./organizations/OrganizationsPage";
import { OrganizationPage } from "./organizations/OrganizationPage";
import { ContactsPage } from "./contacts/ContactsPage";
import { ContactPage } from "./contacts/ContactPage";
import { DealsPage } from "./deals/DealsPage";
import { DealPage } from "./deals/DealPage";
import { PipelinePage } from "./pipeline/PipelinePage";
import { NotFoundPage } from "./ui/NotFoundPage";
import styles from "./App.module.css";

/** Signed out, every address shows the sign-in screen. Signed in, the sidebar, the top bar and the page. */
function Layout() {
  const { status } = useSession();
  if (status === "signedOut") return <SignInPage />;
  if (status === "loading") return null;
  return (
    <div className={styles.app}>
      <Sidebar />
      <div className={styles.content}>
        <TopBar />
        <main className={styles.main}>{status === "unavailable" ? <LoadError what="page" /> : <Outlet />}</main>
      </div>
      <Toasts />
    </div>
  );
}

export const router = createBrowserRouter([
  {
    path: "/",
    Component: Layout,
    children: [
      { index: true, Component: DashboardPage },
      { path: "pipeline", Component: PipelinePage },
      { path: "deals", Component: DealsPage },
      { path: "deals/:id", Component: DealPage },
      { path: "contacts", Component: ContactsPage },
      { path: "contacts/:id", Component: ContactPage },
      { path: "organizations", Component: OrganizationsPage },
      { path: "organizations/:id", Component: OrganizationPage },
      { path: "*", Component: NotFoundPage },
    ],
  },
]);
