"use client";

import { useEffect, useState } from "react";
import { adminFetch, formatDateTime, formatNumber } from "@/lib/api";
import { ErrorCard, LoadingCard } from "@/components/AsyncState";
import { MetricCard } from "@/components/MetricCard";

type AiPayload = {
  requests: number;
  errors: number;
  perDay: Array<{ date: string; count: number }>;
  topSubjects: Array<{ subject: string; count: number }>;
  latestErrors: Array<{
    id: number;
    message: string;
    level: string;
    created_at: string;
    context: Record<string, unknown>;
  }>;
};

export default function AiPage() {
  const [payload, setPayload] = useState<AiPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    adminFetch<AiPayload>("/api/admin/ai")
      .then(setPayload)
      .catch((nextError: Error) => setError(nextError.message));
  }, []);

  return (
    <>
      <div className="page-header">
        <div className="page-title">
          <h1>AI Usage</h1>
          <p>Analyze-food request activity, top callers, and recent model/provider errors.</p>
        </div>
      </div>

      {error ? <ErrorCard message={error} /> : null}
      {!payload && !error ? <LoadingCard label="Loading AI usage" /> : null}

      {payload ? (
        <>
          <div className="grid metrics-grid">
            <MetricCard label="Requests" value={formatNumber(payload.requests)} note="Rate-limit rows in selected window" />
            <MetricCard label="Errors" value={formatNumber(payload.errors)} note="Analyze-food error events" />
            <MetricCard label="Active Subjects" value={formatNumber(payload.topSubjects.length)} note="Unique users/fingerprints" />
            <MetricCard label="Days" value={formatNumber(payload.perDay.length)} note="Observed request days" />
          </div>

          <div className="grid two-col">
            <div className="card table-wrap">
              <h2 style={{ marginTop: 0 }}>Requests by Day</h2>
              <table className="table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Requests</th>
                  </tr>
                </thead>
                <tbody>
                  {payload.perDay.map((row) => (
                    <tr key={row.date}>
                      <td>{row.date}</td>
                      <td>{row.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="card table-wrap">
              <h2 style={{ marginTop: 0 }}>Top Subjects</h2>
              <table className="table">
                <thead>
                  <tr>
                    <th>Subject</th>
                    <th>Requests</th>
                  </tr>
                </thead>
                <tbody>
                  {payload.topSubjects.map((row) => (
                    <tr key={row.subject}>
                      <td>{row.subject}</td>
                      <td>{row.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card table-wrap">
            <h2 style={{ marginTop: 0 }}>Recent AI Errors</h2>
            <table className="table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Level</th>
                  <th>Message</th>
                  <th>Context</th>
                </tr>
              </thead>
              <tbody>
                {payload.latestErrors.map((event) => (
                  <tr key={event.id}>
                    <td>{formatDateTime(event.created_at)}</td>
                    <td><span className={`pill ${event.level}`}>{event.level}</span></td>
                    <td>{event.message}</td>
                    <td><pre className="code">{JSON.stringify(event.context, null, 2)}</pre></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!payload.latestErrors.length ? <div className="empty">No AI errors in this window.</div> : null}
          </div>
        </>
      ) : null}
    </>
  );
}
