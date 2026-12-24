import React from "react";
import { StyleSheet, Switch, Text, TouchableOpacity, View } from "react-native";
import { scheduleLocalAlertNotification } from "../../src/lib/notifications";
import { useMobileApp } from "../../src/lib/rtl";

export default function MobileSettingsScreen() {
  const { locale, setLocale, workspaceId, setWorkspaceId, biometricLockEnabled, setBiometricLockEnabled } =
    useMobileApp();
  const isAr = locale === "ar";

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>{isAr ? "اللغة واتجاه الواجهة (RTL / LTR)" : "Language & Layout Direction"}</Text>
        <View style={styles.row}>
          <TouchableOpacity
            style={[styles.pill, locale === "ar" ? styles.pillActive : null]}
            onPress={() => setLocale("ar")}
          >
            <Text style={locale === "ar" ? styles.pillTextActive : styles.pillText}>العربية (RTL)</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.pill, locale === "en" ? styles.pillActive : null]}
            onPress={() => setLocale("en")}
          >
            <Text style={locale === "en" ? styles.pillTextActive : styles.pillText}>English (LTR)</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>{isAr ? "مساحة العمل النشطة" : "Switch Workspace Mode"}</Text>
        {[
          { id: "ws_sme_workshop_01", label: "SME — Nile Metalworks (EGP)" },
          { id: "ws_startup_saas_01", label: "Startup — Qantara Pay (USD)" },
          { id: "ws_capstone_hec_01", label: "Capstone — HEC Paris EMBA (EUR)" },
        ].map((ws) => (
          <TouchableOpacity
            key={ws.id}
            style={[styles.wsItem, workspaceId === ws.id ? styles.wsActive : null]}
            onPress={() => setWorkspaceId(ws.id)}
          >
            <Text style={workspaceId === ws.id ? styles.pillTextActive : styles.pillText}>{ws.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.cardRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{isAr ? "قفل البصمة / الوجه" : "Biometric Financial Lock"}</Text>
          <Text style={styles.sub}>
            {isAr ? "تأمين القوائم المالية ببصمة الإصبع" : "Require Fingerprint / FaceID on launch"}
          </Text>
        </View>
        <Switch value={biometricLockEnabled} onValueChange={setBiometricLockEnabled} />
      </View>

      <TouchableOpacity
        style={styles.notifyBtn}
        onPress={() =>
          void scheduleLocalAlertNotification(
            "Mizan AI Weekly Insight",
            isAr
              ? "فاتورة المورد مستحقة خلال 9 أيام — راجع السيولة."
              : "Supplier payable due in 9 days — review cash runway.",
          )
        }
      >
        <Text style={styles.notifyText}>
          {isAr ? "اختبار إشعار تنبيه مالي" : "Test Push Notification Alert"}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f8fafc", padding: 16, gap: 14 },
  card: { backgroundColor: "#ffffff", borderRadius: 16, padding: 16, borderWidth: 1, borderColor: "#e2e8f0", gap: 10 },
  cardRow: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  title: { fontSize: 14, fontWeight: "800", color: "#0b1f33" },
  sub: { fontSize: 12, color: "#64748b", marginTop: 2 },
  row: { flexDirection: "row", gap: 10 },
  pill: { flex: 1, paddingVertical: 10, borderRadius: 10, backgroundColor: "#f1f5f9", alignItems: "center" },
  pillActive: { backgroundColor: "#0b1f33" },
  pillText: { color: "#0f172a", fontWeight: "700", fontSize: 12 },
  pillTextActive: { color: "#ffffff", fontWeight: "700", fontSize: 12 },
  wsItem: { padding: 12, borderRadius: 10, backgroundColor: "#f1f5f9" },
  wsActive: { backgroundColor: "#059669" },
  notifyBtn: { backgroundColor: "#0b1f33", paddingVertical: 14, borderRadius: 14, alignItems: "center" },
  notifyText: { color: "#ffffff", fontWeight: "700", fontSize: 13 },
});
