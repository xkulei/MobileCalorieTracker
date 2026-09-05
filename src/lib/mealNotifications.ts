import { Linking, Platform } from "react-native";
import Constants from "expo-constants";
import { router } from "expo-router";
import type { MealType } from "@/shared/schemas";
import type * as ExpoNotifications from "expo-notifications";

export type MealNotificationReminder = {
  mealType: MealType;
  time: string;
};

export type MealNotificationPermissionStatus = "granted" | "denied" | "blocked" | "undetermined";

const MEAL_REMINDER_CHANNEL_ID = "meal-reminders";
const MEAL_REMINDER_KIND = "meal-reminder";

const mealLabels: Record<MealType, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snack"
};

let handlerConfigured = false;
let notificationModulePromise: Promise<typeof ExpoNotifications> | null = null;

export function areMealNotificationsSupported() {
  return Constants.appOwnership !== "expo";
}

async function getNotifications() {
  if (!areMealNotificationsSupported()) return null;
  notificationModulePromise ??= import("expo-notifications");
  return notificationModulePromise;
}

export function configureMealNotificationHandler() {
  if (handlerConfigured) return;

  void getNotifications().then((Notifications) => {
    if (!Notifications || handlerConfigured) return;

    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true
      })
    });

    handlerConfigured = true;
  });
}

export async function configureMealNotificationChannel() {
  if (Platform.OS !== "android") return;
  const Notifications = await getNotifications();
  if (!Notifications) return;

  await Notifications.setNotificationChannelAsync(MEAL_REMINDER_CHANNEL_ID, {
    name: "Meal reminders",
    description: "Reminders to log breakfast, lunch, dinner, and snacks.",
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: "#0f4c81"
  });
}

function normalizePermissionStatus(
  permissions: ExpoNotifications.NotificationPermissionsStatus,
  Notifications: typeof ExpoNotifications
): MealNotificationPermissionStatus {
  const { status } = permissions;
  if (status === Notifications.PermissionStatus.GRANTED) return "granted";
  if (status === Notifications.PermissionStatus.DENIED) return permissions.canAskAgain ? "denied" : "blocked";
  return "undetermined";
}

export async function getMealNotificationPermissionStatus() {
  configureMealNotificationHandler();
  await configureMealNotificationChannel();
  const Notifications = await getNotifications();
  if (!Notifications) return "denied";

  const permissions = await Notifications.getPermissionsAsync();
  return normalizePermissionStatus(permissions, Notifications);
}

export async function requestMealNotificationPermissionStatus() {
  configureMealNotificationHandler();
  await configureMealNotificationChannel();
  const Notifications = await getNotifications();
  if (!Notifications) return "denied";

  const existing = await Notifications.getPermissionsAsync();
  if (existing.status === Notifications.PermissionStatus.GRANTED) return "granted";

  const requested = await Notifications.requestPermissionsAsync();
  return normalizePermissionStatus(requested, Notifications);
}

export async function ensureMealNotificationPermission(options: { request: boolean }) {
  configureMealNotificationHandler();
  await configureMealNotificationChannel();
  const Notifications = await getNotifications();
  if (!Notifications) return false;

  const existing = await Notifications.getPermissionsAsync();
  if (existing.status === Notifications.PermissionStatus.GRANTED) return true;
  if (!options.request) return false;

  const requested = await requestMealNotificationPermissionStatus();
  return requested === "granted";
}

export async function openMealNotificationSettings() {
  await Linking.openSettings();
}

function isMealReminderRequest(request: ExpoNotifications.NotificationRequest) {
  return request.content.data?.kind === MEAL_REMINDER_KIND;
}

export async function cancelScheduledMealNotifications() {
  const Notifications = await getNotifications();
  if (!Notifications) return;

  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter(isMealReminderRequest)
      .map((request) => Notifications.cancelScheduledNotificationAsync(request.identifier))
  );
}

function parseTime(time: string) {
  const [hourInput, minuteInput] = time.split(":");
  const hour = Number.parseInt(hourInput ?? "", 10);
  const minute = Number.parseInt(minuteInput ?? "", 10);

  if (!Number.isInteger(hour) || !Number.isInteger(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    return null;
  }

  return { hour, minute };
}

export async function scheduleMealReminderNotifications(reminders: MealNotificationReminder[]) {
  configureMealNotificationHandler();
  await configureMealNotificationChannel();
  await cancelScheduledMealNotifications();
  const Notifications = await getNotifications();
  if (!Notifications) return 0;

  const hasPermission = await ensureMealNotificationPermission({ request: false });
  if (!hasPermission || reminders.length === 0) return 0;

  let scheduledCount = 0;
  for (const reminder of reminders) {
    const parsedTime = parseTime(reminder.time);
    if (!parsedTime) continue;

    const label = mealLabels[reminder.mealType];
    await Notifications.scheduleNotificationAsync({
      identifier: `${MEAL_REMINDER_KIND}-${reminder.mealType}`,
      content: {
        title: `Time to log ${label.toLowerCase()}`,
        body: "Track it now while the details are fresh.",
        sound: true,
        data: {
          kind: MEAL_REMINDER_KIND,
          mealType: reminder.mealType
        }
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: parsedTime.hour,
        minute: parsedTime.minute,
        channelId: MEAL_REMINDER_CHANNEL_ID
      }
    });
    scheduledCount += 1;
  }

  return scheduledCount;
}

export function openMealReminderNotification(notification: ExpoNotifications.Notification) {
  const mealType = notification.request.content.data?.mealType;
  if (typeof mealType !== "string") return;

  router.push({
    pathname: "/(tabs)/add-meal",
    params: { type: mealType }
  });
}
