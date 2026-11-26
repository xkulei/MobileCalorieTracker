import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, AppState, Pressable, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  calculateDailyMacroTargets,
  dietaryPreferenceValues,
  targetPaceValues,
  type DietaryPreference,
  type TargetPace
} from "@/lib/calorieTarget";
import { captureClientError } from "@/lib/monitoring";
import { useAuth } from "@/providers/AuthProvider";
import { useProfile, useRecomputeProfileCalorieTarget, useUpdateProfile } from "@/hooks/useProfile";
import { useAdaptiveCalorieRecalculation, useUpsertWeightCheckin } from "@/hooks/useWeights";
import { useReminderPreferences, useUpdateReminderPreferences } from "@/hooks/useReminders";
import { formatDateKey } from "@/lib/date";
import { validateProfileWriteInput } from "@/lib/flowValidation";
import {
  cancelScheduledMealNotifications,
  getMealNotificationPermissionStatus,
  openMealNotificationSettings,
  requestMealNotificationPermissionStatus,
  type MealNotificationPermissionStatus
} from "@/lib/mealNotifications";
import { AppScreen } from "@/components/layout/AppScreen";
import { AppCard } from "@/components/ui/AppCard";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { AdBanner } from "@/components/ads/AdBanner";
import { LoadFailureCard } from "@/components/ui/LoadFailureCard";
import { useAds } from "@/providers/AdsProvider";
import { useThemePreference } from "@/providers/ThemePreferenceProvider";
import type { AppColors } from "@/theme/tokens";
import { useRouter } from "expo-router";

const dietaryIcons: Record<string, keyof typeof MaterialCommunityIcons.glyphMap> = {
  balanced: "scale-balance",
  high_protein: "arm-flex-outline",
  low_carb: "bread-slice-outline",
  vegan: "leaf",
  vegetarian: "sprout-outline"
};

const paceDescriptions: Record<string, string> = {
  slow: "~0.25 kg/week",
  medium: "~0.5 kg/week",
  fast: "~0.75 kg/week"
};

