import "@/lib/backend";
import { ActivityIndicator, View } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useAppSelector } from "@budget/core";
import { colors } from "@/theme";

/** Signed-out users only reach the sign-in screen; signed-in users never see it. */
export default function RootLayout() {
  const auth = useAppSelector((s) => s.auth);

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {auth === "loading" ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background }}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : (
        <Stack
          screenOptions={{
            headerShadowVisible: false,
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.primaryText,
            headerTitleStyle: { color: colors.text },
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          <Stack.Protected guard={auth === "signedIn"}>
            <Stack.Screen name="index" options={{ title: "Budget Tracker" }} />
            <Stack.Screen name="expense/[id]" options={{ title: "Pictures & videos", presentation: "modal" }} />
            <Stack.Screen name="account" options={{ title: "Account" }} />
            <Stack.Screen name="admin" options={{ title: "Admin · Users" }} />
            <Stack.Screen name="consultations" options={{ title: "Money coach" }} />
          </Stack.Protected>
          <Stack.Protected guard={auth === "signedOut"}>
            <Stack.Screen name="sign-in" options={{ headerShown: false }} />
          </Stack.Protected>
        </Stack>
      )}
    </SafeAreaProvider>
  );
}
