// Public runtime configuration. EXPO_PUBLIC_* values are inlined by Metro at
// bundle time from .env / .env.local; restart Metro with --clear after edits.

import Constants from "expo-constants";
import * as Device from "expo-device";

const trimmed = (value: string | undefined): string | undefined => {
  const result = value?.trim();
  return result ? result : undefined;
};

export const VIBEUPDATE_APP_ID = trimmed(
  process.env.EXPO_PUBLIC_VIBEUPDATE_APP_ID,
);

export const FEATURAMA_API_KEY = trimmed(
  process.env.EXPO_PUBLIC_FEATURAMA_API_KEY,
);
export const FEATURAMA_BASE_URL = "https://newapi.featurama.app";
export const isFeaturamaConfigured = FEATURAMA_API_KEY !== undefined;

/**
 * OpenPanel project of this build. Development builds and every simulator or
 * emulator report to "abiapp-app-qa", so real usage stays clean.
 */
const isQa = __DEV__ || !Device.isDevice;
export const OPENPANEL_API_URL = "https://openpanel.vibelabs.to/api";
export const OPENPANEL_CLIENT_ID = trimmed(
  isQa
    ? process.env.EXPO_PUBLIC_OPENPANEL_CLIENT_ID_QA
    : process.env.EXPO_PUBLIC_OPENPANEL_CLIENT_ID,
);
/** Allowed origin of the project; the app sends no secret. */
export const OPENPANEL_ORIGIN = `https://abiapp-app${isQa ? "-qa" : ""}.openpanel.vibelabs.to`;

/** True when the Firebase service files were present at prebuild time. */
export const isFirebaseConfigured =
  Constants.expoConfig?.extra?.firebaseConfigured === true;

export const DATABASE_NAME = "abiapp.db";
