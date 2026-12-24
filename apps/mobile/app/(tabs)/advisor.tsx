import React, { useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import type { AdvisoryTone } from "@mizan/core";
import { mobileApi } from "../../src/lib/api";
import { useMobileApp } from "../../src/lib/rtl";

interface Msg {
  id: string;
  role: "USER" | "ASSISTANT";
  text: string;
}

export default function MobileAdvisorScreen() {
  const { workspaceId, locale, t } = useMobileApp();
  const [tone, setTone] = useState<AdvisoryTone>("SIMPLE");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([
    {
      id: "init",
      role: "ASSISTANT",
      text:
        locale === "ar"
          ? "مرحباً! اسأل مستشار ميزان عن السيولة، الموردين، أو أرباح المشاريع."
          : "Welcome! Ask Mizan AI about your cash position, job margins, or runway.",
    },
  ]);

  const handleSend = async () => {
    if (!query.trim()) return;
    const text = query.trim();
    setMessages((prev) => [...prev, { id: `u_${Date.now()}`, role: "USER", text }]);
    setQuery("");
    setLoading(true);
    try {
      const res = await mobileApi.post<{ response: { answerMarkdown: string } }>("/api/advisor", {
        workspaceId,
        query: text,
        tone,
        locale,
      });
      setMessages((prev) => [
        ...prev,
        { id: `a_${Date.now()}`, role: "ASSISTANT", text: res.response.answerMarkdown },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: `e_${Date.now()}`, role: "ASSISTANT", text: "Unable to reach server. Please check connection." },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.root}>
      <View style={styles.toneRow}>
        {(["SIMPLE", "EXECUTIVE"] as const).map((item) => (
          <TouchableOpacity
            key={item}
            style={[styles.toneBtn, tone === item ? styles.toneActive : null]}
            onPress={() => setTone(item)}
          >
            <Text style={tone === item ? styles.toneTextActive : styles.toneText}>
              {item === "SIMPLE" ? t("advisor.simpleTone") : t("advisor.executiveTone")}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.chat}>
        {messages.map((m) => (
          <View
            key={m.id}
            style={[styles.bubble, m.role === "USER" ? styles.userBubble : styles.aiBubble]}
          >
            <Text style={m.role === "USER" ? styles.userText : styles.aiText}>{m.text}</Text>
          </View>
        ))}
      </ScrollView>

      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          value={query}
          onChangeText={setQuery}
          placeholder={t("advisor.placeholder")}
        />
        <TouchableOpacity style={styles.sendBtn} onPress={handleSend} disabled={loading}>
          <Text style={styles.sendText}>{t("advisor.send")}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#f8fafc" },
  toneRow: { flexDirection: "row", padding: 12, gap: 8 },
  toneBtn: { flex: 1, paddingVertical: 8, borderRadius: 10, backgroundColor: "#e2e8f0", alignItems: "center" },
  toneActive: { backgroundColor: "#0b1f33" },
  toneText: { fontSize: 11, fontWeight: "700", color: "#334155" },
  toneTextActive: { fontSize: 11, fontWeight: "700", color: "#ffffff" },
  chat: { padding: 14, gap: 10 },
  bubble: { padding: 12, borderRadius: 14, maxWidth: "88%" },
  userBubble: { alignSelf: "flex-end", backgroundColor: "#0b1f33" },
  aiBubble: { alignSelf: "flex-start", backgroundColor: "#ffffff", borderWidth: 1, borderColor: "#e2e8f0" },
  userText: { color: "#ffffff", fontSize: 13 },
  aiText: { color: "#0f172a", fontSize: 13, lineHeight: 20 },
  inputRow: { flexDirection: "row", padding: 12, gap: 8, backgroundColor: "#ffffff", borderTopWidth: 1, borderColor: "#e2e8f0" },
  input: { flex: 1, borderWidth: 1, borderColor: "#cbd5e1", borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, fontSize: 13 },
  sendBtn: { backgroundColor: "#059669", paddingHorizontal: 16, justifyContent: "center", borderRadius: 12 },
  sendText: { color: "#ffffff", fontWeight: "700", fontSize: 13 },
});
