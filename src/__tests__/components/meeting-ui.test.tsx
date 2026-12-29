import type { TrackReferenceOrPlaceholder } from "@livekit/components-react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@livekit/components-react", () => ({
  VideoTrack: ({ trackRef }: { trackRef: TrackReferenceOrPlaceholder }) => (
    <div
      data-testid="video-track"
      data-identity={trackRef.participant.identity}
    />
  ),
  isTrackReference: (track: TrackReferenceOrPlaceholder | undefined) =>
    Boolean(track && "publication" in track && track.publication),
}));

import { ControlBar } from "@/components/meeting/ControlBar";
import { VideoGrid } from "@/components/meeting/VideoGrid";

function makePlaceholderTrack(
  identity: string,
  name: string,
  isMicrophoneEnabled = true
): TrackReferenceOrPlaceholder {
  return {
    participant: {
      identity,
      name,
      isMicrophoneEnabled,
    },
    source: "camera",
  } as unknown as TrackReferenceOrPlaceholder;
}

function makeLiveTrack(
  identity: string,
  name: string,
  isMicrophoneEnabled = true
): TrackReferenceOrPlaceholder {
  return {
    participant: {
      identity,
      name,
      isMicrophoneEnabled,
    },
    publication: {
      trackSid: `track-${identity}`,
    },
    source: "camera",
  } as unknown as TrackReferenceOrPlaceholder;
}

describe("VideoGrid", () => {
  it("renders alone state with CameraOffTile initials when selfTrack is a placeholder", () => {
    const selfTrack = makePlaceholderTrack("local-1", "Jane Doe");

    render(
      <VideoGrid
        cameraTracks={[selfTrack]}
        screenShareTracks={[]}
        localIdentity="local-1"
        userName="Jane Doe"
      />
    );

    expect(screen.getByText("You are the only one here")).toBeInTheDocument();
    expect(screen.getByText("JD")).toBeInTheDocument();
    expect(screen.getByText("Jane Doe (Self)")).toBeInTheDocument();
    expect(screen.queryByTestId("video-track")).not.toBeInTheDocument();
  });

  it("renders VideoTrack for live tracks, CameraOffTile initials for camera-off remote tracks, and PiP self-view", () => {
    const selfTrack = makePlaceholderTrack("local-1", "Jane Doe");
    const liveRemote = makeLiveTrack("remote-1", "Bob Smith");
    const offRemote = makePlaceholderTrack("remote-2", "Alice Brown", false);

    render(
      <VideoGrid
        cameraTracks={[selfTrack, liveRemote, offRemote]}
        screenShareTracks={[]}
        localIdentity="local-1"
        userName="Jane Doe"
      />
    );

    const videoTracks = screen.getAllByTestId("video-track");
    expect(videoTracks).toHaveLength(1);
    expect(videoTracks[0]).toHaveAttribute("data-identity", "remote-1");

    expect(screen.getByText("AB")).toBeInTheDocument();
    expect(screen.getByText("Alice Brown")).toBeInTheDocument();
    expect(screen.getByText("Bob Smith")).toBeInTheDocument();
    expect(screen.getByText("Jane Doe (Self)")).toBeInTheDocument();
    expect(screen.getByText("JD")).toBeInTheDocument();
  });

  it("renders CameraOffTile initials when a published camera track is muted (camera toggled off after being on)", () => {
    const selfTrack = {
      participant: {
        identity: "local-1",
        name: "Jane Doe",
        isMicrophoneEnabled: true,
        isCameraEnabled: false,
      },
      publication: {
        trackSid: "track-local-1",
        isMuted: true,
      },
      source: "camera",
    } as unknown as TrackReferenceOrPlaceholder;

    const mutedRemote = {
      participant: {
        identity: "remote-1",
        name: "Sam Wilson",
        isMicrophoneEnabled: true,
        isCameraEnabled: false,
      },
      publication: {
        trackSid: "track-remote-1",
        isMuted: true,
      },
      source: "camera",
    } as unknown as TrackReferenceOrPlaceholder;

    render(
      <VideoGrid
        cameraTracks={[selfTrack, mutedRemote]}
        screenShareTracks={[]}
        localIdentity="local-1"
        userName="Jane Doe"
      />
    );

    expect(screen.queryByTestId("video-track")).not.toBeInTheDocument();
    expect(screen.getByText("SW")).toBeInTheDocument();
    expect(screen.getByText("JD")).toBeInTheDocument();
  });
});

