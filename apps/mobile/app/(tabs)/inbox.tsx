import React, { useCallback, useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { formatCurrency, type CurrencyCode } from "@mizan/core";
import { mobileApi } from "../../src/lib/api";
import { useMobileApp } from "../../src/lib/rtl";

interface InboxItem {
  id: string;
  source: string;
  confidenceScore: number;
  extractedJson: {
    type: string;
    category: string;
    vendorOrCustomer?: string | null;
    amountOriginal: number;
    currencyOriginal: CurrencyCode;
    transactionDate: string;
    notes?: string | null;
  };
}

export default function MobileInboxScreen() {
  const { workspaceId, locale, t } = useMobileApp();
  const [items, setItems] = useState<InboxItem[]>([]);

  const load = useCallback(async () => {
    try {
      const res = await mobileApi.get<{ items: InboxItem[] }>(
        `/api/reconciliation/inbox?workspaceId=${encodeURIComponent(workspaceId)}`,
      );
      setItems(res.items);
    } catch {
      // Offline fallback
    }
  }, [workspaceId]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (eventId: string, action: "APPROVE" | "MERGE" | "REJECT") => {
    await mobileApi.post(`/api/reconciliation/${encodeURIComponent(eventId)}`, { action });
    await load();
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {items.map((item) => (
        <View key={item.id} style={styles.card}>
          <Text style={styles.meta}>
            {item.source} · {item.extractedJson.type} · {Math.round(item.confidenceScore * 100)}%
          </Text>
          <Text style={styles.amount}>
            {formatCurrency(item.extractedJson.amountOriginal, item.extractedJson.currencyOriginal, locale)}
          </Text>
          <Text style={styles.vendor}>
            {item.extractedJson.category} — {item.extractedJson.vendorOrCustomer ?? "-"}
          </Text>
          <View style={styles.row}>
            <TouchableOpacity style={styles.approve} onPress={() => act(item.id, "APPROVE")}>
              <Text style={styles.btnLight}>{t("inbox.approve")}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.merge} onPress={() => act(item.id, "MERGE")}>
              <Text style={styles.btnDark}>{t("inbox.merge")}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.reject} onPress={() => act(item.id, "REJECT")}>
              <Text style={styles.btnDark}>{t("inbox.reject")}</Text>
            </TouchableOpacity>
          </View>
        </View>
      ))}
      {items.length === 0 && <Text style={styles.empty}>{t("inbox.empty")}</Text>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12 },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 6,
  },
  meta: { fontSize: 11, fontWeight: "700", color: "#059669" },
  amount: { fontSize: 20, fontWeight: "800", color: "#0b1f33" },
  vendor: { fontSize: 13, color: "#475569" },
  row: { flexDirection: "row", gap: 8, marginTop: 8 },
  approve: { flex: 1, backgroundColor: "#059669", paddingVertical: 10, borderRadius: 10, alignItems: "center" },
  merge: { flex: 1, backgroundColor: "#fef3c7", paddingVertical: 10, borderRadius: 10, alignItems: "center" },
  reject: { flex: 1, backgroundColor: "#f1f5f9", paddingVertical: 10, borderRadius: 10, alignItems: "center" },
  btnLight: { color: "#ffffff", fontWeight: "700", fontSize: 12 },
  btnDark: { color: "#0f172a", fontWeight: "700", fontSize: 12 },
  empty: { textAlign: "center", color: "#64748b", marginTop: 40 },
});