export default function ProfileScreen() {
  const router = useRouter();
  const { colors } = useThemePreference();
  const styles = useMemo(() => createProfileStyles(colors), [colors]);
  const { user, signOut } = useAuth();
  const profileQuery = useProfile();
  const profile = profileQuery.data;
  const isLoading = profileQuery.isLoading;
  const updateProfile = useUpdateProfile();
  const recomputeTarget = useRecomputeProfileCalorieTarget();
  const adaptiveRecalculate = useAdaptiveCalorieRecalculation();
  const upsertWeight = useUpsertWeightCheckin();
  const reminderPrefsQuery = useReminderPreferences();
  const reminderPrefs = reminderPrefsQuery.data;
  const updateReminderPrefs = useUpdateReminderPreferences();
  const { isSupported: adsSupported, isInitializing: adsInitializing, privacyOptionsRequired, showPrivacyOptions } = useAds();

  const [displayName, setDisplayName] = useState("");
  const [calorieGoal, setCalorieGoal] = useState("2000");
  const [targetPace, setTargetPace] = useState<TargetPace>("medium");
  const [dietaryPreference, setDietaryPreference] = useState<DietaryPreference>("balanced");
  const [adaptiveEnabled, setAdaptiveEnabled] = useState(true);
  const [weightCheckin, setWeightCheckin] = useState("");
  const [targetWeight, setTargetWeight] = useState("");
  const [quietStart, setQuietStart] = useState("22:00");
  const [quietEnd, setQuietEnd] = useState("06:00");
  const [remindersEnabled, setRemindersEnabled] = useState(true);
  const [breakfastReminderEnabled, setBreakfastReminderEnabled] = useState(true);
  const [lunchReminderEnabled, setLunchReminderEnabled] = useState(true);
  const [dinnerReminderEnabled, setDinnerReminderEnabled] = useState(true);
  const [snackReminderEnabled, setSnackReminderEnabled] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState<MealNotificationPermissionStatus>("undetermined");
  const [notificationPermissionLoading, setNotificationPermissionLoading] = useState(true);
  const [notificationPermissionUpdating, setNotificationPermissionUpdating] = useState(false);

  const parsedGoal = Number.parseInt(calorieGoal, 10);
  const previewGoal = Number.isFinite(parsedGoal) ? parsedGoal : profile?.daily_calorie_goal ?? 2000;
  const profileWeightKg = Number(profile?.weight_kg ?? NaN);
  const macroTargets = calculateDailyMacroTargets({
    dailyCalories: previewGoal,
    goal: profile?.goal,
    weightKg: Number.isFinite(profileWeightKg) ? profileWeightKg : null,
    dietaryPreference
  });

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.display_name || "");
    setCalorieGoal(String(profile.daily_calorie_goal || 2000));
    if (profile.target_pace && targetPaceValues.includes(profile.target_pace)) setTargetPace(profile.target_pace);
    if (profile.dietary_preference && dietaryPreferenceValues.includes(profile.dietary_preference)) {
      setDietaryPreference(profile.dietary_preference);
    }
    setAdaptiveEnabled(profile.adaptive_calorie_target_enabled ?? true);
    if (profile.weight_kg) setWeightCheckin(String(profile.weight_kg));
    if (profile.target_weight_kg) setTargetWeight(String(profile.target_weight_kg));
  }, [profile]);

  useEffect(() => {
    if (!reminderPrefs) return;
    setQuietStart(reminderPrefs.quiet_hours_start.slice(0, 5));
    setQuietEnd(reminderPrefs.quiet_hours_end.slice(0, 5));
    setRemindersEnabled(reminderPrefs.enabled);
    setBreakfastReminderEnabled(reminderPrefs.breakfast_enabled);
    setLunchReminderEnabled(reminderPrefs.lunch_enabled);
    setDinnerReminderEnabled(reminderPrefs.dinner_enabled);
    setSnackReminderEnabled(reminderPrefs.snack_enabled);
  }, [reminderPrefs]);

  const refreshNotificationPermission = useCallback(async () => {
    try {
      setNotificationPermissionLoading(true);
      const status = await getMealNotificationPermissionStatus();
      setNotificationPermission(status);
    } catch (error) {
      void captureClientError(error, { screen: "profile", action: "read-notification-permission" });
    } finally {
      setNotificationPermissionLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshNotificationPermission();
  }, [refreshNotificationPermission]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") void refreshNotificationPermission();
    });

    return () => {
      subscription.remove();
    };
  }, [refreshNotificationPermission]);

  const isRefreshing = profileQuery.isRefetching || reminderPrefsQuery.isRefetching;
  const handleRefresh = useCallback(() => {
    void Promise.all([profileQuery.refetch(), reminderPrefsQuery.refetch()]);
  }, [profileQuery, reminderPrefsQuery]);

  const onSave = async () => {
    const goalValue = Number.parseInt(calorieGoal, 10);
    const parsedTargetWeight = Number.parseFloat(targetWeight.replace(",", "."));
    const normalizedTargetWeight = Number.isFinite(parsedTargetWeight) ? parsedTargetWeight : null;
    const trimmedWeightCheckin = weightCheckin.trim();
    const parsedWeightCheckin = Number.parseFloat(trimmedWeightCheckin.replace(",", "."));
    const hasWeightCheckinInput = trimmedWeightCheckin.length > 0;
    const isWeightCheckinValid =
      Number.isFinite(parsedWeightCheckin) && parsedWeightCheckin >= 25 && parsedWeightCheckin <= 400;

    const validationError = validateProfileWriteInput({
      calorieGoal: goalValue,
      quietStart,
      quietEnd,
      targetWeightKg: normalizedTargetWeight
    });
    if (validationError) { Alert.alert("Invalid profile values", validationError); return; }
    if (hasWeightCheckinInput && !isWeightCheckinValid) {
      Alert.alert("Invalid weight check-in", "Enter a value between 25 and 400 kg.");
      return;
    }

    try {
      let notificationWarning: string | null = null;
      const effectiveRemindersEnabled = remindersEnabled && notificationPermission === "granted";

      await updateProfile.mutateAsync({
        display_name: displayName.trim(),
        daily_calorie_goal: goalValue,
        target_pace: targetPace,
        dietary_preference: dietaryPreference,
        adaptive_calorie_target_enabled: adaptiveEnabled,
        target_weight_kg: normalizedTargetWeight || profile?.target_weight_kg || undefined,
        weight_kg: isWeightCheckinValid ? Number(parsedWeightCheckin.toFixed(1)) : undefined
      });

      await updateReminderPrefs.mutateAsync({
        enabled: effectiveRemindersEnabled,
        quiet_hours_start: quietStart,
        quiet_hours_end: quietEnd,
        timezone_name: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
        breakfast_enabled: breakfastReminderEnabled,
        lunch_enabled: lunchReminderEnabled,
        dinner_enabled: dinnerReminderEnabled,
        snack_enabled: snackReminderEnabled
      });

      if (!effectiveRemindersEnabled) {
        setRemindersEnabled(false);
        await cancelScheduledMealNotifications();
        if (remindersEnabled && notificationPermission === "blocked") {
          notificationWarning =
            "Profile saved, but notifications are blocked for this app. Enable notifications in system settings to receive meal reminders.";
        }
      }

      if (isWeightCheckinValid) {
        await upsertWeight.mutateAsync({ date: formatDateKey(new Date()), weightKg: parsedWeightCheckin });
      }

      Alert.alert("Saved", notificationWarning ?? "Profile updated successfully.");
    } catch (error) {
      void captureClientError(error, { screen: "profile", action: "update-profile" });
      Alert.alert("Save failed", error instanceof Error ? error.message : "Could not update profile");
    }
  };

  const onRecomputeTarget = async () => {
    try {
      await recomputeTarget.mutateAsync(undefined);
      Alert.alert("Target updated", "Your calorie target was recalculated from your profile settings.");
    } catch (error) {
      void captureClientError(error, { screen: "profile", action: "recompute-target" });
      Alert.alert("Recompute failed", error instanceof Error ? error.message : "Could not recompute target");
    }
  };

  const onRunAdaptiveNow = async () => {
    try {
      const result = await adaptiveRecalculate.mutateAsync(undefined);
      if (!result) { Alert.alert("Adaptive target", "No update was needed this week."); return; }
      if (!result.adjustment) {
        Alert.alert("Adaptive target", `No adjustment this run. Weekly trend ${result.weekly_weight_change.toFixed(2)} kg vs expected ${result.expected_weekly_change.toFixed(2)} kg/week.`);
        return;
      }
      Alert.alert("Adaptive target", `Target ${result.adjustment >= 0 ? "increased" : "decreased"} by ${Math.abs(result.adjustment)} kcal. Trend ${result.weekly_weight_change.toFixed(2)} kg/week.`);
    } catch (error) {
      void captureClientError(error, { screen: "profile", action: "adaptive-recalculate" });
      Alert.alert("Adaptive update failed", error instanceof Error ? error.message : "Please try again.");
    }
  };

  const onSignOut = async () => {
    try { await signOut(); }
    catch (error) {
      void captureClientError(error, { screen: "profile", action: "sign-out" });
      Alert.alert("Sign out failed", "Please try again.");
    }
  };

  const onManageAdPrivacy = async () => {
    try {
      const opened = await showPrivacyOptions();
      if (opened) return;
      Alert.alert("Ad privacy", "No ad privacy options are required for your region right now.");
    } catch (error) {
      void captureClientError(error, { screen: "profile", action: "manage-ad-privacy" });
      Alert.alert("Ad privacy", "Could not open ad privacy options right now.");
    }
  };

  const openNotificationSettingsPrompt = () => {
    Alert.alert(
      "Notifications blocked",
      "Notifications are blocked for this app. Open device settings and allow notifications to receive meal reminders.",
      [
        { text: "Not now", style: "cancel" },
        {
          text: "Open Settings",
          onPress: () => {
            void openMealNotificationSettings().catch((error) => {
              void captureClientError(error, { screen: "profile", action: "open-notification-settings" });
            });
          }
        }
      ]
    );
  };

  const onToggleMealReminders = async () => {
    if (notificationPermissionLoading || notificationPermissionUpdating) return;

    if (remindersEnabled && notificationPermission === "granted") {
      setRemindersEnabled(false);
      return;
    }

    if (notificationPermission === "blocked") {
      openNotificationSettingsPrompt();
      return;
    }

    try {
      setNotificationPermissionUpdating(true);
      const status =
        notificationPermission === "granted"
          ? "granted"
          : await requestMealNotificationPermissionStatus();

      setNotificationPermission(status);
      if (status === "granted") {
        setRemindersEnabled(true);
        return;
      }

      if (status === "blocked") {
        openNotificationSettingsPrompt();
        return;
      }

      Alert.alert("Notifications not enabled", "Meal reminders need notification permission before they can be turned on.");
    } catch (error) {
      void captureClientError(error, { screen: "profile", action: "toggle-meal-reminders" });
      Alert.alert("Notifications unavailable", "Could not update notification permission right now.");
    } finally {
      setNotificationPermissionUpdating(false);
    }
  };

  if (isLoading) {
    return (
      <AppScreen scroll={false}>
        <View style={styles.loadingWrap}>
          <ActivityIndicator color={colors.primary} size="large" />
          <Text style={styles.loadingText}>Loading profile…</Text>
        </View>
      </AppScreen>
    );
  }

  const initials = (displayName || user?.email || "?").slice(0, 2).toUpperCase();
  const notificationToggleDisabled = notificationPermissionLoading || notificationPermissionUpdating;
  const saveDisabled = updateProfile.isPending || updateReminderPrefs.isPending || notificationToggleDisabled;
  const notificationToggleHint = notificationPermissionLoading
    ? "Checking device notification permission"
    : notificationPermission === "granted"
      ? "Get nudged to log your meals on time"
      : notificationPermission === "blocked"
        ? "Device notifications are blocked"
        : "Permission will be requested before reminders turn on";
  const notificationStatusText = notificationPermissionLoading
    ? "Checking device notification permission…"
    : notificationPermission === "granted"
      ? "Device notifications are enabled"
      : notificationPermission === "blocked"
        ? "Device notifications are blocked in system settings"
        : notificationPermission === "denied"
          ? "Device notifications are not enabled"
          : "Device permission has not been requested";
  if (profileQuery.isError && !profile) {
    return (
      <AppScreen>
        <View style={styles.header}>
          <Text style={styles.title}>Profile</Text>
        </View>
        <LoadFailureCard
          title="Profile unavailable"
          message="We couldn't load your profile details. Pull down or tap retry once your connection is back."
          onAction={handleRefresh}
        />
      </AppScreen>
    );
  }

  return (
    <AppScreen onRefresh={handleRefresh} refreshing={isRefreshing}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Profile</Text>
      </View>

      <ThemeToggle variant="row" style={styles.themeToggleRow} />

      {/* Avatar + account banner */}
      <View style={styles.accountBanner}>
        <TouchableOpacity onPress={() => router.push("/onboarding")} style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <View style={styles.accountInfo}>
            <Text style={styles.accountName}>{displayName || "Set your name"}</Text>
            <Text style={styles.accountEmail}>{user?.email || ""}</Text>
          </View>
        </TouchableOpacity>
        {adsSupported && (
          <Pressable
            onPress={() => void onManageAdPrivacy()}
            disabled={adsInitializing}
            style={styles.privacyBtn}
          >
            <MaterialCommunityIcons name="shield-check-outline" size={16} color={colors.mutedText} />
          </Pressable>
        )}
      </View>

      {/* Account details */}
      <AppCard style={styles.card}>
        <SectionHeader icon="account-edit-outline" title="Account" />

        <FieldLabel>Display name</FieldLabel>
        <TextInput
          value={displayName}
          onChangeText={setDisplayName}
          placeholder="Your name"
          placeholderTextColor={colors.subtleText}
          style={styles.input}
        />
      </AppCard>

      {/* Nutrition goal */}
      <AppCard style={styles.card}>
        <SectionHeader icon="bullseye-arrow" title="Nutrition goal" />

        <FieldLabel>Daily calorie target</FieldLabel>
        <View style={styles.calorieInputRow}>
          <TextInput
            value={calorieGoal}
            onChangeText={setCalorieGoal}
            keyboardType="numeric"
            placeholder="2000"
            placeholderTextColor={colors.subtleText}
            style={[styles.input, { flex: 1, marginBottom: 0 }]}
          />
          <View style={styles.kcalBadge}>
            <Text style={styles.kcalBadgeText}>kcal</Text>
          </View>
        </View>

        {/* Macro preview */}
        <View style={styles.macroPillRow}>
          <View style={[styles.macroPill, { backgroundColor: colors.primarySoft }]}>
            <Text style={[styles.macroPillLabel, { color: colors.mutedText }]}>P</Text>
            <Text style={[styles.macroPillValue, { color: colors.heading }]}>{macroTargets.proteinGrams}g</Text>
          </View>
          <View style={[styles.macroPill, { backgroundColor: colors.successSoft }]}>
            <Text style={[styles.macroPillLabel, { color: colors.mutedText }]}>C</Text>
            <Text style={[styles.macroPillValue, { color: colors.heading }]}>{macroTargets.carbsGrams}g</Text>
          </View>
          <View style={[styles.macroPill, { backgroundColor: colors.warningSoft }]}>
            <Text style={[styles.macroPillLabel, { color: colors.mutedText }]}>F</Text>
            <Text style={[styles.macroPillValue, { color: colors.heading }]}>{macroTargets.fatGrams}g</Text>
          </View>
          <Text style={styles.macroPillHint}>Estimated daily macros</Text>
        </View>

        {/* Target pace */}
        <FieldLabel>Target pace</FieldLabel>
        <View style={styles.optionGrid}>
          {targetPaceValues.map((pace) => (
            <Pressable
              key={pace}
              onPress={() => setTargetPace(pace)}
              style={[styles.optionCard, targetPace === pace && styles.optionCardSelected]}
            >
              <Text style={[styles.optionCardTitle, targetPace === pace && styles.optionCardTitleSelected]}>
                {pace.charAt(0).toUpperCase() + pace.slice(1)}
              </Text>
              <Text style={[styles.optionCardSub, targetPace === pace && styles.optionCardSubSelected]}>
                {paceDescriptions[pace]}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Dietary preference */}
        <FieldLabel>Dietary preference</FieldLabel>
        <View style={styles.dietGrid}>
          {dietaryPreferenceValues.map((value) => {
            const isSelected = dietaryPreference === value;
            return (
              <Pressable
                key={value}
                onPress={() => setDietaryPreference(value)}
                style={[styles.dietCard, isSelected && styles.dietCardSelected]}
              >
                <MaterialCommunityIcons
                  name={dietaryIcons[value] || "food-outline"}
                  size={20}
                  color={isSelected ? colors.primary : colors.subtleText}
                />
                <Text style={[styles.dietCardText, isSelected && styles.dietCardTextSelected]}>
                  {value.replace("_", " ")}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Adaptive toggle */}
        <FieldLabel>Adaptive target</FieldLabel>
        <Toggle
          label="Auto-adjust calories weekly"
          hint="Adjusts based on your actual weight trend"
          value={adaptiveEnabled}
          onToggle={() => setAdaptiveEnabled((prev) => !prev)}
        />

        <View style={styles.actionBtnGroup}>
          <ActionButton
            icon="calculator-variant-outline"
            label={recomputeTarget.isPending ? "Recomputing…" : "Recompute from profile"}
            onPress={onRecomputeTarget}
            disabled={recomputeTarget.isPending}
          />
          <ActionButton
            icon="refresh"
            label={adaptiveRecalculate.isPending ? "Updating…" : "Run adaptive adjustment now"}
            onPress={onRunAdaptiveNow}
            disabled={adaptiveRecalculate.isPending}
          />
        </View>
      </AppCard>

      {/* Weight */}
      <AppCard style={styles.card}>
        <SectionHeader icon="scale-bathroom" title="Weight" />

        <View style={styles.weightRow}>
          <View style={{ flex: 1 }}>
            <FieldLabel>Today's weight (kg)</FieldLabel>
            <TextInput
              value={weightCheckin}
              onChangeText={setWeightCheckin}
              keyboardType="decimal-pad"
              placeholder="72.5"
              placeholderTextColor={colors.subtleText}
              style={styles.input}
            />
          </View>
          <View style={styles.weightArrow}>
            <MaterialCommunityIcons name="arrow-right" size={16} color={colors.border} />
          </View>
          <View style={{ flex: 1 }}>
            <FieldLabel>Goal weight (kg)</FieldLabel>
            <TextInput
              value={targetWeight}
              onChangeText={setTargetWeight}
              keyboardType="decimal-pad"
              placeholder="68.0"
              placeholderTextColor={colors.subtleText}
              style={styles.input}
            />
          </View>
        </View>
      </AppCard>

      {/* Reminders */}
      <AppCard style={styles.card}>
        <SectionHeader icon="bell-outline" title="Reminders" />

        <Toggle
          label="Meal reminders"
          hint={notificationToggleHint}
          value={remindersEnabled && notificationPermission === "granted"}
          onToggle={() => void onToggleMealReminders()}
          disabled={notificationToggleDisabled}
        />

        <View style={styles.notificationStatusRow}>
          {notificationPermissionLoading ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <MaterialCommunityIcons
              name={notificationPermission === "granted" ? "bell-check-outline" : "bell-alert-outline"}
              size={16}
              color={notificationPermission === "granted" ? colors.success : colors.danger}
            />
          )}
          <Text style={styles.notificationStatusText}>{notificationStatusText}</Text>
          {notificationPermission === "blocked" && !notificationPermissionLoading && (
            <Pressable onPress={openNotificationSettingsPrompt} style={styles.settingsLink}>
              <Text style={styles.settingsLinkText}>Settings</Text>
            </Pressable>
          )}
        </View>

        <FieldLabel>Meals</FieldLabel>
        <View style={styles.reminderMealGrid}>
          <ReminderMealChip
            icon="coffee-outline"
            label="Breakfast"
            selected={breakfastReminderEnabled}
            onPress={() => setBreakfastReminderEnabled((prev) => !prev)}
            disabled={!remindersEnabled || notificationPermission !== "granted"}
          />
          <ReminderMealChip
            icon="white-balance-sunny"
            label="Lunch"
            selected={lunchReminderEnabled}
            onPress={() => setLunchReminderEnabled((prev) => !prev)}
            disabled={!remindersEnabled || notificationPermission !== "granted"}
          />
          <ReminderMealChip
            icon="moon-waning-crescent"
            label="Dinner"
            selected={dinnerReminderEnabled}
            onPress={() => setDinnerReminderEnabled((prev) => !prev)}
            disabled={!remindersEnabled || notificationPermission !== "granted"}
          />
          <ReminderMealChip
            icon="cookie-outline"
            label="Snack"
            selected={snackReminderEnabled}
            onPress={() => setSnackReminderEnabled((prev) => !prev)}
            disabled={!remindersEnabled || notificationPermission !== "granted"}
          />
        </View>

        <FieldLabel>Quiet hours</FieldLabel>
        <View style={styles.quietRow}>
          <View style={styles.quietField}>
            <Text style={styles.quietFieldLabel}>From</Text>
            <TextInput
              value={quietStart}
              onChangeText={setQuietStart}
              placeholder="22:00"
              placeholderTextColor={colors.subtleText}
              style={styles.quietInput}
            />
          </View>
          <MaterialCommunityIcons name="minus" size={16} color={colors.border} style={{ marginTop: 22 }} />
          <View style={styles.quietField}>
            <Text style={styles.quietFieldLabel}>Until</Text>
            <TextInput
              value={quietEnd}
              onChangeText={setQuietEnd}
              placeholder="06:00"
              placeholderTextColor={colors.subtleText}
              style={styles.quietInput}
            />
          </View>
        </View>
      </AppCard>

      <AppCard style={styles.card}>
        <SectionHeader icon="shield-check-outline" title="Communication permissions" />
        <Text style={{ color: colors.mutedText, marginBottom: 12 }}>
          Check whether this Android installation can request SMS and call history access. No messages or calls are read by the probe.
        </Text>
        <Pressable onPress={() => router.push("/communication-permissions")} style={styles.settingsLink}>
          <Text style={styles.settingsLinkText}>Open permission probe</Text>
        </Pressable>
      </AppCard>

      <AdBanner />

      {/* Save button */}
      <Pressable
        onPress={() => void onSave()}
        disabled={saveDisabled}
        style={[styles.saveCta, saveDisabled && styles.saveCtaDisabled]}
      >
        {updateProfile.isPending || updateReminderPrefs.isPending ? (
          <ActivityIndicator color="white" />
        ) : (
          <>
            <MaterialCommunityIcons name="content-save-outline" size={20} color="white" />
            <Text style={styles.saveCtaText}>Save changes</Text>
          </>
        )}
      </Pressable>

      {/* Sign out */}
      <Pressable onPress={() => void onSignOut()} style={styles.signOutBtn}>
        <MaterialCommunityIcons name="logout" size={16} color={colors.dangerText} />
        <Text style={styles.signOutText}>Sign out</Text>
      </Pressable>

      <View style={{ height: 100 }} />
    </AppScreen>
  );
}

function SectionHeader({ icon, title }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; title: string }) {
  const { colors } = useThemePreference();
  const sectionStyles = useMemo(() => createSectionStyles(colors), [colors]);

  return (
    <View style={sectionStyles.wrap}>
      <View style={sectionStyles.iconWrap}>
        <MaterialCommunityIcons name={icon} size={16} color={colors.primary} />
      </View>
      <Text style={sectionStyles.title}>{title}</Text>
    </View>
  );
}

function createSectionStyles(colors: AppColors) {
  return StyleSheet.create({
  wrap: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 },
  iconWrap: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: `${colors.primary}15`,
    alignItems: "center",
    justifyContent: "center"
  },
  title: { fontSize: 16, fontWeight: "800", color: colors.heading }
  });
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  const { colors } = useThemePreference();
  const styles = useMemo(() => createProfileStyles(colors), [colors]);

  return <Text style={styles.fieldLabel}>{children}</Text>;
}

