import AsyncStorage from "@react-native-async-storage/async-storage";
import { Appearance } from "react-native";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { getThemeColors, type AppColors } from "@/theme/tokens";

export type ThemePreference = "light" | "dark";

type ThemePreferenceContextValue = {
  preference: ThemePreference;
  isDark: boolean;
  isLoading: boolean;
  themeKey: string;
  colors: AppColors;
  setPreference: (nextPreference: ThemePreference) => Promise<void>;
  toggleTheme: () => Promise<void>;
};

const THEME_PREFERENCE_KEY = "theme_preference_v1";

const ThemePreferenceContext = createContext<ThemePreferenceContextValue>({
  preference: "light",
  isDark: false,
  isLoading: true,
  themeKey: "light",
  colors: getThemeColors("light"),
  setPreference: async () => {},
  toggleTheme: async () => {}
});

function getCurrentSystemPreference(): ThemePreference {
  return Appearance.getColorScheme() === "dark" ? "dark" : "light";
}

function normalizePreference(value: string | null, fallback: ThemePreference): ThemePreference {
  if (value === "light") return "light";
  if (value === "dark") return "dark";
  return fallback;
}

export function ThemePreferenceProvider({ children }: { children: React.ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>(() =>
    getCurrentSystemPreference()
  );
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    void AsyncStorage.getItem(THEME_PREFERENCE_KEY)
      .then((storedPreference) => {
        if (!isMounted) return;
        const nextPreference = storedPreference ? normalizePreference(storedPreference, getCurrentSystemPreference()) : getCurrentSystemPreference();
        setPreferenceState(nextPreference);

        if (Appearance.getColorScheme() !== nextPreference) {
          Appearance.setColorScheme(nextPreference);
        }
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const setPreference = async (nextPreference: ThemePreference) => {
    setPreferenceState(nextPreference);
    Appearance.setColorScheme(nextPreference);
    await AsyncStorage.setItem(THEME_PREFERENCE_KEY, nextPreference);
  };

  const value = useMemo(
    () => ({
      preference,
      isDark: preference === "dark",
      isLoading,
      themeKey: preference,
      colors: getThemeColors(preference),
      setPreference,
      toggleTheme: () => setPreference(preference === "dark" ? "light" : "dark")
    }),
    [isLoading, preference]
  );

  return <ThemePreferenceContext.Provider value={value}>{children}</ThemePreferenceContext.Provider>;
}

export function useThemePreference() {
  return useContext(ThemePreferenceContext);
}
