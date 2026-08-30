import { ActivityIndicator, Pressable, StyleSheet, Text, ViewStyle, type StyleProp } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useThemePreference } from "@/providers/ThemePreferenceProvider";
import { radius } from "@/theme/tokens";

type ThemeToggleProps = {
  variant?: "icon" | "row";
  style?: StyleProp<ViewStyle>;
};

export function ThemeToggle({ variant = "icon", style }: ThemeToggleProps) {
  const { colors, isDark, isLoading, toggleTheme } = useThemePreference();
  const icon = isDark ? "weather-sunny" : "moon-waning-crescent";
  const label = isDark ? "Light mode" : "Dark mode";

  if (variant === "row") {
    return (
      <Pressable
        onPress={() => void toggleTheme()}
        disabled={isLoading}
        style={[
          styles.row,
          { backgroundColor: colors.surfaceMuted, borderColor: colors.borderSoft },
          style,
          isLoading && styles.disabled
        ]}
      >
        <MaterialCommunityIcons name={icon} size={18} color={colors.primary} />
        <Text style={[styles.rowLabel, { color: colors.heading }]}>{label}</Text>
        <Text style={[styles.rowHint, { color: colors.mutedText }]}>{isDark ? "Dark" : "Light"}</Text>
        {isLoading ? (
          <ActivityIndicator color={colors.primary} size="small" />
        ) : (
          <MaterialCommunityIcons name="chevron-right" size={18} color={colors.subtleText} />
        )}
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={() => void toggleTheme()}
      disabled={isLoading}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[
        styles.iconButton,
        { backgroundColor: colors.surfaceMuted, borderColor: colors.borderSoft },
        style,
        isLoading && styles.disabled
      ]}
    >
      {isLoading ? (
        <ActivityIndicator color={colors.primary} size="small" />
      ) : (
        <MaterialCommunityIcons name={icon} size={18} color={colors.primary} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    borderWidth: 1
  },
  rowLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: "700"
  },
  rowHint: {
    fontSize: 12,
    fontWeight: "700"
  },
  disabled: {
    opacity: 0.6
  }
});
