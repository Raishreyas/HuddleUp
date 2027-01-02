import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockUseMediaDeviceSelect } = vi.hoisted(() => ({
  mockUseMediaDeviceSelect: vi.fn(),
}));

vi.mock("@livekit/components-react", () => ({
  useMediaDeviceSelect: mockUseMediaDeviceSelect,
}));

import { DeviceSettingsModal } from "@/components/meeting/DeviceSettingsModal";
import { PreJoinPreview } from "@/components/PreJoinPreview";
import { getDevicePrefs, saveDevicePrefs } from "@/lib/device-prefs";

function createMockStream() {
  const videoTrack = { kind: "video", stop: vi.fn() };
  const audioTrack = { kind: "audio", stop: vi.fn() };
  const tracks = [audioTrack, videoTrack];

  const stream = {
    getTracks: () => tracks,
    getVideoTracks: () => [videoTrack],
    getAudioTracks: () => [audioTrack],
  } as unknown as MediaStream;

  return { stream, videoTrack, audioTrack };
}

describe("device-prefs", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it("returns default preferences when sessionStorage is empty or invalid JSON", () => {
    expect(getDevicePrefs("room-1")).toEqual({
      audioEnabled: true,
      videoEnabled: true,
    });

    window.sessionStorage.setItem("wemeet:device-prefs:room-1", "{bad-json");
    expect(getDevicePrefs("room-1")).toEqual({
      audioEnabled: true,
      videoEnabled: true,
    });
  });

  it("roundtrips preferences per roomId", () => {
    saveDevicePrefs("room-a", {
      audioEnabled: false,
      videoEnabled: true,
      audioDeviceId: "mic-2",
      videoDeviceId: "cam-2",
    });
    saveDevicePrefs("room-b", {
      audioEnabled: true,
      videoEnabled: false,
    });

    expect(getDevicePrefs("room-a")).toEqual({
      audioEnabled: false,
      videoEnabled: true,
      audioDeviceId: "mic-2",
      videoDeviceId: "cam-2",
    });
    expect(getDevicePrefs("room-b")).toEqual({
      audioEnabled: true,
      videoEnabled: false,
    });
  });
});

