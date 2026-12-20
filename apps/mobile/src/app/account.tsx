import { Alert, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { clearAllData, loadSampleData, signOut, useAppState } from "@budget/core";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/feedback";
import { colors, font, space } from "@/theme";

export default function AccountScreen() {
  const app = useAppState();
  const hasData = app.expenses.length > 0 || app.incomes.length > 0;

  function confirm(title: string, message: string, action: string, run: () => void) {
    Alert.alert(title, message, [
      { text: "Cancel", style: "cancel" },
      { text: action, style: "destructive", onPress: run },
    ]);
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Card style={{ gap: space.sm }}>
        <Text style={styles.label}>SIGNED IN AS</Text>
        <Text style={styles.email} numberOfLines={1}>
          {app.email}
        </Text>
        {app.role && (
          <View style={{ flexDirection: "row" }}>
            <Badge tone={app.role === "admin" ? "violet" : "zinc"}>{app.role === "admin" ? "Admin" : "Customer"}</Badge>
          </View>
        )}
        <Text style={styles.hint}>Amounts are in Kuwaiti dinar (KWD).</Text>
      </Card>

      {app.role === "admin" && <Button variant="accent" title="Admin panel" block onPress={() => router.push("/admin")} />}

      <Card style={{ gap: space.md }}>
        <Text style={styles.label}>YOUR DATA</Text>
        <Text style={styles.hint}>Your expenses, income, pictures and videos are saved to your account in Supabase.</Text>
        <Button
          title="Load sample data"
          block
          loading={app.data === "loading"}
          onPress={() =>
            hasData
              ? confirm(
                  "Load sample data?",
                  "Replace your expenses, income, pictures, videos and budget with sample data for the last 3 months? This cannot be undone.",
                  "Replace",
                  () => void loadSampleData(),
                )
              : void loadSampleData()
          }
        />
        {hasData && (
          <Button
            variant="danger"
            title="Reset all data"
            block
            onPress={() =>
              confirm(
                "Reset all data?",
                "Delete all your expenses, income, pictures, videos and your budget from your account? This cannot be undone.",
                "Delete everything",
                () => void clearAllData(),
              )
            }
          />
        )}
      </Card>

      <Button title="Sign out" block onPress={() => void signOut()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.lg, width: "100%", maxWidth: 560, alignSelf: "center" },
  label: { fontSize: 11, fontWeight: "500", letterSpacing: 0.5, color: colors.textMuted },
  email: { fontSize: font.md, fontWeight: "600", color: colors.text },
  hint: { fontSize: font.sm, color: colors.textMuted },
});
