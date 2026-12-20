import { memo, useMemo } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  byNewest,
  formatMoney,
  formatShortDate,
  getCategory,
  getIncomeSource,
  totalsBySource,
  type CategoryFilter,
  type CategoryTotal,
  type Expense,
  type Income,
} from "@budget/core";
import { colors, font, radius, space, tabular } from "@/theme";
import { ColorDot, ProgressBar } from "./ui/feedback";

/** Spending per category; tapping one filters the expense list. */
export function CategoryBreakdown({
  totals,
  grandTotal,
  activeFilter,
  onToggle,
}: {
  totals: CategoryTotal[];
  grandTotal: number;
  activeFilter: CategoryFilter;
  onToggle: (id: CategoryFilter) => void;
}) {
  if (totals.length === 0) return <Text style={styles.muted}>No spending this month yet.</Text>;

  return (
    <View style={{ gap: space.sm }}>
      <View style={styles.stacked}>
        {totals.map(({ category, total }) => (
          <View key={category.id} style={{ width: `${(total / grandTotal) * 100}%`, backgroundColor: category.color }} />
        ))}
      </View>
      {totals.map(({ category, total, count }) => {
        const pct = (total / grandTotal) * 100;
        const active = activeFilter === category.id;
        return (
          <Pressable
            key={category.id}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            accessibilityHint="Filters the expense list"
            onPress={() => onToggle(category.id)}
            style={[styles.catRow, active && styles.catRowActive]}
          >
            <View style={styles.between}>
              <View style={styles.catName}>
                <ColorDot color={category.color} />
                <Text style={styles.catText} numberOfLines={1}>
                  {category.name}
                </Text>
                <Text style={styles.count}>{count}</Text>
              </View>
              <Text style={styles.amount}>
                {formatMoney(total)} <Text style={styles.pct}>{pct.toFixed(0)}%</Text>
              </Text>
            </View>
            <ProgressBar pct={pct} color={category.color} style={{ marginTop: 6 }} />
          </Pressable>
        );
      })}
    </View>
  );
}

type ExpenseRowProps = {
  expense: Expense;
  mediaCount: number;
  uploading: boolean;
  onOpenMedia: (expense: Expense) => void;
  onDelete: (expense: Expense) => void;
};

/** One expense. Memoised: long lists re-render only the rows that changed. */
export const ExpenseRow = memo(function ExpenseRow({ expense: e, mediaCount, uploading, onOpenMedia, onDelete }: ExpenseRowProps) {
  const cat = getCategory(e.category);
  return (
    <View style={styles.row}>
      <View style={[styles.avatar, { backgroundColor: cat.color }]}>
        <Text style={styles.avatarText}>{cat.name.charAt(0)}</Text>
      </View>
      <View style={styles.rowBody}>
        <Text style={styles.rowTitle} numberOfLines={2}>
          {e.description}
        </Text>
        <Text style={styles.rowSub} numberOfLines={1}>
          {cat.name}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={mediaCount > 0 ? `${mediaCount} pictures or videos for ${e.description}` : `Add pictures or videos to ${e.description}`}
        onPress={() => onOpenMedia(e)}
        hitSlop={6}
        style={[styles.media, (mediaCount > 0 || uploading) && styles.mediaActive]}
      >
        {uploading ? (
          <ActivityIndicator size="small" color={colors.primaryText} />
        ) : (
          <Ionicons name="camera-outline" size={16} color={mediaCount > 0 ? colors.primaryText : colors.textSubtle} />
        )}
        {mediaCount > 0 && <Text style={styles.mediaCount}>{mediaCount}</Text>}
      </Pressable>
      <Text style={styles.amount}>{formatMoney(e.amount)}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${e.description}`} onPress={() => onDelete(e)} hitSlop={8}>
        <Ionicons name="trash-outline" size={18} color={colors.textSubtle} />
      </Pressable>
    </View>
  );
});

export function IncomeList({ incomes, onDelete }: { incomes: Income[]; onDelete: (income: Income) => void }) {
  const sorted = useMemo(() => [...incomes].sort(byNewest), [incomes]);
  const bySource = useMemo(() => totalsBySource(incomes), [incomes]);
  if (incomes.length === 0) return <Text style={styles.muted}>No income added for this month.</Text>;

  return (
    <View style={{ gap: space.md }}>
      <View style={styles.pills}>
        {bySource.map(({ source, total }) => (
          <View key={source.id} style={styles.pill}>
            <ColorDot color={source.color} size={8} />
            <Text style={styles.pillText}>
              {source.name} <Text style={{ fontWeight: "600" }}>{formatMoney(total)}</Text>
            </Text>
          </View>
        ))}
      </View>
      <View style={styles.listBox}>
        {sorted.map((i, idx) => {
          const s = getIncomeSource(i.source);
          return (
            <View key={i.id} style={[styles.row, idx > 0 && styles.divider]}>
              <ColorDot color={s.color} />
              <View style={styles.rowBody}>
                <Text style={styles.rowTitle} numberOfLines={2}>
                  {i.description}
                </Text>
                <Text style={styles.rowSub} numberOfLines={1}>
                  {s.name} · {formatShortDate(i.date)}
                </Text>
              </View>
              <Text style={[styles.amount, { color: colors.primaryText }]}>+{formatMoney(i.amount)}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${i.description}`} onPress={() => onDelete(i)} hitSlop={8}>
                <Ionicons name="trash-outline" size={18} color={colors.textSubtle} />
              </Pressable>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  muted: { paddingVertical: space.xl, textAlign: "center", fontSize: font.sm, color: colors.textMuted },
  stacked: { flexDirection: "row", height: 12, borderRadius: 6, overflow: "hidden", backgroundColor: colors.track },
  catRow: { borderRadius: radius.md, padding: space.sm },
  catRowActive: { backgroundColor: colors.track, borderWidth: 1, borderColor: colors.borderStrong },
  between: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: space.md },
  catName: { flexDirection: "row", alignItems: "center", gap: space.sm, flexShrink: 1 },
  catText: { fontSize: font.sm, fontWeight: "500", color: colors.text, flexShrink: 1 },
  count: { fontSize: font.xs, color: colors.textSubtle },
  amount: { fontSize: font.sm, fontWeight: "600", color: colors.text, ...tabular },
  pct: { fontSize: font.xs, fontWeight: "400", color: colors.textMuted },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.md,
    paddingVertical: space.md,
    backgroundColor: colors.surface,
  },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  avatar: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#fff", fontSize: font.xs, fontWeight: "700" },
  rowBody: { flex: 1, minWidth: 0 },
  rowTitle: { fontSize: font.sm, fontWeight: "500", color: colors.text },
  rowSub: { fontSize: font.xs, color: colors.textMuted, marginTop: 1 },
  media: { flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 6, paddingVertical: 4, borderRadius: radius.sm },
  mediaActive: { backgroundColor: colors.primarySoft },
  mediaCount: { fontSize: font.xs, fontWeight: "600", color: colors.primaryText },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.track,
    borderRadius: radius.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  pillText: { fontSize: font.xs, color: colors.label },
  listBox: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, overflow: "hidden" },
});
