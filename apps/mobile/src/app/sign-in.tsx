import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuthForm } from "@budget/core";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormError, TextField } from "@/components/ui/Field";
import { SegmentedControl } from "@/components/ui/feedback";
import { colors, font, radius, space } from "@/theme";

const MODES = [
  { value: "signIn", label: "Sign in" },
  { value: "signUp", label: "Create account" },
] as const;

export default function SignInScreen() {
  const form = useAuthForm();

  return (
    <SafeAreaView style={styles.root}>
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.center} keyboardShouldPersistTaps="handled">
          <View style={styles.inner}>
            <Text style={styles.title}>Budget Tracker</Text>
            <Text style={styles.subtitle}>Where your money goes: what you spent, how much, on what.</Text>

            <Card style={{ gap: space.lg, padding: space.xl }}>
              <SegmentedControl value={form.mode} options={MODES} onChange={form.setMode} />
              <TextField
                label="Email"
                value={form.email}
                onChangeText={form.setEmail}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                textContentType="emailAddress"
              />
              <TextField
                label="Password"
                value={form.password}
                onChangeText={form.setPassword}
                secureTextEntry
                autoComplete={form.mode === "signIn" ? "current-password" : "new-password"}
                textContentType={form.mode === "signIn" ? "password" : "newPassword"}
                onSubmitEditing={() => void form.submit()}
              />
              <FormError>{form.error}</FormError>
              {form.notice && <Text style={styles.notice}>{form.notice}</Text>}
              <Button
                variant="primary"
                block
                loading={form.busy}
                title={form.mode === "signIn" ? "Sign in" : "Create account"}
                onPress={() => void form.submit()}
              />
            </Card>

            <Text style={styles.footer}>Your expenses are saved to your account in Supabase.</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  center: { flexGrow: 1, justifyContent: "center", padding: space.lg },
  inner: { width: "100%", maxWidth: 400, alignSelf: "center" },
  title: { fontSize: font.xxl, fontWeight: "700", color: colors.text, textAlign: "center" },
  subtitle: { marginTop: space.sm, marginBottom: space.xxl, fontSize: font.md, color: colors.textMuted, textAlign: "center" },
  notice: {
    fontSize: font.sm,
    color: colors.primaryText,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    padding: space.md,
    overflow: "hidden",
  },
  footer: { marginTop: space.xxl, fontSize: font.xs, color: colors.textSubtle, textAlign: "center" },
});
