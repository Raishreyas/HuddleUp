"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  LiveKitRoom,
  RoomAudioRenderer,
  useLocalParticipant,
  useParticipants,
  useRoomContext,
  useTracks,
} from "@livekit/components-react";
import { RoomEvent, Track } from "livekit-client";
import { Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/use-toast";
import { useMeetingChat } from "@/hooks/useMeetingChat";
import { useRoomStatus } from "@/hooks/useRoomStatus";
import { VideoGrid } from "@/components/meeting/VideoGrid";
import { ControlBar } from "@/components/meeting/ControlBar";
import { ChatSidebar } from "@/components/meeting/ChatSidebar";
import { LobbySidebar } from "@/components/meeting/LobbySidebar";
import { ParticipantsSidebar } from "@/components/meeting/ParticipantsSidebar";
import { BreakoutModal } from "@/components/meeting/BreakoutModal";
import { BroadcastModal } from "@/components/meeting/BroadcastModal";
import type {
  BreakoutRoomConfig,
  BreakoutTokenTarget,
  FloatingReaction,
} from "@/components/meeting/types";

interface MeetingRoomProps {
  roomId: string;
  userId: string;
  userName: string;
  isHost: boolean;
}

export default function MeetingRoom({
  roomId,
  userId,
  userName,
  isHost,
}: MeetingRoomProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [token, setToken] = useState<string | null>(null);
  const [wsUrl, setWsUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const isIntentionalSwitchRef = useRef(false);

  const fetchToken = useCallback(
    async (targetRoomId: string) => {
      try {
        const response = await fetch("/api/livekit/token", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ roomId: targetRoomId }),
        });

        if (!response.ok) {
          throw new Error("Failed to get room token");
        }

        const data = await response.json();
        setToken(data.token);
        setWsUrl(data.wsUrl);
      } catch (error) {
        console.error("Token fetch error:", error);
        isIntentionalSwitchRef.current = false;
        toast({
          title: "Connection Error",
          description: "Could not establish connection credentials.",
          variant: "destructive",
        });
        router.push("/dashboard");
      } finally {
        setLoading(false);
      }
    },
    [router, toast]
  );

  useEffect(() => {
    fetchToken(roomId);
  }, [fetchToken, roomId]);

  const switchRoomToken = useCallback((nextToken: string) => {
    isIntentionalSwitchRef.current = true;
    setToken(nextToken);
  }, []);

  const switchToMainRoom = useCallback(async () => {
    isIntentionalSwitchRef.current = true;
    await fetchToken(roomId);
  }, [fetchToken, roomId]);

  if (loading || !token || !wsUrl) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-slate-950 text-slate-50">
        <Loader2 className="h-10 w-10 text-blue-500 animate-spin mb-4" />
        <p className="text-slate-400">Securing connection to LiveKit Cloud...</p>
      </div>
    );
  }

  return (
    <LiveKitRoom
      key={token}
      token={token}
      serverUrl={wsUrl}
      connect={true}
      video={true}
      audio={true}
      onDisconnected={() => {
        if (isIntentionalSwitchRef.current) {
          isIntentionalSwitchRef.current = false;
          return;
        }
        toast({
          title: "Disconnected",
          description: "You have left the meeting.",
        });
        router.push("/dashboard");
      }}
      className="flex flex-col h-screen w-screen bg-slate-950 text-slate-50 relative overflow-hidden"
    >
      <MeetingLayout
        roomId={roomId}
        isHost={isHost}
        userId={userId}
        userName={userName}
        switchRoomToken={switchRoomToken}
        switchToMainRoom={switchToMainRoom}
      />
      <RoomAudioRenderer />
    </LiveKitRoom>
  );
}

interface MeetingLayoutProps {
  roomId: string;
  isHost: boolean;
  userId: string;
  userName: string;
  switchRoomToken: (nextToken: string) => void;
  switchToMainRoom: () => Promise<void>;
}

