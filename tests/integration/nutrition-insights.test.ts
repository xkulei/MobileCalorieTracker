import test from "node:test";
import assert from "node:assert/strict";
import {
  buildProteinSuggestion,
  calculateCompleteDayStreakFromMeals,
  calculateGoalEta,
  calculateWeeklyAdherence,
  clampToQuietHours
} from "../../src/lib/nutritionInsights";
import { formatDateKey, subDays } from "../../src/lib/date";

test("weekly adherence score decreases when average delta is high", () => {
  const metrics = calculateWeeklyAdherence(
    [
      { date: "2026-03-01", calories: 2600 },
      { date: "2026-03-02", calories: 2500 },
      { date: "2026-03-03", calories: 2700 }
    ],
    2000
  );

  assert.ok(metrics.adherenceScore < 90);
});

test("complete-day streak counts only days with breakfast/lunch/dinner", () => {
  const today = new Date();
  const todayKey = formatDateKey(today);
  const yesterdayKey = formatDateKey(subDays(today, 1));
  const twoDaysAgoKey = formatDateKey(subDays(today, 2));

  const streak = calculateCompleteDayStreakFromMeals([
    { date: todayKey, meal_type: "breakfast" },
    { date: todayKey, meal_type: "lunch" },
    { date: todayKey, meal_type: "dinner" },
    { date: yesterdayKey, meal_type: "breakfast" },
    { date: yesterdayKey, meal_type: "lunch" },
    { date: yesterdayKey, meal_type: "dinner" },
    { date: twoDaysAgoKey, meal_type: "breakfast" }
  ]);

  assert.equal(streak, 2);
});

test("goal ETA responds with trend mismatch", () => {
  const eta = calculateGoalEta(80, 75, 0.4);
  assert.equal(eta, "Trend moving away");
});

test("quiet-hour clamping shifts reminders outside quiet time", () => {
  const shifted = clampToQuietHours("23:10", "22:00", "06:00");
  assert.equal(shifted, "06:30");
});

test("protein suggestion gives actionable gap", () => {
  const suggestion = buildProteinSuggestion({
    totalProtein: 90,
    proteinTarget: 130,
    remainingCalories: 600
  });

  assert.match(suggestion, /\+40g protein/);
});
