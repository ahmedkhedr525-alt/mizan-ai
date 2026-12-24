"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { PreferredLang } from "@mizan/core";
import { getDirection, t as translate } from "@mizan/core";
import type { WorkspaceRecord } from "@/lib/demo-store";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";

export interface SessionUser {
  userId: string;
  email: string;
  fullName: string;
  preferredLang: PreferredLang;
  isDemoMode: boolean;
}

interface WorkspaceContextValue {
  locale: PreferredLang;
  dir: "rtl" | "ltr";
  setLocale: (lang: PreferredLang) => void;
  t: (key: string) => string;
  currentUser: SessionUser | null;
  workspaces: WorkspaceRecord[];
  activeWorkspace: WorkspaceRecord | null;
  setActiveWorkspaceId: (id: string) => void;
  refreshWorkspaces: () => Promise<void>;
  signOut: () => Promise<void>;
  loading: boolean;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<PreferredLang>("ar");
  const [currentUser, setCurrentUser] = useState<SessionUser | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceRecord[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceIdState] = useState<string>("ws_sme_workshop_01");
  const [loading, setLoading] = useState<boolean>(true);

  const setLocale = useCallback((lang: PreferredLang) => {
    setLocaleState(lang);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("mizan_locale", lang);
      document.documentElement.lang = lang;
      document.documentElement.dir = getDirection(lang);
    }
  }, []);

  const setActiveWorkspaceId = useCallback((id: string) => {
    setActiveWorkspaceIdState(id);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("mizan_workspace_id", id);
    }
  }, []);

  const refreshWorkspaces = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/auth/session", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { user?: SessionUser; workspaces?: WorkspaceRecord[] };
      if (data.user) setCurrentUser(data.user);
      const list = data.workspaces ?? [];
      setWorkspaces(list);
      if (list.length > 0 && !list.some((w) => w.id === activeWorkspaceId)) {
        setActiveWorkspaceIdState(list[0]!.id);
      }
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId]);

  const signOut = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    if (typeof window !== "undefined") {
      window.localStorage.removeItem("mizan_workspace_id");
      window.location.href = "/login";
    }
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedLocale = window.localStorage.getItem("mizan_locale") as PreferredLang | null;
      if (savedLocale === "ar" || savedLocale === "en") {
        setLocaleState(savedLocale);
        document.documentElement.lang = savedLocale;
        document.documentElement.dir = getDirection(savedLocale);
      } else {
        document.documentElement.lang = "ar";
        document.documentElement.dir = "rtl";
      }
      const savedWs = window.localStorage.getItem("mizan_workspace_id");
      if (savedWs) setActiveWorkspaceIdState(savedWs);
    }
    void refreshWorkspaces();
  }, [refreshWorkspaces]);

  const activeWorkspace =
    workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0] ?? null;

  const dir = getDirection(locale);
  const t = useCallback((key: string) => translate(locale, key), [locale]);

  return (
    <WorkspaceContext.Provider
      value={{
        locale,
        dir,
        setLocale,
        t,
        currentUser,
        workspaces,
        activeWorkspace,
        setActiveWorkspaceId,
        refreshWorkspaces,
        signOut,
        loading,
      }}
    >
      <div dir={dir} className="min-h-screen">
        {children}
      </div>
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace must be used within WorkspaceProvider");
  return ctx;
}
