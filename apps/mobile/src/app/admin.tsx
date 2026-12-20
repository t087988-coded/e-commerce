import { Alert, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import {
  formatBytes,
  formatMoney,
  formatShortDate,
  formatTimestamp,
  getCategory,
  plural,
  useAdminUsers,
  useAppSelector,
  type AdminExpense,
  type AdminUser,
  type Role,
} from "@budget/core";
import { Card } from "@/components/ui/Card";
import { Badge, ColorDot } from "@/components/ui/feedback";
import { SegmentedControl } from "@/components/ui/feedback";
import { useLayout } from "@/hooks/useLayout";
import { colors, font, radius, space, tabular } from "@/theme";

const ROLES = [
  { value: "customer", label: "Customer" },
  { value: "admin", label: "Admin" },
] as const;

export default function AdminScreen() {
  const admin = useAdminUsers();
  const currentUserId = useAppSelector((s) => s.userId);
  const { isWide, contentWidth } = useLayout();

  function changeRole(user: AdminUser, role: Role) {
    if (role === user.role) return;
    if (user.id === currentUserId && role === "customer") {
      return Alert.alert("Remove your admin access?", "You will lose this panel.", [
        { text: "Cancel", style: "cancel" },
        { text: "Remove", style: "destructive", onPress: () => void admin.changeRole(user, role) },
      ]);
    }
    void admin.changeRole(user, role);
  }

  return (
    <FlatList
      key={isWide ? "wide" : "narrow"}
      data={admin.users ?? []}
      numColumns={isWide ? 2 : 1}
      keyExtractor={(u) => u.id}
      columnWrapperStyle={isWide ? { gap: space.md } : undefined}
      contentContainerStyle={[styles.content, { width: contentWidth }]}
      refreshing={false}
      onRefresh={() => void admin.refresh()}
      ListHeaderComponent={
        <View style={{ gap: space.sm, marginBottom: space.sm }}>
          <Text style={styles.hint}>Every account, its role and its spending. Customers only see their own tracker.</Text>
          {admin.users && (
            <Text style={styles.hint}>
              {plural(admin.users.length, "account")} · {plural(admin.adminCount, "admin")}
            </Text>
          )}
          {admin.error && <Text style={styles.error}>{admin.error}</Text>}
          {!admin.users && !admin.error && <Text style={styles.hint}>Loading accounts…</Text>}
        </View>
      }
      renderItem={({ item: u }) => (
        <Card style={{ flex: 1, gap: space.md }}>
          <View style={styles.between}>
            <View style={{ flex: 1 }}>
              <Text style={styles.email}>{u.email}</Text>
              <Text style={styles.sub}>
                Joined {formatTimestamp(u.createdAt)}
                {u.id === currentUserId ? " · you" : ""}
              </Text>
            </View>
            <Badge tone={u.role === "admin" ? "violet" : "zinc"}>{u.role === "admin" ? "Admin" : "Customer"}</Badge>
          </View>
          <View style={styles.stats}>
            <Stat label="Expenses" value={String(u.expenseCount)} />
            <Stat label="Spent" value={formatMoney(u.totalSpent)} />
            <Stat label="Media" value={u.mediaBytes > 0 ? formatBytes(u.mediaBytes) : "—"} />
          </View>
          <SegmentedControl
            value={u.role}
            options={ROLES}
            onChange={(r) => changeRole(u, r)}
            style={admin.savingId === u.id ? { opacity: 0.5 } : undefined}
          />
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: admin.openId === u.id }} onPress={() => void admin.toggle(u)}>
            <Text style={styles.link}>{admin.openId === u.id ? "Hide expenses" : "View expenses"}</Text>
          </Pressable>
          {admin.openId === u.id && <ExpenseDetails list={admin.expenses[u.id]} />}
        </Card>
      )}
    />
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
}

function ExpenseDetails({ list }: { list: AdminExpense[] | string | undefined }) {
  if (!list) return <Text style={styles.hint}>Loading expenses…</Text>;
  if (typeof list === "string") return <Text style={styles.error}>{list}</Text>;
  if (list.length === 0) return <Text style={styles.hint}>No expenses yet.</Text>;
  return (
    <View style={styles.details}>
      <Text style={styles.sub}>Latest {list.length} expenses (read-only)</Text>
      {list.map((e) => {
        const cat = getCategory(e.category);
        return (
          <View key={e.id} style={styles.between}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, flex: 1 }}>
              <ColorDot color={cat.color} size={8} />
              <View style={{ flex: 1 }}>
                <Text style={styles.detailText} numberOfLines={1}>
                  {e.description}
                </Text>
                <Text style={styles.sub}>
                  {cat.name} · {formatShortDate(e.date)}
                </Text>
              </View>
            </View>
            <Text style={[styles.detailText, tabular]}>{formatMoney(e.amount)}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.md, alignSelf: "center" },
  hint: { fontSize: font.sm, color: colors.textMuted },
  error: { fontSize: font.sm, color: colors.dangerText, backgroundColor: colors.dangerSoft, padding: space.md, borderRadius: radius.md },
  between: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: space.sm },
  email: { fontSize: font.sm, fontWeight: "600", color: colors.text },
  sub: { fontSize: font.xs, color: colors.textSubtle, marginTop: 2 },
  stats: { flexDirection: "row", gap: space.sm },
  stat: { flex: 1, alignItems: "center", backgroundColor: colors.track, borderRadius: radius.md, paddingVertical: space.sm, paddingHorizontal: 4 },
  statLabel: { fontSize: 11, color: colors.textMuted },
  statValue: { fontSize: font.sm, fontWeight: "600", color: colors.text, ...tabular },
  link: { fontSize: font.sm, fontWeight: "500", color: colors.primaryText },
  details: { gap: space.sm, backgroundColor: colors.track, borderRadius: radius.md, padding: space.md },
  detailText: { fontSize: font.sm, color: colors.text },
});
