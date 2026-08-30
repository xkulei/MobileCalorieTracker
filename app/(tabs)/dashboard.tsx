import { useCallback, useEffect, useMemo } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import Svg, { Circle } from "react-native-svg";
import { formatDateKey, formatShortDate, parseDateKey, subDays } from "@/lib/date";
import { calculateDailyMacroTargets } from "@/lib/calorieTarget";
import { buildProteinSuggestion, calculateWeeklyAdherence } from "@/lib/nutritionInsights";
import { useCompleteDayStreak, useMealStreak, useMealsByDate, useMealsByRange } from "@/hooks/useMeals";
import { useProfile } from "@/hooks/useProfile";
import { useSmartMealReminders } from "@/hooks/useReminders";
import { useAdaptiveCalorieRecalculation } from "@/hooks/useWeights";
import type { MealType } from "@/shared/schemas";
import { AppScreen } from "@/components/layout/AppScreen";
import { AdBanner } from "@/components/ads/AdBanner";
import { AppCard } from "@/components/ui/AppCard";
import { LoadFailureCard } from "@/components/ui/LoadFailureCard";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { useThemePreference } from "@/providers/ThemePreferenceProvider";
import { type AppColors } from "@/theme/tokens";

const mealTypes: MealType[] = ["breakfast", "lunch", "dinner", "snack"];

const MEAL_META: Record<
  MealType,
  { label: string; icon: keyof typeof MaterialCommunityIcons.glyphMap; color: string }
> = {
  breakfast: { label: "Breakfast", icon: "coffee-outline", color: "#f59e0b" },
  lunch: { label: "Lunch", icon: "white-balance-sunny", color: "#10b981" },
  dinner: { label: "Dinner", icon: "moon-waning-crescent", color: "#6366f1" },
  snack: { label: "Snack", icon: "cookie-outline", color: "#f43f5e" }
};

// ---- Ring primitive -------------------------------------------------------
// A single circular progress ring built on react-native-svg. Used for the
// hero calorie ring and the three mini macro rings. `children` is centered
// inside via absolute positioning so callers can drop a number/icon in.
function Ring({
  size,
  strokeWidth,
  progress,
  color,
  trackColor,
  children
}: {
  size: number;
  strokeWidth: number;
  progress: number;
  color: string;
  trackColor: string;
  children?: React.ReactNode;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(progress, 100));
  const dashoffset = circumference * (1 - clamped / 100);

  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: "-90deg" }] }}>
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke={trackColor} strokeWidth={strokeWidth} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={dashoffset}
          strokeLinecap="round"
        />
      </Svg>
      {children ? <View style={StyleSheet.absoluteFill}>{children}</View> : null}
    </View>
  );
}

function MiniRing({
  styles,
  label,
  color,
  bg,
  current,
  target,
  pct,
  unit
}: {
  styles: ReturnType<typeof createMiniRingStyles>;
  label: string;
  color: string;
  bg: string;
  current: number;
  target: number;
  pct: number;
  unit: string;
}) {
  return (
    <View
      style={styles.wrap}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }}
      accessibilityLabel={`${label}: ${current} of ${target} ${unit}`}
    >
      <Ring size={56} strokeWidth={6} progress={pct} color={color} trackColor={bg}>
        <View style={styles.ringCenter}>
          <Text style={[styles.ringPct, { color }]}>{Math.round(pct)}%</Text>
        </View>
      </Ring>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.values}>
        {current}
        <Text style={styles.valuesUnit}>{unit}</Text> / {target}
        {unit}
      </Text>
    </View>
  );
}

