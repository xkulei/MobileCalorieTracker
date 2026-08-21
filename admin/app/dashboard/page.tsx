"use client";

import { useEffect, useState } from "react";
import { adminFetch, formatNumber } from "@/lib/api";
import { ErrorCard, LoadingCard } from "@/components/AsyncState";
import { MetricCard } from "@/components/MetricCard";

type Metrics = {
  users: number;
  onboardedUsers: number;
  onboardingRate: number;
  mealsToday: number;
  mealsLast7Days: number;
  weightCheckinsLast7Days: number;
  errorsLast24Hours: number;
  aiErrorsLast24Hours: number;
  analyzeFoodRequestsLast24Hours: number;
  customFoods: number;
  mealTemplates: number;
};

export default function DashboardPage() {
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    adminFetch<Metrics>("/api/admin/metrics")
      .then(setMetrics)
      .catch((nextError: Error) => setError(nextError.message));
  }, []);

  return (
    <>
      <div className="page-header">
        <div className="page-title">
          <h1>Overview</h1>
          <p>Live operational health for users, logging activity, AI analysis, and reliability.</p>
        </div>
      </div>

      {error ? <ErrorCard message={error} /> : null}
      {!metrics && !error ? <LoadingCard /> : null}

      {metrics ? (
        <>
          <div className="grid metrics-grid">
            <MetricCard label="Users" value={formatNumber(metrics.users)} note={`${metrics.onboardingRate}% onboarded`} />
            <MetricCard label="Meals Today" value={formatNumber(metrics.mealsToday)} note={`${formatNumber(metrics.mealsLast7Days)} in last 7 days`} />
            <MetricCard label="AI Requests 24h" value={formatNumber(metrics.analyzeFoodRequestsLast24Hours)} note={`${formatNumber(metrics.aiErrorsLast24Hours)} AI errors`} />
            <MetricCard label="Errors 24h" value={formatNumber(metrics.errorsLast24Hours)} note="Frontend and edge events" />
          </div>

          <div className="grid metrics-grid">
            <MetricCard label="Onboarded" value={formatNumber(metrics.onboardedUsers)} note="Completed profile setup" />
            <MetricCard label="Weight Check-ins" value={formatNumber(metrics.weightCheckinsLast7Days)} note="Created in last 7 days" />
            <MetricCard label="Custom Foods" value={formatNumber(metrics.customFoods)} note="User-created foods" />
            <MetricCard label="Meal Templates" value={formatNumber(metrics.mealTemplates)} note="Saved user templates" />
          </div>
        </>
      ) : null}
    </>
  );
}
