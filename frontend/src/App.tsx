import { Outlet, createBrowserRouter } from "react-router";
import { Sidebar } from "./ui/Sidebar";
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

function Layout() {
  return (
    <div className={styles.app}>
      <Sidebar />
      <main className={styles.main}>
        <Outlet />
      </main>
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
