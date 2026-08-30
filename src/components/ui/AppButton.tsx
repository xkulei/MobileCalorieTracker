import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from "react-native";
import { useThemePreference } from "@/providers/ThemePreferenceProvider";
import { radius } from "@/theme/tokens";

type AppButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: "primary" | "outline" | "danger";
  style?: StyleProp<ViewStyle>;
  leftIcon?: ReactNode;
};

export function AppButton({
  label,
  onPress,
  disabled = false,
  variant = "primary",
  style,
  leftIcon
}: AppButtonProps) {
  const { colors } = useThemePreference();
  const isPrimary = variant === "primary";
  const isDanger = variant === "danger";

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[
        styles.base,
        isPrimary && { backgroundColor: colors.primary },
        variant === "outline" && {
          borderWidth: 1,
          borderColor: colors.primary,
          backgroundColor: colors.surface
        },
        isDanger && {
          borderWidth: 1,
          borderColor: colors.danger,
          backgroundColor: colors.dangerSoft
        },
        disabled && styles.disabled,
        style
      ]}
    >
      {leftIcon}
      <Text
        style={[
          styles.text,
          isPrimary && { color: colors.inverseText },
          variant === "outline" && { color: colors.primary },
          isDanger && { color: colors.danger }
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.md,
    paddingVertical: 13,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8
  },
  disabled: {
    opacity: 0.55
  },
  text: {
    fontSize: 15,
    fontWeight: "700"
  }
});
