import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import RecordingActions from "@/components/RecordingActions";

const mockRefresh = vi.fn();
const mockToast = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: mockRefresh,
  }),
}));

vi.mock("@/components/ui/use-toast", () => ({
  useToast: () => ({
    toast: mockToast,
  }),
}));

describe("RecordingActions", () => {
  const mockFetch = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", mockFetch);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("opens playback modal, fetches presigned URL, and renders video element", async () => {
    const presignedUrl = "https://r2.example.com/recordings/rec-1.mp4?sig=abc";
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ url: presignedUrl }),
    });

    render(<RecordingActions recordingId="rec-1" roomName="Team Standup" />);

    fireEvent.click(
      screen.getByRole("button", { name: "Play recording for Team Standup" })
    );

    expect(mockFetch).toHaveBeenCalledWith(
      "/api/recordings/rec-1/url?mode=json"
    );

    await waitFor(() => {
      const video = document.querySelector("video");
      expect(video).not.toBeNull();
      expect(video).toHaveAttribute("src", presignedUrl);
    });
  });

  it("displays error message and does not render video when URL fetch fails", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({ error: "Forbidden" }),
    });

    render(<RecordingActions recordingId="rec-1" roomName="Team Standup" />);

    fireEvent.click(
      screen.getByRole("button", { name: "Play recording for Team Standup" })
    );

    await waitFor(() => {
      expect(screen.getByText("Forbidden")).toBeInTheDocument();
    });

    expect(document.querySelector("video")).toBeNull();
  });

  it("opens delete confirmation, calls DELETE endpoint, shows toast, and refreshes router", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ deleted: true, id: "rec-1" }),
    });

    render(<RecordingActions recordingId="rec-1" roomName="Team Standup" />);

    fireEvent.click(
      screen.getByRole("button", { name: "Delete recording for Team Standup" })
    );

    const confirmButton = await screen.findByRole("button", {
      name: "Confirm Delete",
    });
    fireEvent.click(confirmButton);

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith("/api/recordings/rec-1", {
        method: "DELETE",
      });
      expect(mockToast).toHaveBeenCalledWith({
        title: "Recording deleted",
        description: "Removed recording for Team Standup.",
      });
      expect(mockRefresh).toHaveBeenCalled();
    });
  });
});
