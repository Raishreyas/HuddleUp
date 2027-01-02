"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, MicOff, Video, VideoOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  type DevicePreferences,
  getDevicePrefs,
  saveDevicePrefs,
} from "@/lib/device-prefs";

interface PreJoinPreviewProps {
  roomId: string;
  userName?: string;
}

function getInitials(name?: string): string {
  const trimmed = (name || "Guest").trim();
  if (!trimmed) return "G";
  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

export function PreJoinPreview({ roomId, userName }: PreJoinPreviewProps) {
  const [prefs, setPrefs] = useState<DevicePreferences>(() =>
    getDevicePrefs(roomId)
  );
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([]);
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [permissionError, setPermissionError] = useState<string | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const updatePrefs = useCallback(
    (updater: (prev: DevicePreferences) => DevicePreferences) => {
      setPrefs((prev) => {
        const next = updater(prev);
        saveDevicePrefs(roomId, next);
        return next;
      });
    },
    [roomId]
  );

  useEffect(() => {
    let cancelled = false;

    const loadMedia = async () => {
      stopStream();

      const mediaDevices =
        typeof navigator !== "undefined" ? navigator.mediaDevices : undefined;

      if (!mediaDevices?.getUserMedia) {
        if (!cancelled && mediaDevices?.enumerateDevices) {
          try {
            const devices = await mediaDevices.enumerateDevices();
            if (!cancelled) {
              setAudioDevices(
                devices.filter((d) => d.kind === "audioinput")
              );
              setVideoDevices(
                devices.filter((d) => d.kind === "videoinput")
              );
            }
          } catch {
            // Ignore enumerateDevices errors when getUserMedia is unavailable
          }
        }
        return;
      }

      if (!prefs.videoEnabled && !prefs.audioEnabled) {
        if (mediaDevices.enumerateDevices) {
          try {
            const devices = await mediaDevices.enumerateDevices();
            if (!cancelled) {
              setAudioDevices(
                devices.filter((d) => d.kind === "audioinput")
              );
              setVideoDevices(
                devices.filter((d) => d.kind === "videoinput")
              );
            }
          } catch {
            // Ignore enumerateDevices errors
          }
        }
        return;
      }

      try {
        const stream = await mediaDevices.getUserMedia({
          video: prefs.videoEnabled
            ? prefs.videoDeviceId
              ? { deviceId: { exact: prefs.videoDeviceId } }
              : true
            : false,
          audio: prefs.audioEnabled
            ? prefs.audioDeviceId
              ? { deviceId: { exact: prefs.audioDeviceId } }
              : true
            : false,
        });

        if (cancelled) {
          for (const track of stream.getTracks()) {
            track.stop();
          }
          return;
        }

        streamRef.current = stream;
        if (videoRef.current && prefs.videoEnabled) {
          videoRef.current.srcObject = stream;
        }
        setPermissionError(null);

        if (mediaDevices.enumerateDevices) {
          const devices = await mediaDevices.enumerateDevices();
          if (!cancelled) {
            setAudioDevices(devices.filter((d) => d.kind === "audioinput"));
            setVideoDevices(devices.filter((d) => d.kind === "videoinput"));
          }
        }
      } catch {
        if (!cancelled) {
          stopStream();
          setPermissionError(
            "Camera/microphone permission blocked — you can still join muted."
          );
        }
      }
    };

    void loadMedia();

    return () => {
      cancelled = true;
      stopStream();
    };
  }, [
    prefs.videoEnabled,
    prefs.videoDeviceId,
    prefs.audioEnabled,
    prefs.audioDeviceId,
    stopStream,
  ]);

  const handleToggleAudio = () => {
    updatePrefs((prev) => ({
      ...prev,
      audioEnabled: !prev.audioEnabled,
    }));
  };

  const handleToggleVideo = () => {
    if (prefs.videoEnabled) {
      stopStream();
    }
    updatePrefs((prev) => ({
      ...prev,
      videoEnabled: !prev.videoEnabled,
    }));
  };

  const handleAudioDeviceChange = (deviceId: string) => {
    updatePrefs((prev) => ({
      ...prev,
      audioDeviceId: deviceId || undefined,
    }));
  };

  const handleVideoDeviceChange = (deviceId: string) => {
    updatePrefs((prev) => ({
      ...prev,
      videoDeviceId: deviceId || undefined,
    }));
  };

  const showVideo = prefs.videoEnabled && !permissionError;

  return (
    <div className="w-full space-y-4 text-left">
      <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 flex items-center justify-center">
        {showVideo ? (
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            className="w-full h-full object-cover scale-x-[-1]"
          />
        ) : (
          <div className="flex flex-col items-center justify-center gap-3 p-4 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-slate-800 text-lg font-semibold text-slate-100">
              {getInitials(userName)}
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <VideoOff className="h-3.5 w-3.5 text-slate-500" />
              <span>{permissionError ?? "Camera is off"}</span>
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center justify-center gap-3">
        <Button
          type="button"
          variant={prefs.audioEnabled ? "secondary" : "destructive"}
          size="sm"
          aria-label={
            prefs.audioEnabled ? "Mute microphone" : "Unmute microphone"
          }
          onClick={handleToggleAudio}
          className="flex items-center gap-2"
        >
          {prefs.audioEnabled ? (
            <>
              <Mic className="h-4 w-4" />
              <span>Mic on</span>
            </>
          ) : (
            <>
              <MicOff className="h-4 w-4" />
              <span>Mic off</span>
            </>
          )}
        </Button>

        <Button
          type="button"
          variant={prefs.videoEnabled ? "secondary" : "destructive"}
          size="sm"
          aria-label={
            prefs.videoEnabled ? "Turn off camera" : "Turn on camera"
          }
          onClick={handleToggleVideo}
          className="flex items-center gap-2"
        >
          {prefs.videoEnabled ? (
            <>
              <Video className="h-4 w-4" />
              <span>Cam on</span>
            </>
          ) : (
            <>
              <VideoOff className="h-4 w-4" />
              <span>Cam off</span>
            </>
          )}
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-xs text-slate-400">
          <span>Microphone</span>
          <select
            aria-label="Microphone"
            value={prefs.audioDeviceId ?? ""}
            onChange={(e) => handleAudioDeviceChange(e.target.value)}
            className="h-9 rounded-lg border border-slate-800 bg-slate-950 px-2.5 text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {audioDevices.length === 0 ? (
              <option value="">Default Microphone</option>
            ) : (
              audioDevices.map((device, idx) => (
                <option key={device.deviceId || idx} value={device.deviceId}>
                  {device.label || `Microphone ${idx + 1}`}
                </option>
              ))
            )}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-xs text-slate-400">
          <span>Camera</span>
          <select
            aria-label="Camera"
            value={prefs.videoDeviceId ?? ""}
            onChange={(e) => handleVideoDeviceChange(e.target.value)}
            className="h-9 rounded-lg border border-slate-800 bg-slate-950 px-2.5 text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {videoDevices.length === 0 ? (
              <option value="">Default Camera</option>
            ) : (
              videoDevices.map((device, idx) => (
                <option key={device.deviceId || idx} value={device.deviceId}>
                  {device.label || `Camera ${idx + 1}`}
                </option>
              ))
            )}
          </select>
        </label>
      </div>
    </div>
  );
}
