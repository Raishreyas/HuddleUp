"use client";

import { useState } from "react";
import { useMediaDeviceSelect } from "@livekit/components-react";
import { Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getDevicePrefs, saveDevicePrefs } from "@/lib/device-prefs";

interface DeviceSettingsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  roomId: string;
}

export function DeviceSettingsModal({
  open,
  onOpenChange,
  roomId,
}: DeviceSettingsModalProps) {
  const mic = useMediaDeviceSelect({ kind: "audioinput" });
  const cam = useMediaDeviceSelect({ kind: "videoinput" });
  const speaker = useMediaDeviceSelect({ kind: "audiooutput" });
  const [switchError, setSwitchError] = useState<string | null>(null);

  const handleMicChange = async (nextId: string) => {
    setSwitchError(null);
    try {
      await mic.setActiveMediaDevice(nextId);
      saveDevicePrefs(roomId, {
        ...getDevicePrefs(roomId),
        audioDeviceId: nextId,
      });
    } catch (error) {
      console.error("Failed to switch microphone:", error);
      setSwitchError("Could not switch microphone. Please try again.");
    }
  };

  const handleCamChange = async (nextId: string) => {
    setSwitchError(null);
    try {
      await cam.setActiveMediaDevice(nextId);
      saveDevicePrefs(roomId, {
        ...getDevicePrefs(roomId),
        videoDeviceId: nextId,
      });
    } catch (error) {
      console.error("Failed to switch camera:", error);
      setSwitchError("Could not switch camera. Please try again.");
    }
  };

  const handleSpeakerChange = async (nextId: string) => {
    setSwitchError(null);
    try {
      await speaker.setActiveMediaDevice(nextId);
    } catch (error) {
      console.error("Failed to switch speaker:", error);
      setSwitchError("Could not switch speaker. Please try again.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-slate-900 border-slate-800 text-slate-100 max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-bold">
            <Settings className="h-5 w-5 text-blue-500" /> Device Settings
          </DialogTitle>
          <DialogDescription className="text-slate-400">
            Switch your active microphone, camera, or speaker during the call.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <label
              htmlFor="device-settings-mic"
              className="block text-xs font-medium text-slate-300"
            >
              Microphone
            </label>
            <select
              id="device-settings-mic"
              aria-label="Microphone"
              value={mic.activeDeviceId}
              onChange={(e) => void handleMicChange(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
            >
              {mic.devices.length === 0 ? (
                <option value="">No microphones detected</option>
              ) : (
                mic.devices.map((device, index) => (
                  <option key={device.deviceId || `mic-${index}`} value={device.deviceId}>
                    {device.label || `Microphone ${index + 1}`}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="device-settings-cam"
              className="block text-xs font-medium text-slate-300"
            >
              Camera
            </label>
            <select
              id="device-settings-cam"
              aria-label="Camera"
              value={cam.activeDeviceId}
              onChange={(e) => void handleCamChange(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
            >
              {cam.devices.length === 0 ? (
                <option value="">No cameras detected</option>
              ) : (
                cam.devices.map((device, index) => (
                  <option key={device.deviceId || `cam-${index}`} value={device.deviceId}>
                    {device.label || `Camera ${index + 1}`}
                  </option>
                ))
              )}
            </select>
          </div>

          {speaker.devices.length > 0 && (
            <div className="space-y-1.5">
              <label
                htmlFor="device-settings-speaker"
                className="block text-xs font-medium text-slate-300"
              >
                Speaker
              </label>
              <select
                id="device-settings-speaker"
                aria-label="Speaker"
                value={speaker.activeDeviceId}
                onChange={(e) => void handleSpeakerChange(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
              >
                {speaker.devices.map((device, index) => (
                  <option
                    key={device.deviceId || `speaker-${index}`}
                    value={device.deviceId}
                  >
                    {device.label || `Speaker ${index + 1}`}
                  </option>
                ))}
              </select>
            </div>
          )}

          {switchError && (
            <p role="alert" className="text-xs text-red-400">
              {switchError}
            </p>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            onClick={() => onOpenChange(false)}
            className="w-full bg-blue-600 hover:bg-blue-500"
          >
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
