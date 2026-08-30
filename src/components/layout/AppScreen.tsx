import type { ReactNode } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useThemePreference } from "@/providers/ThemePreferenceProvider";

type AppScreenProps = {
  children: ReactNode;
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: (() => void) | null;
  keyboardAvoiding?: boolean;
  keyboardVerticalOffset?: number;
  contentStyle?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
};

export function AppScreen({
  children,
  scroll = true,
  refreshing = false,
  onRefresh = null,
  keyboardAvoiding = true,
  keyboardVerticalOffset = 0,
  contentStyle,
  contentContainerStyle
}: AppScreenProps) {
  const { colors } = useThemePreference();

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <View style={[styles.decorTop, { backgroundColor: colors.backgroundStrong }]} pointerEvents="none" />
      <View style={[styles.decorBottom, { backgroundColor: colors.backgroundStrong }]} pointerEvents="none" />

      <KeyboardAvoidingView
        enabled={keyboardAvoiding}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={keyboardVerticalOffset}
        style={styles.keyboardAvoiding}
      >
        {scroll ? (
          <ScrollView
            contentContainerStyle={[styles.scrollContent, contentContainerStyle]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
            automaticallyAdjustKeyboardInsets
            refreshControl={
              onRefresh
                ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
                : undefined
            }
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[styles.content, contentStyle]}>{children}</View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1
  },
  keyboardAvoiding: {
    flex: 1
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
    paddingBottom: 24
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 28
  },
  decorTop: {
    position: "absolute",
    top: -110,
    right: -90,
    width: 280,
    height: 280,
    borderRadius: 140
  },
  decorBottom: {
    position: "absolute",
    bottom: -120,
    left: -100,
    width: 260,
    height: 260,
    borderRadius: 130
  }
});