describe("ControlBar", () => {
  function createDefaultProps() {
    return {
      isAudioEnabled: true,
      isVideoEnabled: true,
      isScreenSharing: false,
      chatOpen: false,
      unreadCount: 0,
      isHost: false,
      lobbyOpen: false,
      lobbyCount: 0,
      isRecording: false,
      recordingLoading: false,
      onToggleAudio: vi.fn(),
      onToggleVideo: vi.fn(),
      onToggleScreenShare: vi.fn(),
      onToggleChat: vi.fn(),
      onOpenBreakoutModal: vi.fn(),
      onToggleLobby: vi.fn(),
      onToggleRecording: vi.fn(),
      onLeaveMeeting: vi.fn(),
    };
  }

  it("hides host-only controls when isHost is false and renders core controls", () => {
    const props = createDefaultProps();
    render(<ControlBar {...props} />);

    expect(screen.getAllByRole("button")).toHaveLength(5);
    expect(screen.getByRole("button", { name: /leave/i })).toBeInTheDocument();
    expect(screen.queryByTitle("Breakout Rooms")).not.toBeInTheDocument();
    expect(screen.queryByTitle("Lobby Queue")).not.toBeInTheDocument();
    expect(screen.queryByTitle("Start Recording")).not.toBeInTheDocument();
    expect(screen.queryByTitle("Stop Recording")).not.toBeInTheDocument();
  });

  it("renders host-only controls, lobbyCount badge, unreadCount badge, and Stop Recording state when isHost is true", () => {
    const props = {
      ...createDefaultProps(),
      isHost: true,
      lobbyCount: 3,
      unreadCount: 2,
      chatOpen: false,
      isRecording: true,
    };
    render(<ControlBar {...props} />);

    expect(screen.getAllByRole("button")).toHaveLength(8);
    expect(screen.getByTitle("Breakout Rooms")).toBeInTheDocument();
    expect(screen.getByTitle("Lobby Queue")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();
    expect(screen.getByTitle("Stop Recording")).toBeInTheDocument();
  });

  it("invokes respective handler callbacks when buttons are clicked", () => {
    const props = {
      ...createDefaultProps(),
      isHost: true,
    };
    render(<ControlBar {...props} />);

    const buttons = screen.getAllByRole("button");
    fireEvent.click(buttons[0]);
    fireEvent.click(buttons[1]);
    fireEvent.click(buttons[2]);
    fireEvent.click(buttons[3]);
    fireEvent.click(screen.getByTitle("Breakout Rooms"));
    fireEvent.click(screen.getByTitle("Lobby Queue"));
    fireEvent.click(screen.getByTitle("Start Recording"));
    fireEvent.click(screen.getByRole("button", { name: /leave/i }));

    expect(props.onToggleAudio).toHaveBeenCalledTimes(1);
    expect(props.onToggleVideo).toHaveBeenCalledTimes(1);
    expect(props.onToggleScreenShare).toHaveBeenCalledTimes(1);
    expect(props.onToggleChat).toHaveBeenCalledTimes(1);
    expect(props.onOpenBreakoutModal).toHaveBeenCalledTimes(1);
    expect(props.onToggleLobby).toHaveBeenCalledTimes(1);
    expect(props.onToggleRecording).toHaveBeenCalledTimes(1);
    expect(props.onLeaveMeeting).toHaveBeenCalledTimes(1);
  });
});
