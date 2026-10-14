export default function Loading() {
  return (
    <div role="status" aria-label="Loading your study page">
      <div className="skeleton" style={{ width: "55%" }} />
      <div className="skeleton" style={{ width: "80%" }} />
      <div className="skeleton large" />
      <span className="small muted">Loading your study page…</span>
    </div>
  );
}