describe("PreJoinPreview", () => {
  const originalMediaDevices = navigator.mediaDevices;

  beforeEach(() => {
    window.sessionStorage.clear();
  });

  afterEach(() => {
    Object.defineProperty(navigator, "mediaDevices", {
      value: originalMediaDevices,
      configurable: true,
    });
    vi.restoreAllMocks();
  });

  it("requests getUserMedia and enumerateDevices, renders toggles and device options", async () => {
    const { stream } = createMockStream();
    const getUserMedia = vi.fn().mockResolvedValue(stream);
    const enumerateDevices = vi.fn().mockResolvedValue([
      {
        deviceId: "mic-1",
        kind: "audioinput",
        label: "Built-in Mic",
        groupId: "g1",
      },
      {
        deviceId: "mic-2",
        kind: "audioinput",
        label: "USB Headset",
        groupId: "g2",
      },
      {
        deviceId: "cam-1",
        kind: "videoinput",
        label: "FaceTime Camera",
        groupId: "g3",
      },
      {
        deviceId: "cam-2",
        kind: "videoinput",
        label: "External Webcam",
        groupId: "g4",
      },
    ]);

    Object.defineProperty(navigator, "mediaDevices", {
      value: { getUserMedia, enumerateDevices },
      configurable: true,
    });

    render(<PreJoinPreview roomId="room-123" userName="Alice Smith" />);

    await waitFor(() => {
      expect(getUserMedia).toHaveBeenCalledWith({
        video: true,
        audio: true,
      });
    });

    expect(
      screen.getByRole("button", { name: "Mute microphone" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Turn off camera" })
    ).toBeInTheDocument();

    const micSelect = screen.getByLabelText("Microphone");
    const camSelect = screen.getByLabelText("Camera");

    await waitFor(() => {
      expect(micSelect).toHaveTextContent("USB Headset");
      expect(camSelect).toHaveTextContent("External Webcam");
    });
  });

  it("persists toggles and device selection to sessionStorage", async () => {
    const { stream } = createMockStream();
    const getUserMedia = vi.fn().mockResolvedValue(stream);
    const enumerateDevices = vi.fn().mockResolvedValue([
      {
        deviceId: "mic-1",
        kind: "audioinput",
        label: "Built-in Mic",
        groupId: "g1",
      },
      {
        deviceId: "mic-2",
        kind: "audioinput",
        label: "USB Headset",
        groupId: "g2",
      },
      {
        deviceId: "cam-1",
        kind: "videoinput",
        label: "FaceTime Camera",
        groupId: "g3",
      },
      {
        deviceId: "cam-2",
        kind: "videoinput",
        label: "External Webcam",
        groupId: "g4",
      },
    ]);

    Object.defineProperty(navigator, "mediaDevices", {
      value: { getUserMedia, enumerateDevices },
      configurable: true,
    });

    render(<PreJoinPreview roomId="room-persist" userName="Alice Smith" />);

    const micSelect = screen.getByLabelText("Microphone");
    const camSelect = screen.getByLabelText("Camera");

    await waitFor(() => {
      expect(micSelect).toHaveTextContent("USB Headset");
    });

    fireEvent.change(micSelect, { target: { value: "mic-2" } });
    fireEvent.change(camSelect, { target: { value: "cam-2" } });
    fireEvent.click(screen.getByRole("button", { name: "Mute microphone" }));
    fireEvent.click(screen.getByRole("button", { name: "Turn off camera" }));

    expect(getDevicePrefs("room-persist")).toEqual({
      audioEnabled: false,
      videoEnabled: false,
      audioDeviceId: "mic-2",
      videoDeviceId: "cam-2",
    });
  });

  it("stops all MediaStreamTracks when camera is toggled off and on unmount", async () => {
    const first = createMockStream();
    const second = createMockStream();
    const getUserMedia = vi
      .fn()
      .mockResolvedValueOnce(first.stream)
      .mockResolvedValueOnce(second.stream);
    const enumerateDevices = vi.fn().mockResolvedValue([]);

    Object.defineProperty(navigator, "mediaDevices", {
      value: { getUserMedia, enumerateDevices },
      configurable: true,
    });

    const { unmount } = render(
      <PreJoinPreview roomId="room-stop" userName="Bob" />
    );

    await waitFor(() => {
      expect(getUserMedia).toHaveBeenCalledTimes(1);
    });

    fireEvent.click(screen.getByRole("button", { name: "Turn off camera" }));

    expect(first.videoTrack.stop).toHaveBeenCalled();
    expect(first.audioTrack.stop).toHaveBeenCalled();

    unmount();

    await waitFor(() => {
      expect(second.audioTrack.stop).toHaveBeenCalled();
      expect(second.videoTrack.stop).toHaveBeenCalled();
    });
  });

  it("renders graceful fallback message when getUserMedia rejects with NotAllowedError", async () => {
    const err = new DOMException("Permission denied", "NotAllowedError");
    const getUserMedia = vi.fn().mockRejectedValue(err);
    const enumerateDevices = vi.fn().mockResolvedValue([]);

    Object.defineProperty(navigator, "mediaDevices", {
      value: { getUserMedia, enumerateDevices },
      configurable: true,
    });

    render(<PreJoinPreview roomId="room-denied" userName="Jane Doe" />);

    await waitFor(() => {
      expect(
        screen.getByText(/Camera\/microphone permission blocked/i)
      ).toBeInTheDocument();
    });

    expect(screen.getByText("JD")).toBeInTheDocument();
  });
});

describe("DeviceSettingsModal", () => {
  const micSetActive = vi.fn().mockResolvedValue(undefined);
  const camSetActive = vi.fn().mockResolvedValue(undefined);
  const speakerSetActive = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    window.sessionStorage.clear();
    micSetActive.mockClear();
    camSetActive.mockClear();
    speakerSetActive.mockClear();
    mockUseMediaDeviceSelect.mockImplementation(
      ({ kind }: { kind: MediaDeviceKind }) => {
        if (kind === "audioinput") {
          return {
            devices: [
              { deviceId: "mic-1", kind: "audioinput", label: "Built-in Mic", groupId: "g1" },
              { deviceId: "mic-2", kind: "audioinput", label: "USB Headset", groupId: "g2" },
            ] as MediaDeviceInfo[],
            activeDeviceId: "mic-1",
            setActiveMediaDevice: micSetActive,
          };
        }
        if (kind === "videoinput") {
          return {
            devices: [
              { deviceId: "cam-1", kind: "videoinput", label: "FaceTime Camera", groupId: "g3" },
              { deviceId: "cam-2", kind: "videoinput", label: "External Webcam", groupId: "g4" },
            ] as MediaDeviceInfo[],
            activeDeviceId: "cam-1",
            setActiveMediaDevice: camSetActive,
          };
        }
        return {
          devices: [] as MediaDeviceInfo[],
          activeDeviceId: "",
          setActiveMediaDevice: speakerSetActive,
        };
      }
    );
  });

  it("renders microphone and camera options when open", () => {
    render(
      <DeviceSettingsModal
        open={true}
        onOpenChange={vi.fn()}
        roomId="room-modal-1"
      />
    );

    const micSelect = screen.getByLabelText("Microphone");
    const camSelect = screen.getByLabelText("Camera");

    expect(micSelect).toHaveTextContent("Built-in Mic");
    expect(micSelect).toHaveTextContent("USB Headset");
    expect(camSelect).toHaveTextContent("FaceTime Camera");
    expect(camSelect).toHaveTextContent("External Webcam");
    expect(screen.queryByLabelText("Speaker")).not.toBeInTheDocument();
  });

  it("switches active audio/video devices and persists them to sessionStorage", async () => {
    const onOpenChange = vi.fn();
    render(
      <DeviceSettingsModal
        open={true}
        onOpenChange={onOpenChange}
        roomId="room-modal-2"
      />
    );

    fireEvent.change(screen.getByLabelText("Microphone"), {
      target: { value: "mic-2" },
    });
    await waitFor(() => {
      expect(micSetActive).toHaveBeenCalledWith("mic-2");
    });

    fireEvent.change(screen.getByLabelText("Camera"), {
      target: { value: "cam-2" },
    });
    await waitFor(() => {
      expect(camSetActive).toHaveBeenCalledWith("cam-2");
    });

    expect(getDevicePrefs("room-modal-2")).toEqual({
      audioEnabled: true,
      videoEnabled: true,
      audioDeviceId: "mic-2",
      videoDeviceId: "cam-2",
    });

    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("handles setActiveMediaDevice rejection gracefully without crashing", async () => {
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    micSetActive.mockRejectedValueOnce(new Error("Device unavailable"));

    render(
      <DeviceSettingsModal
        open={true}
        onOpenChange={vi.fn()}
        roomId="room-modal-err"
      />
    );

    fireEvent.change(screen.getByLabelText("Microphone"), {
      target: { value: "mic-2" },
    });

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        /Could not switch microphone/i
      );
    });

    consoleErrorSpy.mockRestore();
  });
});
