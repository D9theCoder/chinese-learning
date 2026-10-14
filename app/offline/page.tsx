export default function Page() {
  return (
    <div className="empty">
      <h1>You are offline</h1>
      <p>
        Online source pages need a connection. Your downloaded lessons and local
        practice records are available through the offline study screen.
      </p>
      <a href="/study" className="button button-primary">
        Open downloaded study
      </a>
    </div>
  );
}
