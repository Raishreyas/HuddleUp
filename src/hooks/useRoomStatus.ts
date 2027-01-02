"use client";

import { useEffect, useRef, useState } from "react";
import type { ApiWaitingParticipant, LobbyRequest } from "@/components/meeting/types";

interface UseRoomStatusOptions {
  roomId: string;
  isHost: boolean;
  isBreakoutActive: boolean;
  onRoomEnded: () => void;
  onBreakoutEndedByPoll: () => void;
}

export function useRoomStatus({
  roomId,
  isHost,
  isBreakoutActive,
  onRoomEnded,
  onBreakoutEndedByPoll,
}: UseRoomStatusOptions) {
  const [lobbyRequests, setLobbyRequests] = useState<LobbyRequest[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingId, setRecordingId] = useState<string | null>(null);
  const [lobbyEnabled, setLobbyEnabled] = useState(true);
  const [isLocked, setIsLocked] = useState(false);

  const onRoomEndedRef = useRef(onRoomEnded);
  const onBreakoutEndedByPollRef = useRef(onBreakoutEndedByPoll);
  const isBreakoutActiveRef = useRef(isBreakoutActive);

  onRoomEndedRef.current = onRoomEnded;
  onBreakoutEndedByPollRef.current = onBreakoutEndedByPoll;
  isBreakoutActiveRef.current = isBreakoutActive;

  useEffect(() => {
    let active = true;

    const pollStatus = async () => {
      try {
        const response = await fetch(`/api/rooms/${roomId}`);
        if (!response.ok || !active) return;

        const data = await response.json();
        if (!active) return;

        if (data.status === "ended") {
          onRoomEndedRef.current();
          return;
        }

        if (data.activeRecordingId) {
          setIsRecording(true);
          setRecordingId(data.activeRecordingId);
        } else {
          setIsRecording(false);
          setRecordingId(null);
        }

        if (typeof data.lobbyEnabled === "boolean") {
          setLobbyEnabled(data.lobbyEnabled);
        }
        if (typeof data.isLocked === "boolean") {
          setIsLocked(data.isLocked);
        }

        if (isHost && Array.isArray(data.waiting)) {
          const waitingUsers: LobbyRequest[] = data.waiting.map(
            (part: ApiWaitingParticipant) => ({
              userId: part.userId,
              userName: part.user.name,
            })
          );
          setLobbyRequests(waitingUsers);
        }

        if (
          isBreakoutActiveRef.current &&
          data.activeBreakoutSessionId === null
        ) {
          onBreakoutEndedByPollRef.current();
        }
      } catch (err) {
        console.error("Error polling room status:", err);
      }
    };

    pollStatus();
    const interval = setInterval(pollStatus, 4000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [roomId, isHost]);

  return {
    lobbyRequests,
    setLobbyRequests,
    isRecording,
    setIsRecording,
    recordingId,
    setRecordingId,
    lobbyEnabled,
    setLobbyEnabled,
    isLocked,
    setIsLocked,
  };
}
