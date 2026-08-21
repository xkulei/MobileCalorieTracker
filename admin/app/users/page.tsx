"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { adminFetch, formatDateTime } from "@/lib/api";
import { ErrorCard, LoadingCard } from "@/components/AsyncState";

type UserListRow = {
  id: string;
  email?: string;
  created_at?: string;
  last_sign_in_at?: string;
  confirmed_at?: string;
  profile: {
    display_name: string | null;
    daily_calorie_goal: number | null;
    goal: string | null;
    onboarding_completed_at: string | null;
  } | null;
};

type UsersPayload = {
  users: UserListRow[];
  page: number;
  perPage: number;
  total: number;
};

export default function UsersPage() {
  const [query, setQuery] = useState("");
  const [payload, setPayload] = useState<UsersPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  function load(path = "/api/admin/users") {
    setLoading(true);
    setError(null);
    adminFetch<UsersPayload>(path)
      .then(setPayload)
      .catch((nextError: Error) => setError(nextError.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
  }, []);

  function onSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    load(`/api/admin/users?${params.toString()}`);
  }

  return (
    <>
      <div className="page-header">
        <div className="page-title">
          <h1>Users</h1>
          <p>Search support accounts, profile state, onboarding, and last sign-in activity.</p>
        </div>
      </div>

      <div className="card">
        <div className="toolbar">
          <form onSubmit={onSearch}>
            <input className="input" onChange={(event) => setQuery(event.target.value)} placeholder="Email, user id, or display name" value={query} />
            <button className="button" type="submit">Search</button>
          </form>
          <span className="muted">{payload ? `${payload.users.length} shown of ${payload.total}` : ""}</span>
        </div>
      </div>

      {error ? <ErrorCard message={error} /> : null}
      {loading ? <LoadingCard label="Loading users" /> : null}

      {!loading && payload ? (
        <div className="card table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>User</th>
                <th>Profile</th>
                <th>Goal</th>
                <th>Onboarding</th>
                <th>Last Sign In</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {payload.users.map((user) => (
                <tr key={user.id}>
                  <td>
                    <strong>{user.email ?? "No email"}</strong>
                    <br />
                    <span className="muted">{user.id}</span>
                  </td>
                  <td>{user.profile?.display_name ?? "-"}</td>
                  <td>
                    {user.profile?.goal ?? "-"}
                    <br />
                    <span className="muted">{user.profile?.daily_calorie_goal ? `${user.profile.daily_calorie_goal} kcal` : ""}</span>
                  </td>
                  <td>
                    <span className={`pill ${user.profile?.onboarding_completed_at ? "success" : "warning"}`}>
                      {user.profile?.onboarding_completed_at ? "Complete" : "Incomplete"}
                    </span>
                  </td>
                  <td>{formatDateTime(user.last_sign_in_at)}</td>
                  <td>
                    <Link className="button secondary" href={`/users/${user.id}`}>Open</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!payload.users.length ? <div className="empty">No users found.</div> : null}
        </div>
      ) : null}
    </>
  );
}
