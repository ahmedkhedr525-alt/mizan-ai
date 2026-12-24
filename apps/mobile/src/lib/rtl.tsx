import React, { createContext, useCallback, useContext, useState } from "react";
import { I18nManager } from "react-native";
import type { PreferredLang } from "@mizan/core";
import { t as translate } from "@mizan/core";

interface MobileAppState {
  locale: PreferredLang;
  isRtl: boolean;
  workspaceId: string;
  biometricLockEnabled: boolean;
  setLocale: (lang: PreferredLang) => void;
  setWorkspaceId: (id: string) => void;
  setBiometricLockEnabled: (enabled: boolean) => void;
  t: (key: string) => string;
}

const MobileContext = createContext<MobileAppState | null>(null);

export function MobileAppProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<PreferredLang>(I18nManager.isRTL ? "ar" : "en");
  const [workspaceId, setWorkspaceId] = useState<string>("ws_sme_workshop_01");
  const [biometricLockEnabled, setBiometricLockEnabled] = useState<boolean>(false);

  const setLocale = useCallback((lang: PreferredLang) => {
    const shouldBeRtl = lang === "ar";
    setLocaleState(lang);
    I18nManager.allowRTL(true);
    if (I18nManager.isRTL !== shouldBeRtl) {
      I18nManager.forceRTL(shouldBeRtl);
    }
  }, []);

  const t = useCallback((key: string) => translate(locale, key), [locale]);

  return (
    <MobileContext.Provider
      value={{
        locale,
        isRtl: locale === "ar",
        workspaceId,
        biometricLockEnabled,
        setLocale,
        setWorkspaceId,
        setBiometricLockEnabled,
        t,
      }}
    >
      {children}
    </MobileContext.Provider>
  );
}

export function useMobileApp(): MobileAppState {
  const ctx = useContext(MobileContext);
  if (!ctx) throw new Error("useMobileApp must be used inside MobileAppProvider");
  return ctx;
}
