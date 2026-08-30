import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import type { MealType } from "@/shared/schemas";

export type MealNotificationReminder = {
  mealType: MealType;
  time: string;
};

export type MealNotificationPermissionStatus = "granted" | "denied" | "undetermined";

const MEAL_REMINDER_CHANNEL_ID = "meal-reminders";
const MEAL_REMINDER_KIND = "meal-reminder";

const mealLabels: Record<MealType, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snack"
};

let handlerConfigured = false;

export function configureMealNotificationHandler() {
  if (handlerConfigured) return;

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true
    })
  });

  handlerConfigured = true;
}

export async function configureMealNotificationChannel() {
  if (Platform.OS !== "android") return;

  await Notifications.setNotificationChannelAsync(MEAL_REMINDER_CHANNEL_ID, {
    name: "Meal reminders",
    description: "Reminders to log breakfast, lunch, dinner, and snacks.",
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: "#0f4c81"
  });
}

function normalizePermissionStatus(status: Notifications.PermissionStatus): MealNotificationPermissionStatus {
  if (status === Notifications.PermissionStatus.GRANTED) return "granted";
  if (status === Notifications.PermissionStatus.DENIED) return "denied";
  return "undetermined";
}

export async function getMealNotificationPermissionStatus() {
  configureMealNotificationHandler();
  await configureMealNotificationChannel();

  const permissions = await Notifications.getPermissionsAsync();
  return normalizePermissionStatus(permissions.status);
}

export async function ensureMealNotificationPermission(options: { request: boolean }) {
  configureMealNotificationHandler();
  await configureMealNotificationChannel();

  const existing = await Notifications.getPermissionsAsync();
  if (existing.status === Notifications.PermissionStatus.GRANTED) return true;
  if (!options.request) return false;

  const requested = await Notifications.requestPermissionsAsync();
  return requested.status === Notifications.PermissionStatus.GRANTED;
}

function isMealReminderRequest(request: Notifications.NotificationRequest) {
  return request.content.data?.kind === MEAL_REMINDER_KIND;
}

export async function cancelScheduledMealNotifications() {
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

export function openMealReminderNotification(notification: Notifications.Notification) {
  const mealType = notification.request.content.data?.mealType;
  if (typeof mealType !== "string") return;

  router.push({
    pathname: "/(tabs)/add-meal",
    params: { type: mealType }
  });
}

