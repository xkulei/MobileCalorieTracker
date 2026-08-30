import { Pressable, StyleSheet, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { AppCard } from "@/components/ui/AppCard";
import { useThemePreference } from "@/providers/ThemePreferenceProvider";
import { radius } from "@/theme/tokens";

type LoadFailureCardProps = {
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: (() => void) | null;
};

export function LoadFailureCard({ title, message, actionLabel = "Retry", onAction = null }: LoadFailureCardProps) {
  const { colors } = useThemePreference();

  return (
    <AppCard style={styles.card}>
      <View style={[styles.iconWrap, { backgroundColor: colors.warningSoft }]}>
        <MaterialCommunityIcons name="cloud-alert-outline" size={20} color={colors.warning} />
      </View>
      <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
      <Text style={[styles.message, { color: colors.mutedText }]}>{message}</Text>
      {onAction ? (
        <Pressable onPress={onAction} style={[styles.actionBtn, { backgroundColor: colors.primary }]}>
          <MaterialCommunityIcons name="refresh" size={15} color={colors.inverseText} />
          <Text style={[styles.actionText, { color: colors.inverseText }]}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </AppCard>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: "center",
    paddingVertical: 20
  },
  iconWrap: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10
  },
  title: {
    fontSize: 16,
    fontWeight: "800",
    textAlign: "center"
  },
  message: {
    marginTop: 6,
    textAlign: "center",
    lineHeight: 20,
    maxWidth: 320
  },
  actionBtn: {
    marginTop: 14,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 6
  },
  actionText: {
    fontWeight: "700"
  }
});
