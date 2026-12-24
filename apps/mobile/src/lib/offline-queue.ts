import * as SQLite from "expo-sqlite";
import * as FileSystem from "expo-file-system";
import type { PreferredLang } from "@mizan/core";
import { mobileApi } from "./api";

export interface OfflineCaptureItem {
  id: number;
  workspaceId: string;
  captureType: "RECEIPT_PHOTO" | "VOICE_NOTE" | "MANUAL_TEXT";
  fileUri: string | null;
  mimeType: string;
  textPayload: string | null;
  locale: PreferredLang;
  createdAt: string;
  synced: number;
}

let dbInstance: SQLite.SQLiteDatabase | null = null;

async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbInstance) {
    dbInstance = await SQLite.openDatabaseAsync("mizan_offline_queue.db");
    await dbInstance.execAsync(`
      CREATE TABLE IF NOT EXISTS offline_capture_queue (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        workspace_id TEXT NOT NULL,
        capture_type TEXT NOT NULL,
        file_uri TEXT,
        mime_type TEXT NOT NULL,
        text_payload TEXT,
        locale TEXT NOT NULL DEFAULT 'ar',
        created_at TEXT NOT NULL,
        synced INTEGER NOT NULL DEFAULT 0
      );
    `);
  }
  return dbInstance;
}

/**
 * Enqueues a receipt photo, voice recording, or manual note locally in SQLite
 * so workshop owners or field brokers can capture transactions with zero signal.
 */
export async function enqueueOfflineCapture(params: {
  workspaceId: string;
  captureType: OfflineCaptureItem["captureType"];
  fileUri?: string | null;
  mimeType: string;
  textPayload?: string | null;
  locale: PreferredLang;
}): Promise<number> {
  const db = await getDb();
  const result = await db.runAsync(
    `INSERT INTO offline_capture_queue (workspace_id, capture_type, file_uri, mime_type, text_payload, locale, created_at, synced)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0)`,
    [
      params.workspaceId,
      params.captureType,
      params.fileUri ?? null,
      params.mimeType,
      params.textPayload ?? null,
      params.locale,
      new Date().toISOString(),
    ],
  );
  return result.lastInsertRowId;
}

export async function listPendingOfflineCaptures(): Promise<OfflineCaptureItem[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{
    id: number;
    workspace_id: string;
    capture_type: OfflineCaptureItem["captureType"];
    file_uri: string | null;
    mime_type: string;
    text_payload: string | null;
    locale: PreferredLang;
    created_at: string;
    synced: number;
  }>(`SELECT * FROM offline_capture_queue WHERE synced = 0 ORDER BY id ASC`);

  return rows.map((r) => ({
    id: r.id,
    workspaceId: r.workspace_id,
    captureType: r.capture_type,
    fileUri: r.file_uri,
    mimeType: r.mime_type,
    textPayload: r.text_payload,
    locale: r.locale,
    createdAt: r.created_at,
    synced: r.synced,
  }));
}

/**
 * Syncs all queued offline captures to `/api/ingestion/upload` when connectivity returns.
 */
export async function syncOfflineQueue(): Promise<{ syncedCount: number; failedCount: number }> {
  const db = await getDb();
  const pending = await listPendingOfflineCaptures();
  let syncedCount = 0;
  let failedCount = 0;

  for (const item of pending) {
    try {
      let base64Data: string | undefined;
      if (item.fileUri) {
        base64Data = await FileSystem.readAsStringAsync(item.fileUri, {
          encoding: FileSystem.EncodingType.Base64,
        });
      }

      await mobileApi.post("/api/ingestion/upload", {
        workspaceId: item.workspaceId,
        source:
          item.captureType === "RECEIPT_PHOTO"
            ? "MOBILE_CAMERA"
            : item.captureType === "VOICE_NOTE"
              ? "WHATSAPP_VOICE"
              : "WHATSAPP_TEXT",
        locale: item.locale,
        mimeType: item.mimeType,
        base64Data,
        text: item.textPayload ?? undefined,
        isVoice: item.captureType === "VOICE_NOTE",
      });

      await db.runAsync(`UPDATE offline_capture_queue SET synced = 1 WHERE id = ?`, [item.id]);
      syncedCount++;
    } catch {
      failedCount++;
    }
  }

  return { syncedCount, failedCount };
}
