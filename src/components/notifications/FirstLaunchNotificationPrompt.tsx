import AsyncStorage from "@react-native-async-storage/async-storage";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useEffect, useMemo, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { captureClientError } from "@/lib/monitoring";
import {
  getMealNotificationPermissionStatus,
  requestMealNotificationPermissionStatus
} from "@/lib/mealNotifications";
import { AppButton } from "@/components/ui/AppButton";
import { useThemePreference } from "@/providers/ThemePreferenceProvider";
import { radius, shadow, type AppColors } from "@/theme/tokens";

const NOTIFICATION_PROMPT_DECISION_KEY = "notification-permission-prompt-decision-v1";

export function FirstLaunchNotificationPrompt() {
  const { colors } = useThemePreference();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [isVisible, setIsVisible] = useState(false);
  const [isRequesting, setIsRequesting] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const preparePrompt = async () => {
      const existingDecision = await AsyncStorage.getItem(NOTIFICATION_PROMPT_DECISION_KEY);
      if (existingDecision) return;

      const permissionStatus = await getMealNotificationPermissionStatus();
      if (permissionStatus !== "undetermined") {
        await AsyncStorage.setItem(NOTIFICATION_PROMPT_DECISION_KEY, "permission-already-decided");
        return;
      }

      if (isMounted) setIsVisible(true);
    };

    void preparePrompt().catch((error) => {
      void captureClientError(error, { scope: "notifications", action: "prepare-first-launch-prompt" });
    });

    return () => {
      isMounted = false;
    };
  }, []);

  const dismissPrompt = async (decision: "allow" | "not-now") => {
    await AsyncStorage.setItem(NOTIFICATION_PROMPT_DECISION_KEY, decision);
    setIsVisible(false);
  };

  const onAllow = async () => {
    try {
      setIsRequesting(true);
      await dismissPrompt("allow");
      await requestMealNotificationPermissionStatus();
    } catch (error) {
      void captureClientError(error, { scope: "notifications", action: "request-first-launch-permission" });
    } finally {
      setIsRequesting(false);
    }
  };

  const onNotNow = async () => {
    try {
      await dismissPrompt("not-now");
    } catch (error) {
      void captureClientError(error, { scope: "notifications", action: "dismiss-first-launch-prompt" });
      setIsVisible(false);
    }
  };

  return (
    <Modal transparent visible={isVisible} animationType="fade" onRequestClose={() => void onNotNow()}>
      <View style={styles.backdrop}>
        <View style={styles.promptCard}>
          <Pressable onPress={() => void onNotNow()} style={styles.closeButton} disabled={isRequesting}>
            <MaterialCommunityIcons name="close" size={18} color={colors.mutedText} />
          </Pressable>

          <View style={styles.iconWrap}>
            <MaterialCommunityIcons name="bell-ring-outline" size={22} color={colors.primary} />
          </View>
          <Text style={styles.title}>Stay on track</Text>
          <Text style={styles.body}>Stay on track with helpful meal and progress reminders.</Text>

          <View style={styles.actions}>
            <AppButton label="Allow Notifications" onPress={() => void onAllow()} disabled={isRequesting} />
            <AppButton label="Not Now" variant="outline" onPress={() => void onNotNow()} disabled={isRequesting} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

function createStyles(colors: AppColors) {
  return StyleSheet.create({
    backdrop: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: 22,
      backgroundColor: "rgba(15, 23, 42, 0.38)"
    },
    promptCard: {
      width: "100%",
      maxWidth: 380,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      padding: 18,
      ...shadow
    },
    closeButton: {
      position: "absolute",
      top: 10,
      right: 10,
      width: 34,
      height: 34,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 10,
      backgroundColor: colors.surfaceMuted
    },
    iconWrap: {
      width: 44,
      height: 44,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 14,
      backgroundColor: colors.primarySoft,
      marginBottom: 12
    },
    title: {
      color: colors.heading,
      fontSize: 20,
      fontWeight: "800"
    },
    body: {
      color: colors.mutedText,
      fontSize: 14,
      lineHeight: 20,
      marginTop: 6
    },
    actions: {
      gap: 10,
      marginTop: 18
    }
  });
}
