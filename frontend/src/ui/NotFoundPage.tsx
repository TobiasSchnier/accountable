import { Link } from "react-router";
import { PageHeader } from "./PageHeader";

export function NotFoundPage() {
  return (
    <>
      <PageHeader title="Page not found" />
      <p>
        There's nothing at this address.{" "}
        <Link className="link" to="/">
          Go to the dashboard
        </Link>
      </p>
    </>
  );
}
