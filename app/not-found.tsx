export default function NotFound() {
  return (
    <div className="empty">
      <h1>This content is not available</h1>
      <p>The requested lesson or item is not in your mounted corpus.</p>
      <a href="/lessons" className="button button-primary">
        Return to lessons
      </a>
    </div>
  );
}
