import type { ReactNode } from "react";
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { colors, font, radius, space, tabular } from "@/theme";

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

/** A card with a small heading. */
export function Panel({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <Card>
      <View style={styles.panelHeader}>
        <Text style={styles.panelTitle} accessibilityRole="header">
          {title}
        </Text>
        {right}
      </View>
      {children}
    </Card>
  );
}

export type Tone = "good" | "bad" | "neutral";

const toneColor: Record<Tone, string> = { good: colors.primaryText, bad: colors.danger, neutral: colors.text };

/** A headline number with a label and a small footnote. */
export function StatCard({
  label,
  value,
  tone = "neutral",
  action,
  children,
  style,
}: {
  label: string;
  value: string;
  tone?: Tone;
  action?: ReactNode;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Card style={[styles.stat, style]}>
      <View style={styles.statTop}>
        <Text style={styles.statLabel} numberOfLines={1}>
          {label.toUpperCase()}
        </Text>
        {action}
      </View>
      <Text style={[styles.statValue, { color: toneColor[tone] }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <View style={styles.statFoot}>{children}</View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.lg,
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  panelHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: space.md },
  panelTitle: { fontSize: font.sm, fontWeight: "600", color: colors.text },
  stat: { padding: space.md + 2, minWidth: 0 },
  statTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: space.sm },
  statLabel: { flex: 1, fontSize: 11, fontWeight: "500", letterSpacing: 0.5, color: colors.textMuted },
  statValue: { marginTop: space.sm, fontSize: font.lg, fontWeight: "700", ...tabular },
  statFoot: { marginTop: space.sm },
});
