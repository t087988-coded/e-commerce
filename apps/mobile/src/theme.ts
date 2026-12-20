/** Design tokens matching the web app's Tailwind palette, so both apps look the same. */
export const colors = {
  background: "#f8fafc",
  surface: "#ffffff",
  text: "#18181b",
  textMuted: "#71717a",
  textSubtle: "#a1a1aa",
  label: "#52525b",
  border: "#e4e4e7",
  borderStrong: "#d4d4d8",
  track: "#f4f4f5",
  primary: "#059669",
  primaryPressed: "#047857",
  primaryText: "#047857",
  primarySoft: "#ecfdf5",
  primaryBorder: "#a7f3d0",
  danger: "#dc2626",
  dangerSoft: "#fef2f2",
  dangerBorder: "#fecaca",
  dangerText: "#991b1b",
  warning: "#f59e0b",
  violet: "#5b21b6",
  violetSoft: "#ede9fe",
  toast: "#18181b",
  toastAction: "#34d399",
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24 } as const;
export const radius = { sm: 6, md: 8, lg: 12, xl: 16, full: 999 } as const;
export const font = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 18,
  xl: 22,
  xxl: 28,
} as const;

/** Screens wider than this get the two-column tablet layout. */
export const TABLET_MIN_WIDTH = 768;
/** Content never stretches wider than this, even on big tablets. */
export const MAX_CONTENT_WIDTH = 1100;

export const tabular = { fontVariant: ["tabular-nums" as const] };
