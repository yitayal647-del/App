import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { PublishVideoBodyVisibility } from "@workspace/api-client-react";

const STORAGE_KEY = "you-all.media-preferences.v1";

export type MediaPreferences = {
  autoplayVideos: boolean;
  soundEnabled: boolean;
  defaultVisibility: PublishVideoBodyVisibility;
  allowComments: boolean;
};

const DEFAULT_PREFERENCES: MediaPreferences = {
  autoplayVideos: true,
  soundEnabled: false,
  defaultVisibility: "public",
  allowComments: true,
};

type MediaPreferencesContextValue = {
  preferences: MediaPreferences;
  isReady: boolean;
  storageError: string;
  updatePreferences: (patch: Partial<MediaPreferences>) => Promise<void>;
};

const MediaPreferencesContext = createContext<MediaPreferencesContextValue | null>(null);

function parseSavedPreferences(value: string | null): MediaPreferences {
  if (!value) return DEFAULT_PREFERENCES;
  try {
    const parsed = JSON.parse(value) as Partial<MediaPreferences>;
    return {
      autoplayVideos:
        typeof parsed.autoplayVideos === "boolean"
          ? parsed.autoplayVideos
          : DEFAULT_PREFERENCES.autoplayVideos,
      soundEnabled:
        typeof parsed.soundEnabled === "boolean"
          ? parsed.soundEnabled
          : DEFAULT_PREFERENCES.soundEnabled,
      defaultVisibility:
        parsed.defaultVisibility === "public" ||
        parsed.defaultVisibility === "followers" ||
        parsed.defaultVisibility === "private"
          ? parsed.defaultVisibility
          : DEFAULT_PREFERENCES.defaultVisibility,
      allowComments:
        typeof parsed.allowComments === "boolean"
          ? parsed.allowComments
          : DEFAULT_PREFERENCES.allowComments,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function MediaPreferencesProvider({ children }: React.PropsWithChildren) {
  const [preferences, setPreferences] = useState(DEFAULT_PREFERENCES);
  const [isReady, setIsReady] = useState(false);
  const [storageError, setStorageError] = useState("");
  const preferencesRef = useRef(preferences);
  const writeQueue = useRef(Promise.resolve());

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        if (!active) return;
        const loaded = parseSavedPreferences(saved);
        preferencesRef.current = loaded;
        setPreferences(loaded);
      })
      .catch(() => {
        if (active) {
          setStorageError("Saved feed preferences could not be read from this device.");
        }
      })
      .finally(() => {
        if (active) setIsReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const updatePreferences = useCallback(
    async (patch: Partial<MediaPreferences>) => {
      if (!isReady) throw new Error("Feed preferences are still loading.");
      const previous = preferencesRef.current;
      const next = { ...previous, ...patch };
      preferencesRef.current = next;
      setPreferences(next);
      setStorageError("");

      const write = writeQueue.current.then(() =>
        AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)),
      );
      writeQueue.current = write.catch(() => undefined);
      try {
        await write;
      } catch {
        if (preferencesRef.current === next) {
          preferencesRef.current = previous;
          setPreferences(previous);
        }
        const message = "This preference could not be saved on this device.";
        setStorageError(message);
        throw new Error(message);
      }
    },
    [isReady],
  );

  return (
    <MediaPreferencesContext.Provider
      value={{ preferences, isReady, storageError, updatePreferences }}
    >
      {children}
    </MediaPreferencesContext.Provider>
  );
}

export function useMediaPreferences() {
  const value = useContext(MediaPreferencesContext);
  if (!value) {
    throw new Error("useMediaPreferences must be used within MediaPreferencesProvider.");
  }
  return value;
}
