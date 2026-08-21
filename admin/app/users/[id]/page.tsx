"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { adminFetch, formatDateTime, formatNumber } from "@/lib/api";
import { ErrorCard, LoadingCard } from "@/components/AsyncState";
import { MetricCard } from "@/components/MetricCard";

type Meal = {
  id: string;
  meal_type: string;
  total_calories: number;
  total_protein: number;
  total_carbs: number;
  total_fat: number;
  date: string;
  created_at: string;
  meal_items?: Array<{
    food_name: string;
    quantity: number;
    serving_size: string;
    calories: number;
  }>;
};

type UserDetail = {
  user: {
    id: string;
    email?: string;
    created_at?: string;
    last_sign_in_at?: string;
  };
  profile: Record<string, unknown> | null;
  meals: Meal[];
  mealCount: number;
  weights: Array<Record<string, unknown>>;
  targetAdjustments: Array<Record<string, unknown>>;
  reminders: Record<string, unknown> | null;
  contentCounts: {
    customFoods: number;
    recentFoods: number;
    mealTemplates: number;
  };
  auditLogs: Array<Record<string, unknown>>;
};

export default function UserDetailPage() {
  const params = useParams<{ id: string }>();
  const [detail, setDetail] = useState<UserDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    adminFetch<UserDetail>(`/api/admin/users/${params.id}`)
      .then(setDetail)
      .catch((nextError: Error) => setError(nextError.message));
  }, [params.id]);

  return (
    <>
      <div className="page-header">
        <div className="page-title">
          <h1>User Detail</h1>
          <p>Profile, meal activity, weights, reminders, and audit history.</p>
        </div>
        <Link className="button secondary" href="/users">Back to users</Link>
      </div>

      {error ? <ErrorCard message={error} /> : null}
      {!detail && !error ? <LoadingCard label="Loading user" /> : null}

      {detail ? (
        <>
          <div className="grid metrics-grid">
            <MetricCard label="Meals" value={formatNumber(detail.mealCount)} note="All-time meal logs" />
            <MetricCard label="Custom Foods" value={formatNumber(detail.contentCounts.customFoods)} note="Personal food library" />
            <MetricCard label="Recent Foods" value={formatNumber(detail.contentCounts.recentFoods)} note="Food reuse rows" />
            <MetricCard label="Templates" value={formatNumber(detail.contentCounts.mealTemplates)} note="Saved meals" />
          </div>

          <div className="grid two-col">
            <div className="card stack">
              <h2 style={{ margin: 0 }}>Account</h2>
              <div>
                <strong>{detail.user.email ?? "No email"}</strong>
                <br />
                <span className="muted">{detail.user.id}</span>
              </div>
              <div className="grid metrics-grid" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
                <div>
                  <div className="metric-label">Created</div>
                  <div>{formatDateTime(detail.user.created_at)}</div>
                </div>
                <div>
                  <div className="metric-label">Last Sign In</div>
                  <div>{formatDateTime(detail.user.last_sign_in_at)}</div>
                </div>
              </div>
              <pre className="code">{JSON.stringify(detail.profile, null, 2)}</pre>
            </div>

            <div className="card stack">
              <h2 style={{ margin: 0 }}>Reminder Preferences</h2>
              <pre className="code">{JSON.stringify(detail.reminders, null, 2)}</pre>
            </div>
          </div>

          <div className="card table-wrap">
            <div className="toolbar">
              <h2 style={{ margin: 0 }}>Recent Meals</h2>
            </div>
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Meal</th>
                  <th>Calories</th>
                  <th>Macros</th>
                  <th>Items</th>
                </tr>
              </thead>
              <tbody>
                {detail.meals.map((meal) => (
                  <tr key={meal.id}>
                    <td>{meal.date}</td>
                    <td>{meal.meal_type}</td>
                    <td>{meal.total_calories}</td>
                    <td>
                      P {meal.total_protein}g / C {meal.total_carbs}g / F {meal.total_fat}g
                    </td>
                    <td>
                      {(meal.meal_items ?? []).slice(0, 4).map((item) => (
                        <div key={`${meal.id}-${item.food_name}`}>
                          {item.food_name} <span className="muted">({item.calories} kcal)</span>
                        </div>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!detail.meals.length ? <div className="empty">No recent meals.</div> : null}
          </div>

          <div className="grid two-col">
            <div className="card">
              <h2 style={{ marginTop: 0 }}>Recent Weights</h2>
              <pre className="code">{JSON.stringify(detail.weights, null, 2)}</pre>
            </div>
            <div className="card">
              <h2 style={{ marginTop: 0 }}>Calorie Target Adjustments</h2>
              <pre className="code">{JSON.stringify(detail.targetAdjustments, null, 2)}</pre>
            </div>
          </div>

          <div className="card">
            <h2 style={{ marginTop: 0 }}>Profile Audit Logs</h2>
            <pre className="code">{JSON.stringify(detail.auditLogs, null, 2)}</pre>
          </div>
        </>
      ) : null}
    </>
  );
}
