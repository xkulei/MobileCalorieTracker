import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, AppState, Linking, Platform, Pressable, StyleSheet, Text } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { getPermissionProbeSnapshot, openNotificationListenerSettings, requestProbePermission, type PermissionKind, type PermissionProbeSnapshot } from "../modules/communication-permission-probe/src/CommunicationPermissionProbeModule";
import { canRequestRuntimePermission, getListenerAccessStatus, getRuntimePermissionStatus, type ProbeStatus } from "@/lib/communicationPermissionProbe";
import { AppScreen } from "@/components/layout/AppScreen";
import { AppCard } from "@/components/ui/AppCard";
import { AppButton } from "@/components/ui/AppButton";
import { useThemePreference } from "@/providers/ThemePreferenceProvider";
import type { AppColors } from "@/theme/tokens";

const permissionDetails: Array<{
  kind: PermissionKind;
  title: string;
  purpose: string;
}> = [
  {
    kind: "receiveSms",
    title: "Incoming SMS",
    purpose: "Test the RECEIVE_SMS grant. This probe does not receive or save messages."
  },
  {
    kind: "readSms",
    title: "SMS reading",
    purpose: "Test the READ_SMS grant. This probe does not query message content."
  },
  {
    kind: "readCallLog",
    title: "Call history",
    purpose: "Test the READ_CALL_LOG grant. This probe does not query call history."
  },
  {
    kind: "readPhoneState",
    title: "Phone state",
    purpose: "Test the READ_PHONE_STATE grant. This probe does not read phone state."
  },
  {
    kind: "postNotifications",
    title: "Post notifications",
    purpose: "Test POST_NOTIFICATIONS on Android 13 and later. This does not grant Notification Listener access."
  }
];

function statusLabel(status: ProbeStatus): string {
  switch (status) {
    case "granted": return "Granted";
    case "denied": return "Denied / not granted";
    case "unavailable": return "Unavailable";
    case "not-applicable": return "Not applicable";
  }
}

