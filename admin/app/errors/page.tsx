"use client";

import { FormEvent, useEffect, useState } from "react";
import { adminFetch, formatDateTime } from "@/lib/api";
import { ErrorCard, LoadingCard } from "@/components/AsyncState";

type ErrorEvent = {
  id: number;
  source: string;
  level: string;
  message: string;
  stack?: string | null;
  context: Record<string, unknown>;
  user_id?: string | null;
  request_id?: string | null;
  created_at: string;
};

export default function ErrorsPage() {
  const [events, setEvents] = useState<ErrorEvent[]>([]);
  const [level, setLevel] = useState("all");
  const [source, setSource] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  function load(path = "/api/admin/errors") {
    setLoading(true);
    setError(null);
    adminFetch<{ errors: ErrorEvent[] }>(path)
      .then((payload) => setEvents(payload.errors))
      .catch((nextError: Error) => setError(nextError.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
  }, []);

  function onFilter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    params.set("level", level);
    if (source.trim()) params.set("source", source.trim());
    load(`/api/admin/errors?${params.toString()}`);
  }

  return (
    <>
      <div className="page-header">
        <div className="page-title">
          <h1>Errors</h1>
          <p>Frontend and edge-function events from `error_events`.</p>
        </div>
      </div>

      <div className="card">
        <form className="form-row" onSubmit={onFilter}>
          <select className="select" onChange={(event) => setLevel(event.target.value)} value={level}>
            <option value="all">All levels</option>
            <option value="error">Error</option>
            <option value="warning">Warning</option>
            <option value="info">Info</option>
          </select>
          <input className="input" onChange={(event) => setSource(event.target.value)} placeholder="Source contains" value={source} />
          <button className="button" type="submit">Filter</button>
        </form>
      </div>

      {error ? <ErrorCard message={error} /> : null}
      {loading ? <LoadingCard label="Loading errors" /> : null}

      {!loading ? (
        <div className="card table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Level</th>
                <th>Source</th>
                <th>Message</th>
                <th>User</th>
              </tr>
            </thead>
            <tbody>
              {events.map((event) => (
                <tr key={event.id}>
                  <td>{formatDateTime(event.created_at)}</td>
                  <td><span className={`pill ${event.level}`}>{event.level}</span></td>
                  <td>{event.source}</td>
                  <td>
                    <strong>{event.message}</strong>
                    {event.stack ? <pre className="code" style={{ marginTop: 8 }}>{event.stack.slice(0, 1000)}</pre> : null}
                  </td>
                  <td>{event.user_id ?? "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!events.length ? <div className="empty">No matching errors.</div> : null}
        </div>
      ) : null}
    </>
  );
}