function Toggle({
  label,
  hint,
  value,
  disabled,
  onToggle
}: {
  label: string;
  hint?: string;
  value: boolean;
  disabled?: boolean;
  onToggle: () => void;
}) {
  const { colors } = useThemePreference();
  const styles = useMemo(() => createProfileStyles(colors), [colors]);

  return (
    <Pressable onPress={onToggle} disabled={disabled} style={[styles.toggleRow, disabled && styles.toggleRowDisabled]}>
      <View style={styles.toggleLeft}>
        <Text style={styles.toggleLabel}>{label}</Text>
        {hint && <Text style={styles.toggleHint}>{hint}</Text>}
      </View>
      <View style={[styles.toggleTrack, value && styles.toggleTrackOn]}>
        <View style={[styles.toggleThumb, value && styles.toggleThumbOn]} />
      </View>
    </Pressable>
  );
}

function ReminderMealChip({
  icon,
  label,
  selected,
  disabled,
  onPress
}: {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  label: string;
  selected: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const { colors } = useThemePreference();
  const styles = useMemo(() => createProfileStyles(colors), [colors]);

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[styles.reminderMealChip, selected && styles.reminderMealChipSelected, disabled && styles.reminderMealChipDisabled]}
    >
      <MaterialCommunityIcons name={icon} size={16} color={selected ? colors.primary : colors.mutedText} />
      <Text style={[styles.reminderMealChipText, selected && styles.reminderMealChipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

function ActionButton({ icon, label, onPress, disabled }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; label: string; onPress: () => void; disabled?: boolean }) {
  const { colors } = useThemePreference();
  const styles = useMemo(() => createProfileStyles(colors), [colors]);

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[styles.actionBtn, disabled && { opacity: 0.5 }]}
    >
      <MaterialCommunityIcons name={icon} size={16} color={colors.mutedText} />
      <Text style={styles.actionBtnText}>{label}</Text>
    </Pressable>
  );
}

