import * as LocalAuthentication from "expo-local-authentication";

export interface BiometricAuthResult {
  authenticated: boolean;
  hardwareSupported: boolean;
  error?: string;
}

/**
 * Optional Fingerprint / FaceID lock protecting financial statements and cash balances.
 */
export async function authenticateWithBiometrics(promptMessage = "Unlock Mizan AI Ledger"): Promise<BiometricAuthResult> {
  const hasHardware = await LocalAuthentication.hasHardwareAsync();
  const isEnrolled = await LocalAuthentication.isEnrolledAsync();

  if (!hasHardware || !isEnrolled) {
    return { authenticated: true, hardwareSupported: false };
  }

  const res = await LocalAuthentication.authenticateAsync({
    promptMessage,
    fallbackLabel: "Use Device Passcode",
    cancelLabel: "Cancel",
    disableDeviceFallback: false,
  });

  return {
    authenticated: res.success,
    hardwareSupported: true,
    error: res.success ? undefined : res.error,
  };
}
