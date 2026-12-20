import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  budgetStatus,
  formatMoney,
  formatMonth,
  formatMonthName,
  plural,
  useBudgetEditor,
  type MonthSummary,
  type useMonthNavigation,
} from "@budget/core";
import { useLayout } from "@/hooks/useLayout";
import { colors, font, radius, space, tabular } from "@/theme";
import { Button } from "./ui/Button";
import { Card, StatCard } from "./ui/Card";
import { Badge, ProgressBar } from "./ui/feedback";

export function MonthNav({ nav }: { nav: ReturnType<typeof useMonthNavigation> }) {
  return (
    <View style={styles.nav}>
      <Pressable accessibilityRole="button" accessibilityLabel="Previous month" onPress={nav.previous} style={styles.navButton}>
        <Ionicons name="chevron-back" size={20} color={colors.label} />
      </Pressable>
      <Text style={styles.navTitle} accessibilityRole="header">
        {formatMonth(nav.month)}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Next month"
        accessibilityState={{ disabled: !nav.canGoNext }}
        disabled={!nav.canGoNext}
        onPress={nav.next}
        style={[styles.navButton, !nav.canGoNext && { opacity: 0.35 }]}
      >
        <Ionicons name="chevron-forward" size={20} color={colors.label} />
      </Pressable>
      <View style={styles.navEnd}>
        {nav.isCurrentMonth ? (
          <Badge tone="emerald">This month</Badge>
        ) : (
          <Button variant="link" title={`Back to ${formatMonthName(nav.currentMonth)}`} onPress={nav.goToCurrent} />
        )}
      </View>
    </View>
  );
}

/** Income, spent, left over and budget: 2×2 on phones, one row of 4 on tablets. */
export function SummaryCards({ summary: s, budget }: { summary: MonthSummary; budget: number | null }) {
  const { statColumns } = useLayout();
  const name = formatMonthName(s.month);
  const cell = { width: `${100 / statColumns}%` as const, padding: space.xs + 2 };

  return (
    <View style={styles.grid}>
      <View style={cell}>
        <StatCard label={s.isCurrentMonth ? "Income this month" : `Income in ${name}`} value={formatMoney(s.income)}>
          <Text style={styles.foot}>{s.incomes.length === 0 ? "Nothing added yet" : plural(s.incomes.length, "payment")}</Text>
        </StatCard>
      </View>
      <View style={cell}>
        <StatCard label={s.isCurrentMonth ? "Spent this month" : `Spent in ${name}`} value={formatMoney(s.spent)}>
          {s.changePct === null ? (
            <Text style={[styles.foot, { color: colors.textSubtle }]} numberOfLines={1}>
              No data for {formatMonthName(s.previousMonth)}
            </Text>
          ) : (
            <Text style={[styles.foot, { color: s.changePct > 0 ? colors.danger : colors.primary }]} numberOfLines={1}>
              {s.changePct > 0 ? "▲" : "▼"} {Math.abs(s.changePct).toFixed(0)}% vs {formatMonthName(s.previousMonth)}
            </Text>
          )}
          <Text style={styles.foot} numberOfLines={1}>
            {formatMoney(s.dailyAverage)} a day
          </Text>
        </StatCard>
      </View>
      <View style={cell}>
        <StatCard
          label={s.leftOver < 0 ? "Overspent" : "Left over"}
          value={formatMoney(Math.abs(s.leftOver))}
          tone={s.leftOver < 0 ? "bad" : s.income > 0 ? "good" : "neutral"}
        >
          <Text style={styles.foot} numberOfLines={2}>
            {s.savedPct === null
              ? "Add income to see this"
              : s.leftOver < 0
                ? "Spent more than came in"
                : `${s.savedPct.toFixed(0)}% of income saved`}
          </Text>
        </StatCard>
      </View>
      <View style={cell}>
        <BudgetCard budget={budget} spent={s.spent} />
      </View>
    </View>
  );
}

function BudgetCard({ budget, spent }: { budget: number | null; spent: number }) {
  const editor = useBudgetEditor(budget);

  if (editor.editing) {
    return (
      <Card style={[styles.budgetEdit]}>
        <Text style={styles.label}>MONTHLY BUDGET</Text>
        <TextInput
          autoFocus
          keyboardType="decimal-pad"
          value={editor.draft}
          onChangeText={editor.setDraft}
          placeholder="e.g. 750"
          placeholderTextColor={colors.textSubtle}
          onSubmitEditing={editor.save}
          style={styles.budgetInput}
          accessibilityLabel="Monthly budget"
        />
        <View style={styles.budgetActions}>
          <Button variant="link" title="Save" onPress={editor.save} />
          <Button variant="link" title="Cancel" onPress={editor.cancel} />
          {budget !== null && <Button variant="link" title="Remove" onPress={editor.remove} />}
        </View>
      </Card>
    );
  }

  if (budget === null) {
    return (
      <Pressable accessibilityRole="button" onPress={editor.start} style={styles.budgetEmpty}>
        <Text style={styles.label}>MONTHLY BUDGET</Text>
        <Text style={styles.budgetCta}>+ Set a budget</Text>
        <Text style={[styles.foot, { color: colors.textSubtle }]}>Track how much you have left</Text>
      </Pressable>
    );
  }

  const status = budgetStatus(budget, spent);
  return (
    <StatCard
      label={status.over ? "Over budget" : "Left to spend"}
      value={formatMoney(Math.abs(status.remaining))}
      tone={status.over ? "bad" : "neutral"}
      action={
        <Pressable accessibilityRole="button" accessibilityLabel="Edit budget" onPress={editor.start} hitSlop={10}>
          <Text style={styles.edit}>Edit</Text>
        </Pressable>
      }
    >
      <ProgressBar pct={status.barPct} level={status.level} />
      <Text style={[styles.foot, { marginTop: 6 }]} numberOfLines={1}>
        {status.usedPct.toFixed(0)}% of {formatMoney(budget)}
      </Text>
    </StatCard>
  );
}

const styles = StyleSheet.create({
  nav: { flexDirection: "row", alignItems: "center", gap: space.sm },
  navButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  navTitle: { minWidth: 130, textAlign: "center", fontSize: font.lg, fontWeight: "600", color: colors.text },
  navEnd: { flex: 1, alignItems: "flex-end" },
  grid: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -(space.xs + 2) },
  foot: { fontSize: font.xs, color: colors.textMuted },
  label: { fontSize: 11, fontWeight: "500", letterSpacing: 0.5, color: colors.textMuted },
  edit: { fontSize: font.xs, color: colors.textSubtle },
  budgetEdit: { padding: space.md + 2, borderColor: colors.primaryBorder },
  budgetInput: {
    marginTop: space.sm,
    minHeight: 40,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    paddingHorizontal: space.sm,
    fontSize: font.lg,
    color: colors.text,
    ...tabular,
  },
  budgetActions: { flexDirection: "row", flexWrap: "wrap", gap: space.md, marginTop: space.sm },
  budgetEmpty: {
    flex: 1,
    padding: space.md + 2,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    gap: space.sm,
  },
  budgetCta: { fontSize: font.md, fontWeight: "600", color: colors.primaryText },
});
