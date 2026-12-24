import React, { useEffect, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { authenticateWithBiometrics } from "../src/lib/biometrics";
import { registerForPushNotificationsAsync } from "../src/lib/notifications";
import { MobileAppProvider, useMobileApp } from "../src/lib/rtl";

function BiometricGate({ children }: { children: React.ReactNode }) {
  const { biometricLockEnabled, locale } = useMobileApp();
  const [unlocked, setUnlocked] = useState(true);

  useEffect(() => {
    void registerForPushNotificationsAsync();
  }, []);

  useEffect(() => {
    if (!biometricLockEnabled) {
      setUnlocked(true);
      return;
    }
    setUnlocked(false);
    void authenticateWithBiometrics().then((res) => {
      if (res.authenticated) setUnlocked(true);
    });
  }, [biometricLockEnabled]);

  if (!unlocked) {
    return (
      <View style={styles.lockScreen}>
        <Text style={styles.lockTitle}>Mizan AI — ميزان</Text>
        <Text style={styles.lockSub}>
          {locale === "ar" ? "البيانات المالية محمية بالبصمة" : "Financial Ledger Locked with Biometrics"}
        </Text>
        <TouchableOpacity
          style={styles.unlockBtn}
          onPress={() => {
            void authenticateWithBiometrics().then((r) => {
              if (r.authenticated) setUnlocked(true);
            });
          }}
        >
          <Text style={styles.unlockText}>{locale === "ar" ? "فتح القفل" : "Unlock"}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return <>{children}</>;
}

export default function RootMobileLayout() {
  return (
    <MobileAppProvider>
      <StatusBar style="light" />
      <BiometricGate>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" />
        </Stack>
      </BiometricGate>
    </MobileAppProvider>
  );
}

const styles = StyleSheet.create({
  lockScreen: {
    flex: 1,
    backgroundColor: "#0b1f33",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12,
  },
  lockTitle: { color: "#ffffff", fontSize: 24, fontWeight: "800" },
  lockSub: { color: "#94a3b8", fontSize: 14, textAlign: "center" },
  unlockBtn: {
    marginTop: 12,
    backgroundColor: "#059669",
    paddingVertical: 12,
    paddingHorizontal: 28,
    borderRadius: 12,
  },
  unlockText: { color: "#ffffff", fontWeight: "700", fontSize: 15 },
});