export default function DashboardScreen() {
  const { colors } = useThemePreference();
  const styles = useMemo(() => createDashboardStyles(colors), [colors]);
  const miniRingStyles = useMemo(() => createMiniRingStyles(colors), [colors]);
  const macroRingTrackColors = useMemo(
    () => ({
      protein: colors.primarySoft,
      carbs: colors.successSoft,
      fat: "#fde68a"
    }),
    [colors.primarySoft, colors.successSoft]
  );
  const mealBgColors = useMemo<Record<MealType, string>>(
    () => ({
      breakfast: colors.warningSoft,
      lunch: colors.successSoft,
      dinner: colors.primarySoft,
      snack: colors.dangerSoft
    }),
    [colors]
  );

  const today = useMemo(() => new Date(), []);
  const todayKey = formatDateKey(today);
  const weeklyStartKey = formatDateKey(subDays(today, 6));

  const mealsQuery = useMealsByDate(todayKey);
  const weekMealsQuery = useMealsByRange(weeklyStartKey, todayKey);
  const streakQuery = useMealStreak();
  const completeDayStreakQuery = useCompleteDayStreak();
  const profileQuery = useProfile();
  const { reminders, isLoading: remindersLoading } = useSmartMealReminders();
  const adaptiveRecalculate = useAdaptiveCalorieRecalculation();
  const meals = mealsQuery.data ?? [];
  const weekMeals = weekMealsQuery.data ?? [];
  const streak = streakQuery.data ?? 0;
  const completeDayStreak = completeDayStreakQuery.data ?? 0;
  const profile = profileQuery.data;

  const mealsByType = useMemo(() => {
    const grouped: Record<MealType, typeof meals> = { breakfast: [], lunch: [], dinner: [], snack: [] };
    for (const meal of meals) {
      grouped[meal.meal_type]?.push(meal);
    }
    return grouped;
  }, [meals]);

  const totalCalories = meals.reduce((sum, meal) => sum + (meal.total_calories || 0), 0);
  const totalProtein = meals.reduce((sum, meal) => sum + (meal.total_protein || 0), 0);
  const totalCarbs = meals.reduce((sum, meal) => sum + (meal.total_carbs || 0), 0);
  const totalFat = meals.reduce((sum, meal) => sum + (meal.total_fat || 0), 0);
  const dailyGoal = profile?.daily_calorie_goal ?? 2000;
  const profileWeightKg = Number(profile?.weight_kg ?? NaN);
  const macroTargets = calculateDailyMacroTargets({
    dailyCalories: dailyGoal,
    goal: profile?.goal,
    weightKg: Number.isFinite(profileWeightKg) ? profileWeightKg : null,
    dietaryPreference: profile?.dietary_preference
  });

  const progress = Math.min((totalCalories / Math.max(dailyGoal, 1)) * 100, 100);
  const isOverGoal = totalCalories > dailyGoal;
  const remaining = Math.max(dailyGoal - totalCalories, 0);
  const overBy = Math.max(totalCalories - dailyGoal, 0);
  const summaryLabel = isOverGoal ? "Over by" : "Remaining";
  const summaryValue = isOverGoal ? overBy : remaining;
  const proteinProgress = Math.min((totalProtein / Math.max(macroTargets.proteinGrams, 1)) * 100, 100);
  const carbsProgress = Math.min((totalCarbs / Math.max(macroTargets.carbsGrams, 1)) * 100, 100);
  const fatProgress = Math.min((totalFat / Math.max(macroTargets.fatGrams, 1)) * 100, 100);
  const macroAdherence = Math.round((proteinProgress + carbsProgress + fatProgress) / 3);

  const macroFitSub = useMemo(() => {
    if (totalCalories === 0) return "Log meals";
    if (macroAdherence >= 90) return "On track";
    const gaps: Array<{ label: string; pct: number }> = [
      { label: "Protein low", pct: proteinProgress },
      { label: "Carbs low", pct: carbsProgress },
      { label: "Fat low", pct: fatProgress }
    ];
    return gaps.reduce((min, g) => (g.pct < min.pct ? g : min), gaps[0]).label;
  }, [totalCalories, macroAdherence, proteinProgress, carbsProgress, fatProgress]);

  const weeklyAdherence = calculateWeeklyAdherence(
    weekMeals.map((meal) => ({ date: meal.date, calories: meal.total_calories || 0 })),
    dailyGoal
  );
  const proteinSuggestion = buildProteinSuggestion({
    totalProtein,
    proteinTarget: macroTargets.proteinGrams,
    remainingCalories: dailyGoal - totalCalories
  });

  const loading = mealsQuery.isLoading || profileQuery.isLoading || weekMealsQuery.isLoading;
  const isRefreshing =
    mealsQuery.isRefetching ||
    weekMealsQuery.isRefetching ||
    profileQuery.isRefetching ||
    streakQuery.isRefetching ||
    completeDayStreakQuery.isRefetching;
  const hasBlockingError = Boolean((profileQuery.isError && !profile) || (mealsQuery.isError && meals.length === 0));
  const weeklyScoreUnavailable = weekMealsQuery.isError && weekMeals.length === 0;

  const handleRefresh = useCallback(() => {
    void Promise.all([
      mealsQuery.refetch(),
      weekMealsQuery.refetch(),
      profileQuery.refetch(),
      streakQuery.refetch(),
      completeDayStreakQuery.refetch()
    ]);
  }, [completeDayStreakQuery, mealsQuery, profileQuery, streakQuery, weekMealsQuery]);

  const handleAddMeal = useCallback((mealType: MealType) => {
    router.push({ pathname: "/(tabs)/add-meal", params: { type: mealType } });
  }, []);

  useEffect(() => {
    if (!profile?.adaptive_calorie_target_enabled || adaptiveRecalculate.isPending) return;
    const todayStart = new Date(today);
    todayStart.setHours(0, 0, 0, 0);
    const lastDate = profile.last_target_recalculated_on ? parseDateKey(profile.last_target_recalculated_on) : null;
    const lastMs = lastDate ? lastDate.getTime() : 0;
    const daysSinceLast = lastDate ? Math.floor((todayStart.getTime() - lastMs) / (1000 * 60 * 60 * 24)) : 999;
    if (daysSinceLast < 7) return;
    void adaptiveRecalculate.mutateAsync(undefined).catch(() => {});
  }, [adaptiveRecalculate, profile, today, todayKey]);

  const firstName = profile?.display_name?.split(" ")[0] || "there";
  const dayOfWeek = today.toLocaleDateString("en-US", { weekday: "long" });

  return (
    <AppScreen onRefresh={handleRefresh} refreshing={isRefreshing}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Good {getTimeGreeting(today)},</Text>
          <Text style={styles.title} accessibilityRole="header">
            {firstName} 👋
          </Text>
        </View>
        <View style={styles.headerActions}>
          <ThemeToggle />
          <View style={styles.dateChip} accessibilityLabel={formatShortDate(today)}>
            <Text style={styles.dateChipDay}>{dayOfWeek.slice(0, 3)}</Text>
            <Text style={styles.dateChipDate}>{today.getDate()}</Text>
          </View>
        </View>
      </View>

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator color={colors.primary} size="large" />
          <Text style={styles.loadingText}>Loading your data…</Text>
        </View>
      ) : hasBlockingError ? (
        <LoadFailureCard
          title="Dashboard temporarily unavailable"
          message="We could not refresh your latest data. Pull down or tap retry to recover."
          onAction={handleRefresh}
        />
      ) : (
        <>
          {/* Hero: calorie ring + macro rings */}
          <View style={styles.heroCard}>
            <View style={styles.heroTopRow}>
              <Ring
                size={148}
                strokeWidth={14}
                progress={progress}
                color={isOverGoal ? colors.danger : colors.success}
                trackColor={colors.border}
              >
                <View style={styles.heroRingCenter}>
                  <Text style={styles.heroCalories}>{totalCalories.toLocaleString()}</Text>
                  <Text style={styles.heroGoal}>/ {dailyGoal.toLocaleString()} kcal</Text>
                  <View style={[styles.heroBadge, isOverGoal ? styles.heroBadgeOver : styles.heroBadgeUnder]}>
                    <Text style={[styles.heroBadgeText, isOverGoal ? styles.heroBadgeTextOver : styles.heroBadgeTextUnder]}>
                      {summaryLabel} {summaryValue}
                    </Text>
                  </View>
                </View>
              </Ring>

              <View style={styles.heroMiniRings}>
                <MiniRing
                  styles={miniRingStyles}
                  label="Protein"
                  color={colors.primary}
                  bg={macroRingTrackColors.protein}
                  current={Math.round(totalProtein)}
                  target={macroTargets.proteinGrams}
                  pct={proteinProgress}
                  unit="g"
                />
                <MiniRing
                  styles={miniRingStyles}
                  label="Carbs"
                  color={colors.success}
                  bg={macroRingTrackColors.carbs}
                  current={Math.round(totalCarbs)}
                  target={macroTargets.carbsGrams}
                  pct={carbsProgress}
                  unit="g"
                />
                <MiniRing
                  styles={miniRingStyles}
                  label="Fat"
                  color={colors.warning}
                  bg={macroRingTrackColors.fat}
                  current={Math.round(totalFat)}
                  target={macroTargets.fatGrams}
                  pct={fatProgress}
                  unit="g"
                />
              </View>
            </View>

            {proteinSuggestion ? (
              <View style={styles.suggestionRow}>
                <MaterialCommunityIcons name="lightbulb-outline" size={14} color="#fbbf24" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
                <Text style={styles.suggestionText}>{proteinSuggestion}</Text>
              </View>
            ) : null}
          </View>

          {/* Stat chip strip */}
          <View style={styles.chipRow}>
            <View style={styles.chip}>
              <View style={[styles.chipIcon, { backgroundColor: colors.warningSoft }]}>
                <MaterialCommunityIcons name="fire" size={16} color="#f97316" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
              </View>
              <View style={styles.chipText}>
                <Text style={styles.chipValue}>{completeDayStreakQuery.isLoading ? "—" : completeDayStreak}</Text>
                <Text style={styles.chipLabel} numberOfLines={1} ellipsizeMode="tail">
                  {streakQuery.isLoading ? "Day streak" : `Any-log ${streak}d`}
                </Text>
              </View>
            </View>

            <View style={styles.chip}>
              <View style={[styles.chipIcon, { backgroundColor: colors.primarySoft }]}>
                <MaterialCommunityIcons name="chart-line" size={16} color="#6366f1" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
              </View>
              <View style={styles.chipText}>
                <Text style={styles.chipValue}>{weeklyScoreUnavailable ? "—" : `${weeklyAdherence.adherenceScore}%`}</Text>
                <Text style={styles.chipLabel} numberOfLines={1} ellipsizeMode="tail">
                  {weeklyScoreUnavailable
                    ? "Unavailable"
                    : weeklyAdherence.trackedDays
                    ? `${weeklyAdherence.averageDelta >= 0 ? "+" : ""}${weeklyAdherence.averageDelta} avg`
                    : "Log more days"}
                </Text>
              </View>
            </View>

            <View style={styles.chip}>
              <View style={[styles.chipIcon, { backgroundColor: colors.successSoft }]}>
                <MaterialCommunityIcons name="target" size={16} color="#10b981" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
              </View>
              <View style={styles.chipText}>
                <Text style={styles.chipValue}>{macroAdherence}%</Text>
                <Text style={styles.chipLabel} numberOfLines={1} ellipsizeMode="tail">{macroFitSub}</Text>
              </View>
            </View>
          </View>

          <AdBanner />

          {/* Smart Reminders */}
          {!remindersLoading && reminders.length > 0 && (
            <AppCard style={styles.reminderCard}>
              <View style={styles.reminderHeader}>
                <MaterialCommunityIcons name="bell-ring-outline" size={16} color="#8b5cf6" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
                <Text style={styles.reminderTitle}>Upcoming reminders</Text>
              </View>
              <View style={styles.reminderList}>
                {reminders.map((reminder) => (
                  <View key={reminder.mealType} style={styles.reminderItem}>
                    <View style={styles.reminderDot} />
                    <Text style={styles.reminderText}>
                      <Text style={styles.reminderMealType}>
                        {reminder.mealType[0].toUpperCase()}
                        {reminder.mealType.slice(1)}
                      </Text>
                      {"  "}
                      {reminder.time}
                    </Text>
                  </View>
                ))}
              </View>
            </AppCard>
          )}

          {/* Today's Meals — vertical timeline */}
          <View style={styles.mealsSectionHeader}>
            <Text style={styles.sectionTitle}>Today's meals</Text>
            <Text style={styles.mealsSectionSub}>{meals.length > 0 ? `${meals.length} logged` : "Tap to add"}</Text>
          </View>

          <View style={styles.timeline}>
            {mealTypes.map((mealType, index) => {
              const typeMeals = mealsByType[mealType];
              const allItems = typeMeals.flatMap((meal) => meal.meal_items || []);
              const calories = typeMeals.reduce((sum, meal) => sum + (meal.total_calories || 0), 0);
              const hasItems = allItems.length > 0;
              const meta = MEAL_META[mealType];
              const isLast = index === mealTypes.length - 1;

              return (
                <View key={mealType} style={styles.timelineRow}>
                  <View style={styles.timelineRail}>
                    <View style={[styles.timelineDot, { backgroundColor: meta.color }, !hasItems && styles.timelineDotEmpty]}>
                      <MaterialCommunityIcons name={meta.icon} color={hasItems ? "white" : meta.color} size={16} />
                    </View>
                    {!isLast && <View style={styles.timelineLine} />}
                  </View>

                  <Pressable
                    onPress={() => handleAddMeal(mealType)}
                    accessibilityRole="button"
                    accessibilityLabel={
                      hasItems
                        ? `${meta.label}, ${allItems.length} item${allItems.length > 1 ? "s" : ""}, ${calories} calories`
                        : `${meta.label}, no items logged. Tap to add.`
                    }
                    style={({ pressed }) => [styles.timelineCardWrap, pressed && styles.mealCardPressed]}
                  >
                    <AppCard style={styles.timelineCard}>
                      <View style={styles.mealTopRow}>
                        <View>
                          <Text style={styles.mealTitle}>{meta.label}</Text>
                          <Text style={styles.mealSubtitle}>{hasItems ? `${allItems.length} item${allItems.length > 1 ? "s" : ""}` : "Tap to log"}</Text>
                        </View>

                        {hasItems ? (
                          <View style={styles.mealRight}>
                            <Text style={styles.mealCalories}>{calories}</Text>
                            <Text style={styles.mealUnit}>kcal</Text>
                          </View>
                        ) : (
                          <View style={[styles.addPill, { backgroundColor: mealBgColors[mealType] }]}>
                            <MaterialCommunityIcons name="plus" size={13} color={meta.color} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
                            <Text style={[styles.addPillText, { color: meta.color }]}>Add</Text>
                          </View>
                        )}
                      </View>

                      {hasItems && (
                        <View style={styles.itemChips}>
                          {allItems.slice(0, 3).map((item, i) => (
                            <View key={`${mealType}-${i}`} style={styles.itemChip}>
                              <Text style={styles.itemChipText} numberOfLines={1}>
                                {item.food_name}
                              </Text>
                            </View>
                          ))}
                          {allItems.length > 3 && (
                            <View style={styles.itemChip}>
                              <Text style={styles.itemChipText}>+{allItems.length - 3}</Text>
                            </View>
                          )}
                        </View>
                      )}
                    </AppCard>
                  </Pressable>
                </View>
              );
            })}
          </View>

          <View style={{ height: 100 }} />
        </>
      )}
    </AppScreen>
  );
}

