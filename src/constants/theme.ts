export const Colors = {
  light: {
    text: "#111827",
    textSecondary: "#6B7280",
    background: "#FFFFFF",
    surface: "#F3F4F6",
    border: "#D1D5DB",
    primary: "#2563EB",
    onPrimary: "#FFFFFF",
    error: "#DC2626",
  },
  dark: {
    text: "#F9FAFB",
    textSecondary: "#9CA3AF",
    background: "#0B0F19",
    surface: "#1F2430",
    border: "#374151",
    primary: "#3B82F6",
    onPrimary: "#FFFFFF",
    error: "#F87171",
  },
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  full: 999,
} as const;
