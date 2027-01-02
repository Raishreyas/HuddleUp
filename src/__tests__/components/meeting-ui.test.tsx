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
import { LobbySidebar } from "@/components/meeting/LobbySidebar";
import { ParticipantsSidebar } from "@/components/meeting/ParticipantsSidebar";
import { REACTION_EMOJIS } from "@/components/meeting/types";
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

  it("renders raised-hand badges on alone self-view, remote tile, and PiP self-view when raisedHands includes those identities", () => {
    const selfTrack = makePlaceholderTrack("local-1", "Jane Doe");

    const { rerender } = render(
      <VideoGrid
        cameraTracks={[selfTrack]}
        screenShareTracks={[]}
        localIdentity="local-1"
        userName="Jane Doe"
        raisedHands={new Set(["local-1"])}
      />
    );

    expect(screen.getAllByLabelText("Hand raised")).toHaveLength(1);

    const remoteTrack = makePlaceholderTrack("remote-1", "Bob Smith");
    rerender(
      <VideoGrid
        cameraTracks={[selfTrack, remoteTrack]}
        screenShareTracks={[]}
        localIdentity="local-1"
        userName="Jane Doe"
        raisedHands={new Set(["local-1", "remote-1"])}
      />
    );

    expect(screen.getAllByLabelText("Hand raised")).toHaveLength(2);
  });

  it("renders floating reaction overlay pills when floatingReactions is passed", () => {
    const selfTrack = makePlaceholderTrack("local-1", "Jane Doe");

    render(
      <VideoGrid
        cameraTracks={[selfTrack]}
        screenShareTracks={[]}
        localIdentity="local-1"
        userName="Jane Doe"
        floatingReactions={[
          { id: "r-1", senderName: "Bob Smith", emoji: "👍" },
          { id: "r-2", senderName: "Alice Brown", emoji: "🎉" },
        ]}
      />
    );

    expect(screen.getByText("👍")).toBeInTheDocument();
    expect(screen.getByText("Bob Smith")).toBeInTheDocument();
    expect(screen.getByText("🎉")).toBeInTheDocument();
    expect(screen.getByText("Alice Brown")).toBeInTheDocument();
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
      participantsOpen: false,
      participantCount: 1,
      pollsOpen: false,
      activePollCount: 0,
      isHost: false,
      lobbyOpen: false,
      lobbyCount: 0,
      isRecording: false,
      recordingLoading: false,
      isHandRaised: false,
      raisedHandCount: 0,
      onToggleAudio: vi.fn(),
      onToggleVideo: vi.fn(),
      onToggleScreenShare: vi.fn(),
      onToggleChat: vi.fn(),
      onToggleParticipants: vi.fn(),
      onTogglePolls: vi.fn(),
      onOpenBreakoutModal: vi.fn(),
      onToggleLobby: vi.fn(),
      onToggleRecording: vi.fn(),
      onToggleHandRaise: vi.fn(),
      onSendReaction: vi.fn(),
      onOpenDeviceSettings: vi.fn(),
      onLeaveMeeting: vi.fn(),
    };
  }

  it("hides host-only controls when isHost is false and renders core controls", () => {
    const props = createDefaultProps();
    render(<ControlBar {...props} />);

    expect(screen.getAllByRole("button")).toHaveLength(10);
    expect(
      screen.getByRole("button", { name: "Device settings" })
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /leave/i })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Participants" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Toggle polls" })
    ).toBeInTheDocument();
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

    expect(screen.getAllByRole("button")).toHaveLength(13);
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

    fireEvent.click(screen.getByRole("button", { name: "Mute microphone" }));
    fireEvent.click(screen.getByRole("button", { name: "Turn off camera" }));
    fireEvent.click(screen.getByRole("button", { name: "Share screen" }));
    fireEvent.click(screen.getByRole("button", { name: "Toggle chat" }));
    fireEvent.click(screen.getByRole("button", { name: "Participants" }));
    fireEvent.click(screen.getByRole("button", { name: "Toggle polls" }));
    fireEvent.click(screen.getByRole("button", { name: "Breakout rooms" }));
    fireEvent.click(screen.getByRole("button", { name: "Lobby queue" }));
    fireEvent.click(screen.getByRole("button", { name: "Start recording" }));
    fireEvent.click(screen.getByRole("button", { name: "Device settings" }));
    fireEvent.click(screen.getByRole("button", { name: "Leave meeting" }));

    expect(props.onToggleAudio).toHaveBeenCalledTimes(1);
    expect(props.onToggleVideo).toHaveBeenCalledTimes(1);
    expect(props.onToggleScreenShare).toHaveBeenCalledTimes(1);
    expect(props.onToggleChat).toHaveBeenCalledTimes(1);
    expect(props.onToggleParticipants).toHaveBeenCalledTimes(1);
    expect(props.onTogglePolls).toHaveBeenCalledTimes(1);
    expect(props.onOpenBreakoutModal).toHaveBeenCalledTimes(1);
    expect(props.onToggleLobby).toHaveBeenCalledTimes(1);
    expect(props.onToggleRecording).toHaveBeenCalledTimes(1);
    expect(props.onOpenDeviceSettings).toHaveBeenCalledTimes(1);
    expect(props.onLeaveMeeting).toHaveBeenCalledTimes(1);
  });

  it("exposes descriptive aria-labels for all controls including toggled states", () => {
    const { rerender } = render(
      <ControlBar {...createDefaultProps()} isHost={true} />
    );

    expect(
      screen.getByRole("button", { name: "Mute microphone" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Turn off camera" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Share screen" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Toggle chat" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Participants" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Toggle polls" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Breakout rooms" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Lobby queue" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Start recording" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Leave meeting" })
    ).toBeInTheDocument();

    rerender(
      <ControlBar
        {...createDefaultProps()}
        isHost={true}
        isAudioEnabled={false}
        isVideoEnabled={false}
        isScreenSharing={true}
        isRecording={true}
      />
    );

    expect(
      screen.getByRole("button", { name: "Unmute microphone" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Turn on camera" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Stop sharing screen" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Stop recording" })
    ).toBeInTheDocument();
  });

  it("opens reaction picker on click, sends selected emoji, and closes picker", () => {
    const props = createDefaultProps();
    render(<ControlBar {...props} />);

    expect(
      screen.queryByRole("menu", { name: "Reaction picker" })
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Send reaction" }));
    expect(
      screen.getByRole("menu", { name: "Reaction picker" })
    ).toBeInTheDocument();

    for (const emoji of REACTION_EMOJIS) {
      expect(
        screen.getByRole("button", { name: `React with ${emoji}` })
      ).toBeInTheDocument();
    }

    fireEvent.click(screen.getByRole("button", { name: "React with 👍" }));
    expect(props.onSendReaction).toHaveBeenCalledWith("👍");
    expect(
      screen.queryByRole("menu", { name: "Reaction picker" })
    ).not.toBeInTheDocument();
  });

  it("toggles hand-raise state and updates aria-label", () => {
    const props = createDefaultProps();
    const { rerender } = render(<ControlBar {...props} />);

    const raiseBtn = screen.getByRole("button", { name: "Raise hand" });
    fireEvent.click(raiseBtn);
    expect(props.onToggleHandRaise).toHaveBeenCalledTimes(1);

    rerender(<ControlBar {...props} isHandRaised={true} />);
    expect(
      screen.getByRole("button", { name: "Lower hand" })
    ).toBeInTheDocument();
  });

  it("renders raisedHandCount indicator when raisedHandCount > 0", () => {
    const props = {
      ...createDefaultProps(),
      raisedHandCount: 2,
    };
    render(<ControlBar {...props} />);

    expect(screen.getByLabelText("2 hands raised")).toHaveTextContent("2");
  });

  it("renders activePollCount badge when pollsOpen is false and activePollCount > 0", () => {
    const props = {
      ...createDefaultProps(),
      pollsOpen: false,
      activePollCount: 4,
    };
    const { rerender } = render(<ControlBar {...props} />);

    expect(screen.getByText("4")).toBeInTheDocument();

    rerender(<ControlBar {...props} pollsOpen={true} />);
    expect(screen.queryByText("4")).not.toBeInTheDocument();
  });
});

describe("ParticipantsSidebar", () => {
  const sampleParticipants = [
    {
      identity: "user-host",
      name: "Alice Host",
      isMicrophoneEnabled: true,
      isCameraEnabled: true,
    },
    {
      identity: "user-guest-1",
      name: "Bob Guest",
      isMicrophoneEnabled: true,
      isCameraEnabled: false,
    },
    {
      identity: "user-guest-2",
      name: "Carol Muted",
      isMicrophoneEnabled: false,
      isCameraEnabled: true,
    },
  ];

  it("renders participant list with names, (You) indicator, and Close participants button", () => {
    const onClose = vi.fn();
    render(
      <ParticipantsSidebar
        participants={sampleParticipants}
        localIdentity="user-host"
        isHost={false}
        onParticipantAction={vi.fn()}
        onClose={onClose}
      />
    );

    expect(screen.getByText("Participants (3)")).toBeInTheDocument();
    expect(screen.getByText("Alice Host")).toBeInTheDocument();
    expect(screen.getByText("(You)")).toBeInTheDocument();
    expect(screen.getByText("Bob Guest")).toBeInTheDocument();
    expect(screen.getByText("Carol Muted")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Close participants" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("hides Mute and Remove buttons when isHost is false", () => {
    render(
      <ParticipantsSidebar
        participants={sampleParticipants}
        localIdentity="user-guest-1"
        isHost={false}
        onParticipantAction={vi.fn()}
        onClose={vi.fn()}
      />
    );

    expect(screen.queryByRole("button", { name: /^Mute / })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^Remove / })
    ).not.toBeInTheDocument();
  });

  it("renders Mute and Remove buttons only for non-local participants when isHost is true and invokes callbacks", () => {
    const onParticipantAction = vi.fn();
    render(
      <ParticipantsSidebar
        participants={sampleParticipants}
        localIdentity="user-host"
        isHost={true}
        onParticipantAction={onParticipantAction}
        onClose={vi.fn()}
      />
    );

    expect(
      screen.queryByRole("button", { name: "Mute Alice Host" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Remove Alice Host" })
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Mute Bob Guest" }));
    expect(onParticipantAction).toHaveBeenCalledWith("user-guest-1", "mute");

    fireEvent.click(screen.getByRole("button", { name: "Remove Bob Guest" }));
    expect(onParticipantAction).toHaveBeenCalledWith("user-guest-1", "remove");
  });

  it("disables Mute button when participant microphone is already off", () => {
    render(
      <ParticipantsSidebar
        participants={sampleParticipants}
        localIdentity="user-host"
        isHost={true}
        onParticipantAction={vi.fn()}
        onClose={vi.fn()}
      />
    );

    expect(
      screen.getByRole("button", { name: "Mute Carol Muted" })
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Remove Carol Muted" })
    ).not.toBeDisabled();
  });

  it("renders raised-hand count summary in header and raised-hand badge only for raised participants", () => {
    render(
      <ParticipantsSidebar
        participants={sampleParticipants}
        localIdentity="user-host"
        isHost={false}
        raisedHands={new Set(["user-guest-1"])}
        onParticipantAction={vi.fn()}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByText("1 raised")).toBeInTheDocument();
    expect(screen.getByLabelText("Bob Guest hand raised")).toBeInTheDocument();
    expect(
      screen.queryByLabelText("Alice Host hand raised")
    ).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText("Carol Muted hand raised")
    ).not.toBeInTheDocument();
  });
});

describe("LobbySidebar", () => {
  it("renders Waiting Room and Lock Room switches with aria-checked and invokes toggle handlers", () => {
    const onToggleLobbyEnabled = vi.fn();
    const onToggleRoomLock = vi.fn();

    render(
      <LobbySidebar
        lobbyRequests={[]}
        onLobbyAction={vi.fn()}
        onClose={vi.fn()}
        lobbyEnabled={true}
        isLocked={false}
        onToggleLobbyEnabled={onToggleLobbyEnabled}
        onToggleRoomLock={onToggleRoomLock}
        onAdmitAll={vi.fn()}
      />
    );

    const waitingRoomSwitch = screen.getByRole("switch", {
      name: "Toggle waiting room",
    });
    const lockRoomSwitch = screen.getByRole("switch", {
      name: "Toggle room lock",
    });

    expect(waitingRoomSwitch).toHaveAttribute("aria-checked", "true");
    expect(lockRoomSwitch).toHaveAttribute("aria-checked", "false");

    fireEvent.click(waitingRoomSwitch);
    fireEvent.click(lockRoomSwitch);

    expect(onToggleLobbyEnabled).toHaveBeenCalledTimes(1);
    expect(onToggleRoomLock).toHaveBeenCalledTimes(1);
  });

  it("hides Admit All when lobbyRequests is empty and renders/invokes Admit All when requests exist", () => {
    const onAdmitAll = vi.fn();

    const { rerender } = render(
      <LobbySidebar
        lobbyRequests={[]}
        onLobbyAction={vi.fn()}
        onClose={vi.fn()}
        onAdmitAll={onAdmitAll}
      />
    );

    expect(
      screen.queryByRole("button", { name: /admit all/i })
    ).not.toBeInTheDocument();

    rerender(
      <LobbySidebar
        lobbyRequests={[
          { userId: "u-1", userName: "Alice" },
          { userId: "u-2", userName: "Bob" },
        ]}
        onLobbyAction={vi.fn()}
        onClose={vi.fn()}
        onAdmitAll={onAdmitAll}
      />
    );

    const admitAllButton = screen.getByRole("button", {
      name: /admit all \(2\)/i,
    });
    expect(admitAllButton).toBeInTheDocument();
    fireEvent.click(admitAllButton);
    expect(onAdmitAll).toHaveBeenCalledTimes(1);
  });
});
