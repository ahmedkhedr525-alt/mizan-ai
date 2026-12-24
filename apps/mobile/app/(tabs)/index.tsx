import React, { useCallback, useEffect, useState } from "react";
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import type { DynamicKpiResult } from "@mizan/core";
import { QuickCaptureFab } from "../../src/components/QuickCaptureFab";
import { mobileApi } from "../../src/lib/api";
import { listPendingOfflineCaptures, syncOfflineQueue } from "../../src/lib/offline-queue";
import { useMobileApp } from "../../src/lib/rtl";

interface MobileDashboardData {
  kpis: DynamicKpiResult;
  insights: Array<{ id: string; title: string; body: string; severity: string }>;
  pendingInboxCount: number;
}

export default function MobileDashboardScreen() {
  const { workspaceId, locale, t } = useMobileApp();
  const isAr = locale === "ar";
  const [data, setData] = useState<MobileDashboardData | null>(null);
  const [offlineCount, setOfflineCount] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const queued = await listPendingOfflineCaptures();
      setOfflineCount(queued.length);
      const res = await mobileApi.get<MobileDashboardData>(
        `/api/finance/statements?workspaceId=${encodeURIComponent(workspaceId)}&locale=${locale}`,
      );
      setData(res);
    } catch {
      // Offline mode gracefully displays cached/queued capture count
    } finally {
      setRefreshing(false);
    }
  }, [workspaceId, locale]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleManualSync = async () => {
    await syncOfflineQueue();
    await load();
  };

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} />}
      >
        {offlineCount > 0 && (
          <View style={styles.offlineBanner}>
            <Text style={styles.offlineText}>
              {offlineCount} {isAr ? "عنصر في قائمة الانتظار بدون إنترنت" : "capture(s) waiting in offline queue"}
            </Text>
            <TouchableOpacity style={styles.syncBtn} onPress={handleManualSync}>
              <Text style={styles.syncBtnText}>{t("mobile.syncNow")}</Text>
            </TouchableOpacity>
          </View>
        )}

        <Text style={styles.sectionTitle}>
          {isAr ? "مؤشرات الأداء الفورية" : "Live Workspace KPIs"}
        </Text>

        <View style={styles.kpiGrid}>
          {(data?.kpis.cards ?? []).map((card) => (
            <View key={card.key} style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>{t(card.labelKey)}</Text>
              <Text style={styles.kpiValue}>{card.formattedValue}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.sectionTitle}>
          {isAr ? "تنبيهات المستشار الذكي" : "Proactive AI Insights"}
        </Text>
        {(data?.insights ?? []).slice(0, 3).map((ins) => (
          <View key={ins.id} style={styles.insightCard}>
            <Text style={styles.insightTitle}>{ins.title}</Text>
            <Text style={styles.insightBody}>{ins.body}</Text>
          </View>
        ))}
      </ScrollView>

      <QuickCaptureFab onCaptured={load} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#f8fafc" },
  scroll: { padding: 16, paddingBottom: 100, gap: 14 },
  offlineBanner: {
    backgroundColor: "#fef3c7",
    borderColor: "#f59e0b",
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  offlineText: { color: "#92400e", fontSize: 12, fontWeight: "700", flex: 1 },
  syncBtn: { backgroundColor: "#0b1f33", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  syncBtnText: { color: "#ffffff", fontSize: 12, fontWeight: "700" },
  sectionTitle: { fontSize: 16, fontWeight: "800", color: "#0b1f33", marginTop: 4 },
  kpiGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  kpiCard: {
    width: "48%",
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  kpiLabel: { fontSize: 12, color: "#64748b", fontWeight: "600" },
  kpiValue: { fontSize: 18, fontWeight: "800", color: "#0b1f33", marginTop: 6 },
  insightCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 6,
  },
  insightTitle: { fontSize: 13, fontWeight: "800", color: "#0b1f33" },
  insightBody: { fontSize: 12, color: "#475569", lineHeight: 18 },
});
