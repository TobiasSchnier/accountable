export function Loading() {
  return (
    <div className="state" role="status">
      Loading…
    </div>
  );
}

export function LoadError({ what }: { what: string }) {
  return (
    <div className="state" role="alert">
      Couldn't load the {what}. Check that Accountable is running, then refresh the page.
    </div>
  );
}

export function NotFound({ what }: { what: string }) {
  return (
    <div className="state" role="alert">
      This {what} doesn't exist. It may have been deleted.
    </div>
  );
}
