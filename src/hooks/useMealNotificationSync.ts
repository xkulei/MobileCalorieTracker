import { useEffect, useMemo } from "react";
import {
  areMealNotificationsSupported,
  cancelScheduledMealNotifications,
  configureMealNotificationHandler,
  openMealReminderNotification,
  scheduleMealReminderNotifications
} from "@/lib/mealNotifications";
import { captureClientError } from "@/lib/monitoring";
import { useSmartMealReminders } from "@/hooks/useReminders";

export function useMealNotificationSync() {
  const { reminders, isLoading, preferences } = useSmartMealReminders();

  const reminderSignature = useMemo(
    () => reminders.map((reminder) => `${reminder.mealType}:${reminder.time}`).join("|"),
    [reminders]
  );

  useEffect(() => {
    if (!areMealNotificationsSupported()) return;

    configureMealNotificationHandler();

    let isMounted = true;
    let subscription: { remove: () => void } | null = null;

    void import("expo-notifications")
      .then((Notifications) => {
        if (!isMounted) return;

        const lastResponse = Notifications.getLastNotificationResponse();
        if (lastResponse?.notification) {
          openMealReminderNotification(lastResponse.notification);
        }

        subscription = Notifications.addNotificationResponseReceivedListener((response) => {
          openMealReminderNotification(response.notification);
        });
      })
      .catch((error) => {
        void captureClientError(error, { scope: "meal-notifications", action: "register-response-listener" });
      });

    return () => {
      isMounted = false;
      subscription?.remove();
    };
  }, []);

  useEffect(() => {
    if (isLoading) return;

    const sync = async () => {
      if (!preferences?.enabled) {
        await cancelScheduledMealNotifications();
        return;
      }

      await scheduleMealReminderNotifications(reminders);
    };

    void sync().catch((error) => {
      void captureClientError(error, { scope: "meal-notifications", action: "sync-scheduled-reminders" });
    });
  }, [isLoading, preferences?.enabled, reminderSignature, reminders]);
}