function getTimeGreeting(reference: Date) {
  const h = reference.getHours();
  if (h < 12) return "morning";
  if (h < 17) return "afternoon";
  return "evening";
}

function createMiniRingStyles(colors: AppColors) {
  return StyleSheet.create({
    wrap: {
      alignItems: "center",
      width: 72,
      paddingVertical: 6,
      borderRadius: 14,
      backgroundColor: colors.surfaceMuted,
      borderWidth: 1,
      borderColor: colors.borderSoft
    },
    ringCenter: { flex: 1, alignItems: "center", justifyContent: "center" },
    ringPct: { fontSize: 12, fontWeight: "800" },
    label: { fontSize: 11, fontWeight: "700", color: colors.subtleText, marginTop: 6 },
    values: { fontSize: 10, color: colors.mutedText, fontWeight: "600", marginTop: 1 },
    valuesUnit: { fontSize: 10 }
  });
}

function createDashboardStyles(colors: AppColors) {
  return StyleSheet.create({
    header: {
      marginTop: 8,
      marginBottom: 18,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start"
    },
    headerActions: { flexDirection: "row", alignItems: "center", gap: 8 },
    greeting: { fontSize: 14, color: colors.mutedText, fontWeight: "500" },
    title: { fontSize: 28, fontWeight: "800", color: colors.heading, marginTop: 1, letterSpacing: -0.5 },
    dateChip: {
      backgroundColor: colors.primary,
      borderRadius: 16,
      paddingHorizontal: 14,
      paddingVertical: 8,
      alignItems: "center",
      minWidth: 52
    },
    dateChipDay: { color: colors.inverseText, fontSize: 10, fontWeight: "700", letterSpacing: 0.5, textTransform: "uppercase" },
    dateChipDate: { color: colors.inverseText, fontSize: 20, fontWeight: "800", lineHeight: 24 },
    loadingWrap: { paddingVertical: 60, alignItems: "center", gap: 12 },
    loadingText: { color: colors.subtleText, fontSize: 14 },

    // Hero
    heroCard: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 28,
      padding: 20,
      marginBottom: 14
    },
    heroTopRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    heroRingCenter: { flex: 1, alignItems: "center", justifyContent: "center", gap: 3 },
    heroCalories: { color: colors.heading, fontSize: 26, fontWeight: "900" },
    heroGoal: { color: colors.mutedText, fontSize: 11, fontWeight: "600" },
    heroBadge: { borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4, marginTop: 4 },
    heroBadgeUnder: { backgroundColor: colors.successSoft },
    heroBadgeOver: { backgroundColor: colors.dangerSoft },
    heroBadgeText: { fontSize: 10, fontWeight: "800" },
    heroBadgeTextUnder: { color: colors.success },
    heroBadgeTextOver: { color: colors.danger },
    heroMiniRings: { gap: 14, alignItems: "center" },
    suggestionRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 6,
      marginTop: 16,
      paddingTop: 14,
      borderTopWidth: 1,
      borderTopColor: colors.divider
    },
    suggestionText: { flex: 1, fontSize: 12, color: colors.subtleText, fontWeight: "600", lineHeight: 17 },

    // Stat chip strip
    chipRow: { flexDirection: "row", gap: 8, marginBottom: 14 },
    chip: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: colors.surfaceMuted,
      borderRadius: 18,
      paddingVertical: 10,
      paddingHorizontal: 10,
      borderWidth: 1,
      borderColor: colors.borderSoft
    },
    chipIcon: { width: 30, height: 30, borderRadius: 9, alignItems: "center", justifyContent: "center" },
    chipText: { flex: 1, minWidth: 0 },
    chipValue: { fontSize: 15, fontWeight: "800", color: colors.heading },
    chipLabel: { fontSize: 9, color: colors.subtleText, fontWeight: "600", marginTop: 1 },

    // Reminders
    reminderCard: { marginBottom: 14, backgroundColor: colors.primarySoft, borderRadius: 20 },
    reminderHeader: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 10 },
    reminderTitle: { fontSize: 14, fontWeight: "700", color: colors.primary },
    reminderList: { gap: 6 },
    reminderItem: { flexDirection: "row", alignItems: "center", gap: 8 },
    reminderDot: { width: 6, height: 6, borderRadius: 99, backgroundColor: colors.primary },
    reminderText: { fontSize: 13, color: colors.primary, fontWeight: "500" },
    reminderMealType: { fontWeight: "700" },

    // Section header
    sectionTitle: { fontSize: 19, fontWeight: "800", color: colors.heading, letterSpacing: -0.3 },
    mealsSectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 14 },
    mealsSectionSub: { fontSize: 12, color: colors.subtleText, fontWeight: "600" },

    // Timeline
    timeline: {},
    timelineRow: { flexDirection: "row" },
    timelineRail: { alignItems: "center", width: 40 },
    timelineDot: {
      width: 32,
      height: 32,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center"
    },
    timelineDotEmpty: { backgroundColor: "transparent", borderWidth: 1.5, borderColor: colors.borderSoft },
    timelineLine: { flex: 1, width: 2, backgroundColor: colors.border, marginVertical: 4, borderRadius: 1 },
    timelineCardWrap: { flex: 1, marginLeft: 10, marginBottom: 14 },
    mealCardPressed: { opacity: 0.9 },
    timelineCard: { borderRadius: 18, padding: 14 },
    mealTopRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    mealTitle: { fontSize: 15, fontWeight: "700", color: colors.heading },
    mealSubtitle: { fontSize: 12, color: colors.subtleText, marginTop: 1, fontWeight: "500" },
    mealRight: { alignItems: "flex-end" },
    mealCalories: { fontSize: 18, fontWeight: "800", color: colors.heading },
    mealUnit: { fontSize: 10, color: colors.subtleText, fontWeight: "500" },
    addPill: { flexDirection: "row", alignItems: "center", gap: 3, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 5 },
    addPillText: { fontSize: 12, fontWeight: "700" },
    itemChips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
    itemChip: { backgroundColor: colors.surfaceMuted, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 5, maxWidth: 140 },
    itemChipText: { fontSize: 11, color: colors.mutedText, fontWeight: "600" }
  });
}
