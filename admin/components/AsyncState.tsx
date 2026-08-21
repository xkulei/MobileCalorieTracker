export function LoadingCard({ label = "Loading data" }: { label?: string }) {
  return (
    <div className="card">
      <div className="empty">{label}...</div>
    </div>
  );
}

export function ErrorCard({ message }: { message: string }) {
  return (
    <div className="card">
      <div className="error-box">{message}</div>
    </div>
  );
}