function createProfileStyles(colors: AppColors) {
  return StyleSheet.create({
  loadingWrap: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  loadingText: { color: colors.subtleText, fontSize: 14 },

  header: { marginTop: 8, marginBottom: 14 },
  title: { fontSize: 28, fontWeight: "800", color: colors.heading },
  themeToggleRow: { marginBottom: 12 },

  // Account banner
  accountBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center"
  },
  avatarText: { color: "white", fontSize: 18, fontWeight: "800" },
  accountInfo: { flex: 1 },
  accountName: { fontSize: 16, fontWeight: "700", color: colors.heading },
  accountEmail: { fontSize: 12, color: colors.mutedText, marginTop: 2 },
  privacyBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.divider,
    alignItems: "center",
    justifyContent: "center"
  },

  card: { marginBottom: 12 },
  fieldLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.mutedText,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 6,
    marginTop: 12
  },
  input: {
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: colors.heading,
    backgroundColor: colors.surfaceMuted,
    marginBottom: 4
  },

  // Calorie input
  calorieInputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4
  },
  kcalBadge: {
    backgroundColor: colors.divider,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: colors.borderSoft
  },
  kcalBadgeText: { color: colors.mutedText, fontWeight: "700", fontSize: 13 },

  // Macro pills
  macroPillRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 4,
    marginTop: 8
  },
  macroPill: { borderRadius: 99, paddingHorizontal: 8, paddingVertical: 4, flexDirection: "row", alignItems: "center", gap: 3 },
  macroPillLabel: { fontSize: 10, fontWeight: "800" },
  macroPillValue: { fontSize: 12, fontWeight: "700" },
  macroPillHint: { flex: 1, fontSize: 10, color: colors.subtleText, fontWeight: "500", textAlign: "right" },

  // Option grid (pace)
  optionGrid: { flexDirection: "row", gap: 8, marginBottom: 4 },
  optionCard: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: colors.borderSoft,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: "center",
    backgroundColor: colors.surfaceMuted
  },
  optionCardSelected: { borderColor: colors.primary, backgroundColor: `${colors.primary}10` },
  optionCardTitle: { fontSize: 13, fontWeight: "700", color: colors.mutedText },
  optionCardTitleSelected: { color: colors.primary },
  optionCardSub: { fontSize: 10, color: colors.subtleText, marginTop: 2, fontWeight: "500" },
  optionCardSubSelected: { color: `${colors.primary}99` },

  // Diet grid
  dietGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 4 },
  dietCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1.5,
    borderColor: colors.borderSoft,
    borderRadius: 99,
    paddingVertical: 7,
    paddingHorizontal: 12,
    backgroundColor: colors.surfaceMuted
  },
  dietCardSelected: { borderColor: colors.primary, backgroundColor: `${colors.primary}10` },
  dietCardText: { fontSize: 12, fontWeight: "600", color: colors.mutedText, textTransform: "capitalize" },
  dietCardTextSelected: { color: colors.primary },

  // Toggle
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    paddingHorizontal: 14,
    backgroundColor: colors.surfaceMuted,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    marginBottom: 4
  },
  toggleRowDisabled: {
    opacity: 0.65
  },
  toggleLeft: { flex: 1, marginRight: 12 },
  toggleLabel: { fontSize: 14, fontWeight: "600", color: colors.heading },
  toggleHint: { fontSize: 11, color: colors.subtleText, marginTop: 2 },
  toggleTrack: {
    width: 44,
    height: 26,
    borderRadius: 99,
    backgroundColor: colors.borderSoft,
    padding: 3
  },
  toggleTrackOn: { backgroundColor: colors.primary },
  toggleThumb: {
    width: 20,
    height: 20,
    borderRadius: 99,
    backgroundColor: "white"
  },
  toggleThumbOn: { transform: [{ translateX: 18 }] },

  notificationStatusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.surfaceMuted,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 8,
    borderWidth: 1,
    borderColor: colors.borderSoft
  },
  notificationStatusText: {
    flex: 1,
    color: colors.mutedText,
    fontSize: 12,
    fontWeight: "600"
  },
  settingsLink: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: colors.divider
  },
  settingsLinkText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: "800"
  },
  reminderMealGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 4
  },
  reminderMealChip: {
    minWidth: "47%",
    flexGrow: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    borderWidth: 1.5,
    borderColor: colors.borderSoft,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: colors.surfaceMuted
  },
  reminderMealChipSelected: {
    borderColor: colors.primary,
    backgroundColor: `${colors.primary}10`
  },
  reminderMealChipDisabled: {
    opacity: 0.5
  },
  reminderMealChipText: {
    color: colors.mutedText,
    fontSize: 13,
    fontWeight: "700"
  },
  reminderMealChipTextSelected: {
    color: colors.primary
  },

  // Action buttons
  actionBtnGroup: { gap: 8, marginTop: 10 },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    backgroundColor: colors.surfaceMuted
  },
  actionBtnText: { fontSize: 13, fontWeight: "600", color: colors.mutedText },

  // Weight row
  weightRow: { flexDirection: "row", alignItems: "flex-end", gap: 0 },
  weightArrow: { paddingBottom: 14, paddingHorizontal: 10 },

  // Quiet hours
  quietRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  quietField: { flex: 1 },
  quietFieldLabel: { fontSize: 11, color: colors.subtleText, fontWeight: "600", marginBottom: 5 },
  quietInput: {
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    color: colors.heading,
    backgroundColor: colors.surfaceMuted,
    textAlign: "center",
    fontWeight: "700"
  },

  // Save CTA
  saveCta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 16,
    borderRadius: 16,
    backgroundColor: colors.primary,
    marginBottom: 10
  },
  saveCtaDisabled: { opacity: 0.5 },
  saveCtaText: { color: "white", fontSize: 16, fontWeight: "800" },

  // Sign out
  signOutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: colors.danger
  },
  signOutText: { color: colors.dangerText, fontSize: 14, fontWeight: "700" }
  });
}
