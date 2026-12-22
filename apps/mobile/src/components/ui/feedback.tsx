import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, font, radius, space } from "@/theme";

export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  style,
}: {
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.segments, style]} accessibilityRole="tablist">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(o.value)}
            style={[styles.segment, active && styles.segmentActive]}
          >
            <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const bannerTones = {
  error: { bg: colors.dangerSoft, border: colors.dangerBorder, text: colors.dangerText },
  success: { bg: colors.primarySoft, border: colors.primaryBorder, text: "#064e3b" },
};

export function Banner({ tone, children, action }: { tone: keyof typeof bannerTones; children: ReactNode; action?: ReactNode }) {
  const t = bannerTones[tone];
  return (
    <View
      accessibilityRole={tone === "error" ? "alert" : undefined}
      style={[styles.banner, { backgroundColor: t.bg, borderColor: t.border }]}
    >
      <Text style={[styles.bannerText, { color: t.text }]}>{children}</Text>
      {action}
    </View>
  );
}

/** Floating message above the bottom edge with one action, e.g. "Undo". */
export function Toast({ message, actionLabel, onAction }: { message: string; actionLabel: string; onAction: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.toast, { bottom: insets.bottom + space.lg }]} accessibilityLiveRegion="polite">
      <Text style={styles.toastText} numberOfLines={1}>
        {message}
      </Text>
      <Pressable accessibilityRole="button" onPress={onAction} hitSlop={10}>
        <Text style={styles.toastAction}>{actionLabel}</Text>
      </Pressable>
    </View>
  );
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyTitle}>{title}</Text>
      {hint && <Text style={styles.emptyHint}>{hint}</Text>}
    </View>
  );
}

const levelColor = { ok: "#10b981", warning: colors.warning, over: "#ef4444" } as const;

export function ProgressBar({
  pct,
  color,
  level,
  height = 6,
  style,
}: {
  pct: number;
  color?: string;
  level?: keyof typeof levelColor;
  height?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.track, { height, borderRadius: height / 2 }, style]}>
      <View
        style={{
          width: `${Math.min(Math.max(pct, 0), 100)}%`,
          height: "100%",
          borderRadius: height / 2,
          backgroundColor: color ?? levelColor[level ?? "ok"],
        }}
      />
    </View>
  );
}

export function ColorDot({ color, size = 10 }: { color: string; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />;
}

export type BadgeTone = "violet" | "zinc" | "emerald" | "amber" | "red";

export function Badge({ tone, children }: { tone: BadgeTone; children: ReactNode }) {
  const t = {
    violet: { bg: colors.violetSoft, fg: colors.violet },
    zinc: { bg: colors.track, fg: colors.label },
    emerald: { bg: "#d1fae5", fg: "#065f46" },
    amber: { bg: "#fef3c7", fg: "#92400e" },
    red: { bg: "#fee2e2", fg: "#b91c1c" },
  }[tone];
  return (
    <View style={[styles.badge, { backgroundColor: t.bg }]}>
      <Text style={[styles.badgeText, { color: t.fg }]}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  segments: { flexDirection: "row", backgroundColor: colors.track, borderRadius: radius.md, padding: 4 },
  segment: { flex: 1, minHeight: 36, alignItems: "center", justifyContent: "center", borderRadius: radius.sm },
  segmentActive: { backgroundColor: colors.surface, shadowColor: "#000", shadowOpacity: 0.06, shadowRadius: 2, elevation: 1 },
  segmentText: { fontSize: font.sm, fontWeight: "500", color: colors.textMuted },
  segmentTextActive: { color: colors.text },
  banner: { borderWidth: 1, borderRadius: radius.lg, padding: space.md, gap: space.sm },
  bannerText: { fontSize: font.sm, lineHeight: 20 },
  toast: {
    position: "absolute",
    alignSelf: "center",
    maxWidth: "92%",
    flexDirection: "row",
    alignItems: "center",
    gap: space.lg,
    backgroundColor: colors.toast,
    borderRadius: radius.lg,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
  toastText: { flexShrink: 1, color: "#fff", fontSize: font.sm },
  toastAction: { color: colors.toastAction, fontWeight: "700", fontSize: font.sm },
  empty: {
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.borderStrong,
    borderRadius: radius.lg,
    paddingVertical: space.xxl * 1.5,
    alignItems: "center",
    gap: space.xs,
  },
  emptyTitle: { fontSize: font.sm, fontWeight: "500", color: colors.label },
  emptyHint: { fontSize: font.sm, color: colors.textMuted, textAlign: "center", paddingHorizontal: space.lg },
  track: { width: "100%", backgroundColor: colors.track, overflow: "hidden" },
  badge: { borderRadius: radius.full, paddingHorizontal: 10, paddingVertical: 2 },
  badgeText: { fontSize: font.xs, fontWeight: "600" },
});
