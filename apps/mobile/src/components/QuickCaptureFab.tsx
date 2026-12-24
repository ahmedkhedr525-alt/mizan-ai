import React, { useState } from "react";
import {
  Alert,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { Audio } from "expo-av";
import { enqueueOfflineCapture, syncOfflineQueue } from "../lib/offline-queue";
import { useMobileApp } from "../lib/rtl";

interface QuickCaptureFabProps {
  onCaptured?: () => void;
}

/**
 * Floating Quick-Capture FAB:
 * One tap to (a) Snap Receipt/Invoice with Camera, (b) Record Voice Note, (c) Quick Manual Entry.
 * Automatically persists into SQLite Offline Queue if offline and syncs immediately when online.
 */
export function QuickCaptureFab({ onCaptured }: QuickCaptureFabProps) {
  const { workspaceId, locale, t } = useMobileApp();
  const isAr = locale === "ar";
  const [open, setOpen] = useState(false);
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [manualText, setManualText] = useState("");
  const [busy, setBusy] = useState(false);

  const persistAndSync = async (params: {
    captureType: "RECEIPT_PHOTO" | "VOICE_NOTE" | "MANUAL_TEXT";
    fileUri?: string | null;
    mimeType: string;
    textPayload?: string | null;
  }) => {
    setBusy(true);
    try {
      await enqueueOfflineCapture({
        workspaceId,
        captureType: params.captureType,
        fileUri: params.fileUri ?? null,
        mimeType: params.mimeType,
        textPayload: params.textPayload ?? null,
        locale,
      });

      const syncRes = await syncOfflineQueue();
      if (syncRes.syncedCount > 0) {
        Alert.alert(
          isAr ? "تم التسجيل والمزامنة" : "Captured & Synced",
          isAr ? "تم إرسال المعاملة للاستخراج والمطابقة بنجاح." : "Sent to Mizan AI extraction & reconciliation pipeline.",
        );
      } else {
        Alert.alert(
          isAr ? "تم الحفظ محلياً" : "Saved Offline",
          t("mobile.offlineQueued"),
        );
      }
      setManualText("");
      setOpen(false);
      onCaptured?.();
    } catch (err) {
      Alert.alert("Capture Error", (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleSnapReceipt = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Camera Permission Required", "Enable camera access to scan receipts.");
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true, // Built-in auto-crop frame
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]?.uri) {
      await persistAndSync({
        captureType: "RECEIPT_PHOTO",
        fileUri: result.assets[0].uri,
        mimeType: result.assets[0].mimeType ?? "image/jpeg",
      });
    }
  };

  const handleToggleVoice = async () => {
    if (recording) {
      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();
      setRecording(null);
      if (uri) {
        await persistAndSync({
          captureType: "VOICE_NOTE",
          fileUri: uri,
          mimeType: "audio/m4a",
        });
      }
      return;
    }

    const perm = await Audio.requestPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Microphone Permission Required", "Enable microphone access to record voice expenses.");
      return;
    }
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: true,
      playsInSilentModeIOS: true,
    });
    const { recording: newRec } = await Audio.Recording.createAsync(
      Audio.RecordingOptionsPresets.HIGH_QUALITY,
    );
    setRecording(newRec);
  };

  const handleManualSubmit = async () => {
    if (!manualText.trim()) return;
    await persistAndSync({
      captureType: "MANUAL_TEXT",
      mimeType: "text/plain",
      textPayload: manualText.trim(),
    });
  };

  return (
    <>
      <TouchableOpacity
        accessibilityLabel="Quick Capture"
        onPress={() => setOpen(true)}
        style={styles.fab}
      >
        <Text style={styles.fabPlus}>+</Text>
      </TouchableOpacity>

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            <Text style={styles.title}>
              {isAr ? "تسجيل سريع (يعمل بدون إنترنت)" : "Quick Capture (Offline-First)"}
            </Text>

            <View style={styles.actionRow}>
              <TouchableOpacity style={styles.actionBtn} onPress={handleSnapReceipt} disabled={busy}>
                <Text style={styles.actionBtnText}>📷 {t("mobile.snapReceipt")}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionBtn, recording ? styles.recordingBtn : null]}
                onPress={handleToggleVoice}
                disabled={busy}
              >
                <Text style={styles.actionBtnText}>
                  {recording ? (isAr ? "⏹ إيقاف وحفظ" : "⏹ Stop & Save") : `🎙 ${t("mobile.recordVoice")}`}
                </Text>
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.input}
              value={manualText}
              onChangeText={setManualText}
              placeholder={
                isAr
                  ? "مثال: دفعت 1200 جنيه كاش كهرباء الورشة"
                  : "e.g. Paid 1200 EGP cash for workshop electricity"
              }
              multiline
            />

            <View style={styles.footerRow}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setOpen(false)}>
                <Text style={styles.cancelText}>{isAr ? "إغلاق" : "Cancel"}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.submitBtn}
                onPress={handleManualSubmit}
                disabled={busy || !manualText.trim()}
              >
                <Text style={styles.submitText}>
                  {busy ? "..." : t("mobile.quickEntry")}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: "absolute",
    right: 20,
    bottom: 24,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#059669",
    alignItems: "center",
    justifyContent: "center",
    elevation: 6,
  },
  fabPlus: { color: "#ffffff", fontSize: 30, fontWeight: "700", marginTop: -2 },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(11, 31, 51, 0.55)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: "#ffffff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    gap: 14,
  },
  title: { fontSize: 17, fontWeight: "800", color: "#0b1f33" },
  actionRow: { flexDirection: "row", gap: 10 },
  actionBtn: {
    flex: 1,
    backgroundColor: "#0b1f33",
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
  },
  recordingBtn: { backgroundColor: "#dc2626" },
  actionBtnText: { color: "#ffffff", fontWeight: "700", fontSize: 13 },
  input: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 12,
    padding: 12,
    minHeight: 72,
    fontSize: 14,
    textAlignVertical: "top",
  },
  footerRow: { flexDirection: "row", justifyContent: "flex-end", gap: 10 },
  cancelBtn: { paddingVertical: 10, paddingHorizontal: 16 },
  cancelText: { color: "#64748b", fontWeight: "700" },
  submitBtn: {
    backgroundColor: "#059669",
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 10,
  },
  submitText: { color: "#ffffff", fontWeight: "700" },
});
