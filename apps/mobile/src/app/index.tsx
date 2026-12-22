import { useCallback, useState } from "react";
import { Pressable, RefreshControl, SectionList, StyleSheet, Text, View } from "react-native";
import { Stack, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  dismissError,
  formatDayHeading,
  formatMoney,
  loadSampleData,
  reloadUserData,
  useAppState,
  useExpenseFilters,
  useMonthData,
  useMonthNavigation,
  useUndoableDelete,
  type DayGroup,
  type Expense,
} from "@budget/core";
import { ExpenseForm, IncomeForm } from "@/components/EntryForms";
import { CategoryBreakdown, ExpenseRow, IncomeList } from "@/components/Lists";
import { MonthNav, SummaryCards } from "@/components/Summary";
import { Button } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Card";
import { ChipSelect, TextField } from "@/components/ui/Field";
import { Banner, EmptyState, SegmentedControl, Toast } from "@/components/ui/feedback";
import { Sheet } from "@/components/ui/Sheet";
import { useLayout } from "@/hooks/useLayout";
import { categoryFilterOptions } from "@/lib/options";
import { colors, font, radius, space, tabular } from "@/theme";

const ADD_KINDS = [
  { value: "expense", label: "Expense" },
  { value: "income", label: "Income" },
] as const;

export default function DashboardScreen() {
  const app = useAppState();
  const nav = useMonthNavigation();
  const filters = useExpenseFilters();
  const { summary, dayGroups, mediaCounts, uploadingIds } = useMonthData(nav.month, filters.filter, filters.query);
  const undo = useUndoableDelete();
  const { isWide, contentWidth } = useLayout();
  const insets = useSafeAreaInsets();
  const [adding, setAdding] = useState(false);
  const [addKind, setAddKind] = useState<"expense" | "income">("expense");
  const [refreshing, setRefreshing] = useState(false);

  const { removeExpense, removeIncome } = undo;
  const openMedia = useCallback((e: Expense) => router.push({ pathname: "/expense/[id]", params: { id: e.id } }), []);
  const deleteExpense = useCallback((e: Expense) => void removeExpense(e), [removeExpense]);

  async function refresh() {
    setRefreshing(true);
    await reloadUserData();
    setRefreshing(false);
  }

  const header = (
    <View style={styles.header}>
      {app.error && (
        <Banner tone="error" action={<Button variant="link" title="Dismiss" onPress={dismissError} />}>
          {app.error}
        </Banner>
      )}
      {app.expenses.length === 0 && app.data === "ready" && (
        <Banner
          tone="success"
          action={<Button variant="primary" title="Load sample data" onPress={() => void loadSampleData()} />}
        >
          No expenses yet. Tap + to add your first one, or explore with sample data for the last 3 months.
        </Banner>
      )}
      <MonthNav nav={nav} />
      <SummaryCards summary={summary} budget={app.monthlyBudget} />

      <View style={[styles.panels, isWide && styles.panelsWide]}>
        <View style={styles.panel}>
          <Panel title="Where it went">
            <CategoryBreakdown
              totals={summary.categoryTotals}
              grandTotal={summary.spent}
              activeFilter={filters.filter}
              onToggle={filters.toggleCategory}
            />
          </Panel>
        </View>
        <View style={styles.panel}>
          <Panel title="Income">
            <IncomeList incomes={summary.incomes} onDelete={(i) => void removeIncome(i)} />
          </Panel>
        </View>
      </View>

      <Text style={styles.sectionTitle} accessibilityRole="header">
        Expenses
      </Text>
      <TextField
        placeholder="Search expenses…"
        accessibilityLabel="Search expenses"
        value={filters.query}
        onChangeText={filters.setQuery}
        clearButtonMode="while-editing"
        returnKeyType="search"
      />
      <ChipSelect value={filters.filter} options={categoryFilterOptions} onChange={filters.setFilter} />
    </View>
  );

  return (
    <View style={styles.root}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.lg }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Book a money coach"
                hitSlop={10}
                onPress={() => router.push("/consultations")}
              >
                <Ionicons name="calendar-outline" size={25} color={colors.primaryText} />
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Account" hitSlop={10} onPress={() => router.push("/account")}>
                <Ionicons name="person-circle-outline" size={28} color={colors.primaryText} />
              </Pressable>
            </View>
          ),
        }}
      />

      <SectionList<Expense, DayGroup>
        sections={dayGroups.map((g) => ({ ...g, data: g.items }))}
        keyExtractor={(e) => e.id}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <EmptyState
            title={summary.expenses.length > 0 ? "No expenses match your filters." : "No expenses this month."}
            hint={summary.expenses.length > 0 ? "Try another search or category." : "Tap + to add one."}
          />
        }
        renderSectionHeader={({ section }) => (
          <View style={styles.dayHeader}>
            <Text style={styles.dayText}>{formatDayHeading(section.date).toUpperCase()}</Text>
            <Text style={[styles.dayText, tabular]}>{formatMoney(section.total)}</Text>
          </View>
        )}
        renderItem={({ item, index, section }) => (
          <View
            style={[
              styles.itemWrap,
              index === 0 && styles.itemFirst,
              index === section.items.length - 1 && styles.itemLast,
              index > 0 && styles.itemDivider,
            ]}
          >
            <ExpenseRow
              expense={item}
              mediaCount={mediaCounts[item.id] ?? 0}
              uploading={uploadingIds.has(item.id)}
              onOpenMedia={openMedia}
              onDelete={deleteExpense}
            />
          </View>
        )}
        stickySectionHeadersEnabled={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
        contentContainerStyle={[
          styles.content,
          { width: contentWidth, paddingBottom: insets.bottom + 96 },
        ]}
        style={styles.list}
      />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add expense or income"
        onPress={() => setAdding(true)}
        style={({ pressed }) => [styles.fab, { bottom: insets.bottom + space.xl }, pressed && { backgroundColor: colors.primaryPressed }]}
      >
        <Ionicons name="add" size={30} color="#fff" />
      </Pressable>

      <Sheet visible={adding} title={addKind === "expense" ? "Add expense" : "Add income"} onClose={() => setAdding(false)}>
        <SegmentedControl value={addKind} options={ADD_KINDS} onChange={setAddKind} style={{ marginBottom: space.xl }} />
        {addKind === "expense" ? (
          <ExpenseForm onAdded={nav.showDate} onDone={() => setAdding(false)} />
        ) : (
          <IncomeForm onAdded={nav.showDate} onDone={() => setAdding(false)} />
        )}
      </Sheet>

      {undo.label && <Toast message={undo.label} actionLabel="Undo" onAction={undo.undo} />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  list: { flex: 1 },
  content: { alignSelf: "center", paddingHorizontal: space.lg, paddingTop: space.sm },
  header: { gap: space.lg, marginBottom: space.md },
  panels: { gap: space.lg },
  panelsWide: { flexDirection: "row", alignItems: "flex-start" },
  panel: { flex: 1, minWidth: 0 },
  sectionTitle: { fontSize: font.lg, fontWeight: "600", color: colors.text, marginTop: space.sm },
  dayHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: space.xs,
    paddingTop: space.lg,
    paddingBottom: 6,
  },
  dayText: { fontSize: font.xs, fontWeight: "500", letterSpacing: 0.4, color: colors.textMuted },
  itemWrap: { borderLeftWidth: 1, borderRightWidth: 1, borderColor: colors.border, overflow: "hidden", backgroundColor: colors.surface },
  itemFirst: { borderTopWidth: 1, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
  itemLast: { borderBottomWidth: 1, borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg },
  itemDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  fab: {
    position: "absolute",
    right: space.xl,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
});
