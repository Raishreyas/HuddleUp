export interface DevicePreferences {
  audioDeviceId?: string;
  videoDeviceId?: string;
  audioEnabled: boolean;
  videoEnabled: boolean;
}

const STORAGE_KEY_PREFIX = "wemeet:device-prefs:";

function getStorageKey(roomId: string): string {
  return `${STORAGE_KEY_PREFIX}${roomId}`;
}

export function getDevicePrefs(roomId: string): DevicePreferences {
  const defaults: DevicePreferences = {
    audioEnabled: true,
    videoEnabled: true,
  };

  if (typeof window === "undefined") {
    return defaults;
  }

  try {
    const raw = window.sessionStorage.getItem(getStorageKey(roomId));
    if (!raw) {
      return defaults;
    }

    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") {
      return defaults;
    }

    const record = parsed as Record<string, unknown>;
    const prefs: DevicePreferences = {
      audioEnabled:
        typeof record.audioEnabled === "boolean"
          ? record.audioEnabled
          : defaults.audioEnabled,
      videoEnabled:
        typeof record.videoEnabled === "boolean"
          ? record.videoEnabled
          : defaults.videoEnabled,
    };

    if (typeof record.audioDeviceId === "string" && record.audioDeviceId.length > 0) {
      prefs.audioDeviceId = record.audioDeviceId;
    }
    if (typeof record.videoDeviceId === "string" && record.videoDeviceId.length > 0) {
      prefs.videoDeviceId = record.videoDeviceId;
    }

    return prefs;
  } catch {
    return defaults;
  }
}

export function saveDevicePrefs(roomId: string, prefs: DevicePreferences): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.sessionStorage.setItem(getStorageKey(roomId), JSON.stringify(prefs));
  } catch {
    // Ignore storage quota / security errors
  }
}