function MeetingLayout({
  roomId,
  isHost,
  userId,
  userName,
  switchRoomToken,
  switchToMainRoom,
}: MeetingLayoutProps) {
  const router = useRouter();
  const { toast } = useToast();
  const room = useRoomContext();
  const participants = useParticipants();
  const { localParticipant } = useLocalParticipant();

  const cameraTracks = useTracks([
    { source: Track.Source.Camera, withPlaceholder: true },
  ]);
  const screenShareTracks = useTracks([
    { source: Track.Source.ScreenShare, withPlaceholder: false },
  ]);

  const [chatOpen, setChatOpen] = useState(false);
  const [lobbyOpen, setLobbyOpen] = useState(false);
  const [participantsOpen, setParticipantsOpen] = useState(false);
  const [pendingParticipantAction, setPendingParticipantAction] = useState<
    string | null
  >(null);
  const prevLobbyCountRef = useRef(0);

  const [breakoutModalOpen, setBreakoutModalOpen] = useState(false);
  const [numRooms, setNumRooms] = useState(2);
  const [breakoutRooms, setBreakoutRooms] = useState<BreakoutRoomConfig[]>([
    { name: "Breakout Room 1", participants: [] },
    { name: "Breakout Room 2", participants: [] },
  ]);
  const [activeBreakoutSessionId, setActiveBreakoutSessionId] = useState<
    string | null
  >(null);
  const [isBreakoutActive, setIsBreakoutActive] = useState(false);
  const [breakoutRoomName, setBreakoutRoomName] = useState("");
  const [broadcastMessage, setBroadcastMessage] = useState("");
  const [broadcastModalOpen, setBroadcastModalOpen] = useState(false);
  const [recordingLoading, setRecordingLoading] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<
    FloatingReaction[]
  >([]);
  const [raisedHands, setRaisedHands] = useState<Set<string>>(() => new Set());
  const reactionTimersRef = useRef<Set<ReturnType<typeof setTimeout>>>(
    new Set()
  );

  useEffect(() => {
    const timers = reactionTimersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const appendFloatingReaction = useCallback(
    (senderName: string, emoji: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setFloatingReactions((prev) =>
        [...prev, { id, senderName, emoji }].slice(-20)
      );
      const timer = setTimeout(() => {
        setFloatingReactions((prev) => prev.filter((item) => item.id !== id));
        reactionTimersRef.current.delete(timer);
      }, 3000);
      reactionTimersRef.current.add(timer);
    },
    []
  );

  const isAudioEnabled = localParticipant?.isMicrophoneEnabled || false;
  const isVideoEnabled = localParticipant?.isCameraEnabled || false;
  const isScreenSharing = localParticipant?.isScreenShareEnabled || false;

  const handleRoomEndedByPoll = useCallback(() => {
    toast({
      title: "Meeting ended",
      description: "The host has ended this meeting.",
      variant: "destructive",
    });
    router.push("/dashboard");
  }, [router, toast]);

  const handleBreakoutEndedByPoll = useCallback(() => {
    setIsBreakoutActive(false);
    setBreakoutRoomName("");
    switchToMainRoom();
  }, [switchToMainRoom]);

  const {
    lobbyRequests,
    setLobbyRequests,
    isRecording,
    setIsRecording,
    recordingId,
    setRecordingId,
  } = useRoomStatus({
    roomId,
    isHost,
    isBreakoutActive,
    onRoomEnded: handleRoomEndedByPoll,
    onBreakoutEndedByPoll: handleBreakoutEndedByPoll,
  });

  useEffect(() => {
    if (isHost && lobbyRequests.length > prevLobbyCountRef.current) {
      const latestRequest = lobbyRequests[lobbyRequests.length - 1];
      if (latestRequest) {
        toast({
          title: "Lobby Request",
          description: `${latestRequest.userName} is waiting to join.`,
        });
      }

      if (typeof window !== "undefined") {
        try {
          const AudioCtx =
            window.AudioContext ||
            (
              window as unknown as {
                webkitAudioContext?: typeof AudioContext;
              }
            ).webkitAudioContext;
          if (AudioCtx) {
            const ctx = new AudioCtx();
            const now = ctx.currentTime;
            const playTone = (freq: number, start: number, duration: number) => {
              const osc = ctx.createOscillator();
              const gain = ctx.createGain();
              osc.type = "sine";
              osc.frequency.setValueAtTime(freq, start);
              gain.gain.setValueAtTime(0.06, start);
              gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
              osc.connect(gain);
              gain.connect(ctx.destination);
              osc.start(start);
              osc.stop(start + duration);
            };
            playTone(587.33, now, 0.12);
            playTone(880, now + 0.12, 0.16);
          }
        } catch {
          // Ignore AudioContext errors in restricted or headless environments
        }
      }
    }
    prevLobbyCountRef.current = lobbyRequests.length;
  }, [isHost, lobbyRequests, toast]);

  const {
    messages,
    chatInput,
    setChatInput,
    unreadCount,
    setUnreadCount,
    chatBottomRef,
    handleSendMessage,
    appendIncomingChatMessage,
  } = useMeetingChat({
    roomId,
    userId,
    userName,
    chatOpen,
  });

  useEffect(() => {
    if (!room) return;

    const handleDataReceived = (
      payload: Uint8Array,
      participant?: { identity?: string; name?: string }
    ) => {
      try {
        const decoder = new TextDecoder();
        const data = JSON.parse(decoder.decode(payload));

        if (data.type === "chat") {
          appendIncomingChatMessage(data.senderName, data.content);
        } else if (data.type === "reaction" && typeof data.emoji === "string") {
          const senderName =
            typeof data.senderName === "string" && data.senderName
              ? data.senderName
              : participant?.name || "Participant";
          appendFloatingReaction(senderName, data.emoji);
        } else if (
          data.type === "hand_raise" &&
          typeof data.raised === "boolean"
        ) {
          const identity =
            typeof data.senderIdentity === "string" && data.senderIdentity
              ? data.senderIdentity
              : participant?.identity;
          if (identity) {
            setRaisedHands((prev) => {
              const next = new Set(prev);
              if (data.raised) {
                next.add(identity);
              } else {
                next.delete(identity);
              }
              return next;
            });
            if (data.raised && identity !== localParticipant?.identity) {
              const senderName =
                typeof data.senderName === "string" && data.senderName
                  ? data.senderName
                  : participant?.name || "A participant";
              toast({
                title: "Hand Raised",
                description: `${senderName} raised their hand.`,
              });
            }
          }
        } else if (data.type === "breakout_started") {
          toast({
            title: "Breakout Room Started",
            description: `Redirecting you to ${data.roomName}...`,
            variant: "success",
          });
          setIsBreakoutActive(true);
          setBreakoutRoomName(data.roomName || "");
          if (data.token) {
            switchRoomToken(data.token);
          }
        } else if (data.type === "breakout_ended") {
          toast({
            title: "Breakout Rooms Ended",
            description: "Returning to the main meeting room...",
          });
          setIsBreakoutActive(false);
          setBreakoutRoomName("");
          if (data.token) {
            switchRoomToken(data.token);
          } else {
            switchToMainRoom();
          }
        } else if (data.type === "room_ended") {
          toast({
            title: "Meeting ended",
            description: "The host has ended this meeting.",
            variant: "destructive",
          });
          room.disconnect();
          router.push("/dashboard");
        } else if (data.type === "broadcast") {
          toast({
            title: "Broadcast from Host",
            description: data.content,
            variant: "default",
          });
        }
      } catch (err) {
        console.error("Data received parse error:", err);
      }
    };

    room.on(RoomEvent.DataReceived, handleDataReceived);
    return () => {
      room.off(RoomEvent.DataReceived, handleDataReceived);
    };
  }, [
    room,
    appendIncomingChatMessage,
    appendFloatingReaction,
    localParticipant?.identity,
    switchRoomToken,
    switchToMainRoom,
    router,
    toast,
  ]);

  useEffect(() => {
    const activeIdentities = new Set(participants.map((p) => p.identity));
    if (localParticipant?.identity) {
      activeIdentities.add(localParticipant.identity);
    }
    setRaisedHands((prev) => {
      let changed = false;
      prev.forEach((id) => {
        if (!activeIdentities.has(id)) {
          changed = true;
        }
      });
      if (!changed) return prev;
      const next = new Set<string>();
      prev.forEach((id) => {
        if (activeIdentities.has(id)) {
          next.add(id);
        }
      });
      return next;
    });
  }, [participants, localParticipant?.identity]);

  useEffect(() => {
    const list: BreakoutRoomConfig[] = [];
    for (let i = 1; i <= numRooms; i++) {
      list.push({
        name: `Breakout Room ${i}`,
        participants: [],
      });
    }
    setBreakoutRooms(list);
  }, [numRooms]);

  const handleLobbyAction = async (
    targetUserId: string,
    action: "admit" | "deny"
  ) => {
    try {
      const response = await fetch(
        `/api/rooms/${roomId}/admit/${targetUserId}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        }
      );

      if (response.ok) {
        toast({
          title: action === "admit" ? "User Admitted" : "User Denied",
          description: "The request was successfully completed.",
          variant: "success",
        });
        setLobbyRequests((prev) =>
          prev.filter((r) => r.userId !== targetUserId)
        );
      }
    } catch (err) {
      console.error("Lobby action error:", err);
      toast({
        title: "Error",
        description: "Failed to perform lobby action.",
        variant: "destructive",
      });
    }
  };

  const handleParticipantAction = async (
    targetIdentity: string,
    action: "mute" | "remove"
  ) => {
    setPendingParticipantAction(targetIdentity);
    try {
      const response = await fetch(
        `/api/rooms/${roomId}/participants/${encodeURIComponent(
          targetIdentity
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        }
      );

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `Failed to ${action} participant`);
      }

      toast({
        title:
          action === "mute" ? "Participant Muted" : "Participant Removed",
        description:
          action === "mute"
            ? "Participant microphone has been muted."
            : "Participant has been removed from the meeting.",
        variant: "success",
      });
    } catch (err) {
      console.error("Participant action error:", err);
      toast({
        title: "Action Failed",
        description:
          err instanceof Error
            ? err.message
            : "Could not perform participant action.",
        variant: "destructive",
      });
    } finally {
      setPendingParticipantAction(null);
    }
  };

  const handleToggleAudio = async () => {
    if (!localParticipant) return;
    await localParticipant.setMicrophoneEnabled(!isAudioEnabled);
  };

  const handleToggleVideo = async () => {
    if (!localParticipant) return;
    await localParticipant.setCameraEnabled(!isVideoEnabled);
  };

  const handleToggleScreenShare = async () => {
    if (!localParticipant) return;

    if (!isScreenSharing) {
      const otherShares = screenShareTracks.filter(
        (t) => t.participant.identity !== localParticipant.identity
      );
      if (otherShares.length > 0) {
        toast({
          title: "Screen Share Blocked",
          description: "Only one participant can share their screen at a time.",
          variant: "destructive",
        });
        return;
      }
      await localParticipant.setScreenShareEnabled(true);
      toast({
        title: "Screen Sharing",
        description: "You started sharing your screen.",
      });
    } else {
      await localParticipant.setScreenShareEnabled(false);
    }
  };

  const handleAssignParticipant = (clerkId: string, roomIndex: number) => {
    setBreakoutRooms((prev) =>
      prev.map((r, idx) => {
        const list = r.participants.filter((p) => p !== clerkId);
        if (idx === roomIndex) {
          list.push(clerkId);
        }
        return { ...r, participants: list };
      })
    );
  };

  const handleStartBreakout = async () => {
    setBreakoutModalOpen(false);
    toast({
      title: "Starting Breakout Rooms",
      description: "Allocating sub-rooms and routing participants...",
    });

    try {
      const response = await fetch("/api/breakout/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomId, rooms: breakoutRooms }),
      });

      if (!response.ok) throw new Error("Failed to start breakouts");
      const data = await response.json();
      setActiveBreakoutSessionId(data.sessionId);
      setIsBreakoutActive(true);

      const encoder = new TextEncoder();
      for (const [targetUserId, target] of Object.entries(
        data.tokenMap as Record<string, BreakoutTokenTarget>
      )) {
        const payload = encoder.encode(
          JSON.stringify({
            type: "breakout_started",
            token: target.token,
            roomName: target.roomName,
            livekitRoomName: target.livekitRoomName || target.roomName,
          })
        );

        await room?.localParticipant.publishData(payload, {
          reliable: true,
          destinationIdentities: [targetUserId],
        });
      }

      toast({
        title: "Breakout Session Active",
        description: "All participants have been dispatched to their rooms.",
        variant: "success",
      });
    } catch (err) {
      console.error(err);
      toast({
        title: "Error",
        description: "Failed to initialize breakout session.",
        variant: "destructive",
      });
    }
  };

  const handleEndBreakout = async () => {
    if (!activeBreakoutSessionId) return;

    try {
      const response = await fetch("/api/breakout/end", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomId,
          sessionId: activeBreakoutSessionId,
        }),
      });

      if (!response.ok) throw new Error("Failed to end breakouts");
      const data = await response.json();

      const encoder = new TextEncoder();
      for (const [targetUserId, targetToken] of Object.entries(data.tokenMap)) {
        const payload = encoder.encode(
          JSON.stringify({
            type: "breakout_ended",
            token: targetToken,
          })
        );

        await room?.localParticipant.publishData(payload, {
          reliable: true,
          destinationIdentities: [targetUserId],
        });
      }

      setIsBreakoutActive(false);
      setActiveBreakoutSessionId(null);
      toast({
        title: "Breakouts ended",
        description: "Participants are returning to the main meeting room.",
        variant: "success",
      });
    } catch (err) {
      console.error(err);
    }
  };

  const handleBroadcastMessage = async () => {
    if (!broadcastMessage.trim() || !room) return;
    try {
      const encoder = new TextEncoder();
      const payload = encoder.encode(
        JSON.stringify({
          type: "broadcast",
          content: broadcastMessage.trim(),
        })
      );
      await room.localParticipant.publishData(payload, { reliable: true });
      setBroadcastMessage("");
      setBroadcastModalOpen(false);
      toast({
        title: "Broadcast Sent",
        description: "Message was broadcast to all participants.",
        variant: "success",
      });
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleRecording = async () => {
    if (!isHost) return;
    setRecordingLoading(true);

    try {
      if (!isRecording) {
        const response = await fetch(`/api/rooms/${roomId}/recording/start`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
        });

        if (!response.ok) {
          const errData = await response.json();
          throw new Error(errData.error || "Failed to start recording");
        }

        const data = await response.json();
        setRecordingId(data.recordingId);
        setIsRecording(true);
        toast({
          title: "Recording Started",
          description: "This meeting is now being recorded to Cloudflare R2.",
          variant: "success",
        });
      } else {
        if (!recordingId) return;

        const response = await fetch(`/api/rooms/${roomId}/recording/stop`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ recordingId }),
        });

        if (!response.ok) {
          throw new Error("Failed to stop recording");
        }

        setIsRecording(false);
        setRecordingId(null);
        toast({
          title: "Recording Stopped",
          description: "Recording compiled and saved successfully.",
          variant: "success",
        });
      }
    } catch (error: unknown) {
      console.error(error);
      toast({
        title: "Recording Error",
        description:
          error instanceof Error
            ? error.message
            : "Failed to toggle recording state.",
        variant: "destructive",
      });
    } finally {
      setRecordingLoading(false);
    }
  };

  const handleSendReaction = async (emoji: string) => {
    const senderIdentity = localParticipant?.identity || userId;
    const senderName = userName;
    appendFloatingReaction(senderName, emoji);
    if (!room?.localParticipant) return;
    try {
      const encoder = new TextEncoder();
      const payload = encoder.encode(
        JSON.stringify({
          type: "reaction",
          senderIdentity,
          senderName,
          emoji,
        })
      );
      await room.localParticipant.publishData(payload, { reliable: true });
    } catch (err) {
      console.error("Failed to publish reaction:", err);
    }
  };

  const handleToggleHandRaise = async () => {
    const senderIdentity = localParticipant?.identity || userId;
    const nextRaised = !raisedHands.has(senderIdentity);
    setRaisedHands((prev) => {
      const next = new Set(prev);
      if (nextRaised) {
        next.add(senderIdentity);
      } else {
        next.delete(senderIdentity);
      }
      return next;
    });
    if (!room?.localParticipant) return;
    try {
      const encoder = new TextEncoder();
      const payload = encoder.encode(
        JSON.stringify({
          type: "hand_raise",
          senderIdentity,
          senderName: userName,
          raised: nextRaised,
        })
      );
      await room.localParticipant.publishData(payload, { reliable: true });
    } catch (err) {
      console.error("Failed to publish hand raise:", err);
    }
  };

  const localIdentity = localParticipant?.identity || userId;
  const isHandRaised = raisedHands.has(localIdentity);

  const handleLeaveMeeting = async () => {
    if (!confirm("Are you sure you want to leave this meeting?")) return;

    if (isHost && confirm("Do you want to end this meeting for everyone?")) {
      try {
        await fetch(`/api/rooms/${roomId}/end`, { method: "POST" });
        const encoder = new TextEncoder();
        const payload = encoder.encode(JSON.stringify({ type: "room_ended" }));
        await room?.localParticipant.publishData(payload, { reliable: true });
      } catch (err) {
        console.error("Error ending room:", err);
      }
    }

    room?.disconnect();
    router.push("/dashboard");
  };

  return (
    <div className="flex-1 flex flex-row relative h-full w-full overflow-hidden">
      <div className="flex-1 min-w-0 flex flex-col h-full bg-slate-950 p-2 sm:p-4 relative justify-between gap-2 sm:gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900/60 border border-slate-900 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl backdrop-blur-sm z-20">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 min-w-0">
            <span className="font-bold text-sm text-slate-100 flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
              Room ID: {roomId.substring(0, 8)}...
            </span>
            {isRecording && (
              <Badge
                variant="live"
                className="bg-red-500/10 text-red-500 border border-red-500/20 px-2 py-0.5 animate-pulse text-[10px]"
              >
                <span className="h-1.5 w-1.5 bg-red-500 rounded-full inline-block mr-1.5" />
                REC
              </Badge>
            )}
            {isBreakoutActive && (
              <Badge
                variant="success"
                className="animate-pulse bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs"
              >
                {breakoutRoomName
                  ? `Breakout: ${breakoutRoomName}`
                  : "Breakout Active"}
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Badge
              variant="outline"
              className="border-slate-800 text-slate-400 text-xs"
            >
              {participants.length} Active{" "}
              {participants.length === 1 ? "User" : "Users"}
            </Badge>
          </div>
        </div>

        <VideoGrid
          cameraTracks={cameraTracks}
          screenShareTracks={screenShareTracks}
          localIdentity={localParticipant?.identity}
          userName={userName}
          raisedHands={raisedHands}
          floatingReactions={floatingReactions}
        />

        <ControlBar
          isAudioEnabled={isAudioEnabled}
          isVideoEnabled={isVideoEnabled}
          isScreenSharing={isScreenSharing}
          chatOpen={chatOpen}
          unreadCount={unreadCount}
          participantsOpen={participantsOpen}
          participantCount={participants.length}
          isHost={isHost}
          lobbyOpen={lobbyOpen}
          lobbyCount={lobbyRequests.length}
          isRecording={isRecording}
          recordingLoading={recordingLoading}
          isHandRaised={isHandRaised}
          raisedHandCount={raisedHands.size}
          onToggleAudio={handleToggleAudio}
          onToggleVideo={handleToggleVideo}
          onToggleScreenShare={handleToggleScreenShare}
          onToggleChat={() => {
            setChatOpen((prev) => {
              const next = !prev;
              if (next) {
                setLobbyOpen(false);
                setParticipantsOpen(false);
              }
              return next;
            });
            setUnreadCount(0);
          }}
          onToggleParticipants={() => {
            setParticipantsOpen((prev) => {
              const next = !prev;
              if (next) {
                setChatOpen(false);
                setLobbyOpen(false);
              }
              return next;
            });
          }}
          onOpenBreakoutModal={() => setBreakoutModalOpen(true)}
          onToggleLobby={() => {
            setLobbyOpen((prev) => {
              const next = !prev;
              if (next) {
                setChatOpen(false);
                setParticipantsOpen(false);
              }
              return next;
            });
          }}
          onToggleRecording={handleToggleRecording}
          onToggleHandRaise={handleToggleHandRaise}
          onSendReaction={handleSendReaction}
          onLeaveMeeting={handleLeaveMeeting}
        />
      </div>

      {chatOpen && (
        <ChatSidebar
          messages={messages}
          userName={userName}
          chatInput={chatInput}
          onChatInputChange={setChatInput}
          onSendMessage={handleSendMessage}
          onClose={() => setChatOpen(false)}
          chatBottomRef={chatBottomRef}
        />
      )}

      {participantsOpen && (
        <ParticipantsSidebar
          participants={participants}
          localIdentity={localParticipant?.identity}
          isHost={isHost}
          pendingIdentity={pendingParticipantAction}
          raisedHands={raisedHands}
          onParticipantAction={handleParticipantAction}
          onClose={() => setParticipantsOpen(false)}
        />
      )}

      {lobbyOpen && isHost && (
        <LobbySidebar
          lobbyRequests={lobbyRequests}
          onLobbyAction={handleLobbyAction}
          onClose={() => setLobbyOpen(false)}
        />
      )}

      <BreakoutModal
        open={breakoutModalOpen}
        onOpenChange={setBreakoutModalOpen}
        isBreakoutActive={isBreakoutActive}
        numRooms={numRooms}
        onNumRoomsChange={setNumRooms}
        breakoutRooms={breakoutRooms}
        participants={participants}
        localIdentity={localParticipant?.identity}
        onAssignParticipant={handleAssignParticipant}
        onStartBreakout={handleStartBreakout}
        onEndBreakout={handleEndBreakout}
        onOpenBroadcastModal={() => setBroadcastModalOpen(true)}
      />

      <BroadcastModal
        open={broadcastModalOpen}
        onOpenChange={setBroadcastModalOpen}
        broadcastMessage={broadcastMessage}
        onBroadcastMessageChange={setBroadcastMessage}
        onSendBroadcast={handleBroadcastMessage}
      />
    </div>
  );
}