export default function CommunicationPermissionsScreen() {
  const { colors } = useThemePreference();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [snapshot, setSnapshot] = useState<PermissionProbeSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [requesting, setRequesting] = useState<PermissionKind | null>(null);
  const [openingListener, setOpeningListener] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (Platform.OS !== "android") {
      setError("This permission probe is available only in the Android APK.");
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError(null);
      setSnapshot(await getPermissionProbeSnapshot());
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not read Android permission status.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void refresh();
    });
    return () => subscription.remove();
  }, [refresh]);

  const request = async (kind: PermissionKind) => {
    try {
      setRequesting(kind);
      setError(null);
      setSnapshot(await requestProbePermission(kind));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The permission request failed.");
      await refresh();
    } finally {
      setRequesting(null);
    }
  };

  const openListener = async () => {
    try {
      setOpeningListener(true);
      setError(null);
      await openNotificationListenerSettings();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Notification Listener settings are unavailable.");
    } finally {
      setOpeningListener(false);
    }
  };

  return (
    <AppScreen>
      <Pressable onPress={() => router.back()} style={styles.back} accessibilityRole="button">
        <MaterialCommunityIcons name="arrow-left" size={21} color={colors.primary} />
        <Text style={styles.backText}>Profile</Text>
      </Pressable>
      <Text style={styles.title}>Communication permissions</Text>
      <Text style={styles.intro}>
        Inspect this APK and request permissions one at a time. This screen does not read SMS, call history, or notification content.
        A manifest declaration does not guarantee Android will grant access.
      </Text>

      {loading && <ActivityIndicator color={colors.primary} style={styles.loader} />}
      {error && <Text style={styles.error}>{error}</Text>}

      {snapshot && (
        <AppCard style={styles.card}>
          <Text style={styles.cardTitle}>Installed build</Text>
          <Text style={styles.body}>Device: {snapshot.deviceModel}</Text>
          <Text style={styles.body}>Android: {snapshot.androidVersion} (API {snapshot.apiLevel})</Text>
          <Text style={styles.body}>Installer: {snapshot.installerPackage ?? "Not reported (possible manual or ADB install)"}</Text>
          <Text style={styles.note}>Installer identity does not prove restricted-permission allowlisting.</Text>
        </AppCard>
      )}

      {permissionDetails.map(({ kind, title, purpose }) => {
        const state = snapshot?.[kind];
        const status = state && snapshot ? getRuntimePermissionStatus(kind, state, snapshot.apiLevel) : null;
        return (
          <AppCard key={kind} style={styles.card}>
            <Text style={styles.cardTitle}>{title}</Text>
            <Text style={styles.body}>{purpose}</Text>
            <Text style={styles.body}>Manifest declaration: {state ? (state.declared ? "Declared" : "Missing") : "Unavailable"}</Text>
            <Text style={styles.status}>Runtime grant: {status ? statusLabel(status) : "Unavailable"}</Text>
            <Text style={styles.body}>Special access: Not applicable</Text>
            <AppButton
              label={requesting === kind ? "Requesting…" : "Request access"}
              onPress={() => void request(kind)}
              disabled={!state || !snapshot || !canRequestRuntimePermission(kind, state, snapshot.apiLevel) || requesting !== null || loading}
              style={styles.action}
            />
          </AppCard>
        );
      })}

      <AppCard style={styles.card}>
        <Text style={styles.cardTitle}>Notification Listener</Text>
        <Text style={styles.body}>This is a separate Android settings switch. The probe service has no notification processing callbacks.</Text>
        <Text style={styles.body}>Manifest service: {snapshot ? (snapshot.notificationListener.serviceDeclared ? "Registered" : "Missing") : "Unavailable"}</Text>
        <Text style={styles.body}>Runtime grant: Not applicable</Text>
        <Text style={styles.status}>Special access: {snapshot ? statusLabel(getListenerAccessStatus(snapshot.notificationListener, snapshot.apiLevel)) : "Unavailable"}</Text>
        <AppButton
          label={openingListener ? "Opening settings…" : "Open Notification Listener settings"}
          onPress={() => void openListener()}
          disabled={!snapshot || getListenerAccessStatus(snapshot.notificationListener, snapshot.apiLevel) === "unavailable" || getListenerAccessStatus(snapshot.notificationListener, snapshot.apiLevel) === "not-applicable" || openingListener || loading}
          style={styles.action}
        />
      </AppCard>

      <Text style={styles.note}>
        “Denied / not granted” does not identify the cause. The user, installer allowlisting, or device policy may prevent a grant.
        Check installer flags with ADB. You can revoke grants in Android app settings.
      </Text>
      <AppButton label="Open app settings" variant="outline" onPress={() => void Linking.openSettings()} style={styles.action} />
      <AppButton label="Refresh status" variant="outline" onPress={() => void refresh()} disabled={loading || requesting !== null} style={styles.action} />
    </AppScreen>
  );
}

function createStyles(colors: AppColors) {
  return StyleSheet.create({
    back: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 16 },
    backText: { color: colors.primary, fontWeight: "700" },
    title: { color: colors.heading, fontSize: 25, fontWeight: "800", marginBottom: 8 },
    intro: { color: colors.mutedText, fontSize: 14, lineHeight: 21, marginBottom: 14 },
    loader: { marginVertical: 18 },
    error: { color: colors.danger, marginBottom: 14 },
    card: { marginBottom: 12, gap: 8 },
    cardTitle: { color: colors.heading, fontSize: 18, fontWeight: "700" },
    body: { color: colors.text, fontSize: 14, lineHeight: 20 },
    status: { color: colors.primary, fontWeight: "700", marginTop: 4 },
    note: { color: colors.mutedText, fontSize: 12, lineHeight: 18, marginBottom: 8 },
    action: { marginTop: 8 }
  });
}
