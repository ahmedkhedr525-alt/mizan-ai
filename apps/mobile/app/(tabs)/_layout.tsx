import React from "react";
import { Tabs } from "expo-router";
import { useMobileApp } from "../../src/lib/rtl";

export default function TabsLayout() {
  const { t } = useMobileApp();

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: "#0b1f33" },
        headerTintColor: "#ffffff",
        tabBarActiveTintColor: "#059669",
        tabBarInactiveTintColor: "#64748b",
      }}
    >
      <Tabs.Screen name="index" options={{ title: t("nav.dashboard") }} />
      <Tabs.Screen name="inbox" options={{ title: t("nav.inbox") }} />
      <Tabs.Screen name="advisor" options={{ title: t("nav.advisor") }} />
      <Tabs.Screen name="settings" options={{ title: "Settings" }} />
    </Tabs>
  );
}
