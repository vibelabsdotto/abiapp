// "Deine Noten aus AbiSax": what the old app left on this device and
// whether the student has decided about it. Only the answer is persisted;
// the old database is read again at every start until it is imported.

import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import {
  summarizeLegacy,
  type LegacyRows,
  type LegacySummary,
} from "@services/legacy/abisaxImport";
import {
  deleteLegacyDatabase,
  readLegacyRows,
} from "@services/legacy/abisaxReader";

type Answer = "imported" | "declined";

interface LegacyImportState {
  /** imported: never offered again. declined: only in the settings. */
  answer: Answer | null;
  found: { rows: LegacyRows; summary: LegacySummary } | null;
  /** Reads the old database (app start, before the first screen). */
  load: () => Promise<void>;
  setAnswer: (answer: Answer) => void;
  /** "Alle Daten löschen": the old database goes too. */
  deleteAll: () => void;
}

export const useLegacyImport = create<LegacyImportState>()(
  persist(
    (set, get) => ({
      answer: null,
      found: null,
      load: async () => {
        if (get().answer === "imported") return;
        try {
          const rows = await readLegacyRows();
          const summary = rows ? summarizeLegacy(rows) : null;
          set({ found: rows && summary ? { rows, summary } : null });
        } catch (error) {
          // Unreadable: set up like a new student, the file stays.
          console.warn("[legacy] AbiSax database not readable", error);
        }
      },
      setAnswer: (answer) =>
        set(answer === "imported" ? { answer, found: null } : { answer }),
      deleteAll: () => {
        deleteLegacyDatabase();
        set({ answer: null, found: null });
      },
    }),
    {
      name: "abiapp.legacyImport",
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ answer }) => ({ answer }),
    },
  ),
);
