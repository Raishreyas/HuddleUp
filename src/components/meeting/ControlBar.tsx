"use client";

import { useState } from "react";
import {
  BarChart3,
  Hand,
  LayoutGrid,
  Loader2,
  LogOut,
  MessageSquare,
  Mic,
  MicOff,
  Monitor,
  Settings,
  Smile,
  Users,
  Users2,
  Video as VideoIcon,
  VideoOff,
} from "lucide-react";
import { REACTION_EMOJIS } from "@/components/meeting/types";
import { Button } from "@/components/ui/button";

interface ControlBarProps {
  isAudioEnabled: boolean;
  isVideoEnabled: boolean;
  isScreenSharing: boolean;
  chatOpen: boolean;
  unreadCount: number;
  participantsOpen: boolean;
  participantCount: number;
  isHost: boolean;
  lobbyOpen: boolean;
  lobbyCount: number;
  isRecording: boolean;
  recordingLoading: boolean;
  isHandRaised?: boolean;
  raisedHandCount?: number;
  pollsOpen?: boolean;
  activePollCount?: number;
  onToggleAudio: () => void;
  onToggleVideo: () => void;
  onToggleScreenShare: () => void;
  onToggleChat: () => void;
  onToggleParticipants: () => void;
  onTogglePolls?: () => void;
  onOpenBreakoutModal: () => void;
  onToggleLobby: () => void;
  onToggleRecording: () => void;
  onToggleHandRaise?: () => void;
  onSendReaction?: (emoji: string) => void;
  onOpenDeviceSettings?: () => void;
  onLeaveMeeting: () => void;
}

export function ControlBar({
  isAudioEnabled,
  isVideoEnabled,
  isScreenSharing,
  chatOpen,
  unreadCount,
  participantsOpen,
  participantCount,
  isHost,
  lobbyOpen,
  lobbyCount,
  isRecording,
  recordingLoading,
  isHandRaised = false,
  raisedHandCount = 0,
  pollsOpen = false,
  activePollCount = 0,
  onToggleAudio,
  onToggleVideo,
  onToggleScreenShare,
  onToggleChat,
  onToggleParticipants,
  onTogglePolls,
  onOpenBreakoutModal,
  onToggleLobby,
  onToggleRecording,
  onToggleHandRaise,
  onSendReaction,
  onOpenDeviceSettings,
  onLeaveMeeting,
}: ControlBarProps) {
  const [reactionsOpen, setReactionsOpen] = useState(false);
  return (
    <div className="flex items-center justify-center py-1 sm:py-2 z-20 w-full">
      <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-3 bg-slate-900/90 border border-slate-800 px-3 sm:px-6 py-2 sm:py-3 rounded-2xl backdrop-blur-md shadow-2xl max-w-full">
        {/* Audio Toggle */}
        <Button
          onClick={onToggleAudio}
          variant="ghost"
          aria-label={isAudioEnabled ? "Mute microphone" : "Unmute microphone"}
          className={`h-11 w-11 rounded-xl p-0 transition-colors ${
            isAudioEnabled
              ? "bg-slate-850 hover:bg-slate-800 text-slate-100"
              : "bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20"
          }`}
        >
          {isAudioEnabled ? (
            <Mic className="h-5 w-5" />
          ) : (
            <MicOff className="h-5 w-5" />
          )}
        </Button>

        {/* Video Toggle */}
        <Button
          onClick={onToggleVideo}
          variant="ghost"
          aria-label={isVideoEnabled ? "Turn off camera" : "Turn on camera"}
          className={`h-11 w-11 rounded-xl p-0 transition-colors ${
            isVideoEnabled
              ? "bg-slate-850 hover:bg-slate-800 text-slate-100"
              : "bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20"
          }`}
        >
          {isVideoEnabled ? (
            <VideoIcon className="h-5 w-5" />
          ) : (
            <VideoOff className="h-5 w-5" />
          )}
        </Button>

        {/* Screen Share */}
        <Button
          onClick={onToggleScreenShare}
          variant="ghost"
          aria-label={isScreenSharing ? "Stop sharing screen" : "Share screen"}
          className={`h-11 w-11 rounded-xl p-0 transition-colors ${
            isScreenSharing
              ? "bg-blue-600 hover:bg-blue-500 text-white"
              : "bg-slate-850 hover:bg-slate-800 text-slate-100"
          }`}
        >
          <Monitor className="h-5 w-5" />
        </Button>

        {/* Reaction Picker */}
        <div className="relative">
          <Button
            type="button"
            onClick={() => setReactionsOpen((prev) => !prev)}
            variant="ghost"
            aria-label="Send reaction"
            aria-expanded={reactionsOpen}
            className={`h-11 w-11 rounded-xl p-0 transition-colors ${
              reactionsOpen
                ? "bg-slate-800 text-slate-100"
                : "bg-slate-850 hover:bg-slate-800 text-slate-100"
            }`}
          >
            <Smile className="h-5 w-5" />
          </Button>
          {reactionsOpen && (
            <div
              role="menu"
              aria-label="Reaction picker"
              className="absolute bottom-14 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1 bg-slate-900/95 border border-slate-700 rounded-xl px-2 py-1.5 shadow-2xl backdrop-blur-md"
            >
              {REACTION_EMOJIS.map((emoji) => (
                <Button
                  key={emoji}
                  type="button"
                  variant="ghost"
                  aria-label={`React with ${emoji}`}
                  onClick={() => {
                    onSendReaction?.(emoji);
                    setReactionsOpen(false);
                  }}
                  className="h-9 w-9 rounded-lg p-0 text-lg hover:bg-slate-800"
                >
                  {emoji}
                </Button>
              ))}
            </div>
          )}
        </div>

        {/* Hand-Raise Toggle */}
        <Button
          type="button"
          onClick={onToggleHandRaise}
          variant="ghost"
          aria-label={isHandRaised ? "Lower hand" : "Raise hand"}
          aria-pressed={isHandRaised}
          className={`h-11 w-11 rounded-xl p-0 transition-colors ${
            isHandRaised
              ? "bg-amber-500/20 text-amber-400 border border-amber-500/30 hover:bg-amber-500/30"
              : "bg-slate-850 hover:bg-slate-800 text-slate-100"
          }`}
        >
          <Hand className="h-5 w-5" />
        </Button>

        {/* Chat Toggle */}
        <Button
          onClick={onToggleChat}
          variant="ghost"
          aria-label="Toggle chat"
          className={`h-11 w-11 rounded-xl p-0 transition-colors relative ${
            chatOpen
              ? "bg-slate-800 text-slate-100"
              : "bg-slate-850 hover:bg-slate-800 text-slate-100"
          }`}
        >
          <MessageSquare className="h-5 w-5" />
          {!chatOpen && unreadCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 bg-blue-600 text-white rounded-full text-[10px] h-5 w-5 flex items-center justify-center font-bold animate-bounce">
              {unreadCount}
            </span>
          )}
        </Button>

        {/* Participants Toggle */}
        <Button
          onClick={onToggleParticipants}
          variant="ghost"
          aria-label="Participants"
          className={`h-11 w-11 rounded-xl p-0 transition-colors relative ${
            participantsOpen
              ? "bg-slate-800 text-slate-100"
              : "bg-slate-850 hover:bg-slate-800 text-slate-100"
          }`}
        >
          <Users className="h-5 w-5" />
          {participantCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 bg-slate-700 text-slate-100 rounded-full text-[10px] h-5 min-w-5 px-1 flex items-center justify-center font-bold">
              {participantCount}
            </span>
          )}
          {raisedHandCount > 0 && (
            <span
              aria-label={`${raisedHandCount} hands raised`}
              className="absolute -bottom-1.5 -right-1.5 bg-amber-500 text-slate-950 rounded-full text-[10px] h-4 min-w-4 px-1 flex items-center justify-center font-bold"
            >
              {raisedHandCount}
            </span>
          )}
        </Button>

        {/* Polls Toggle */}
        <Button
          type="button"
          onClick={onTogglePolls}
          variant="ghost"
          aria-label="Toggle polls"
          title="Polls"
          className={`h-11 w-11 rounded-xl p-0 transition-colors relative ${
            pollsOpen
              ? "bg-slate-800 text-slate-100"
              : "bg-slate-850 hover:bg-slate-800 text-slate-100"
          }`}
        >
          <BarChart3 className="h-5 w-5" />
          {!pollsOpen && activePollCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 bg-blue-600 text-white rounded-full text-[10px] h-5 min-w-5 px-1 flex items-center justify-center font-bold">
              {activePollCount}
            </span>
          )}
        </Button>

        {/* Breakout Rooms Button (Host only) */}
        {isHost && (
          <Button
            onClick={onOpenBreakoutModal}
            variant="ghost"
            aria-label="Breakout rooms"
            className="h-11 w-11 rounded-xl p-0 bg-slate-850 hover:bg-slate-800 text-slate-100 transition-colors"
            title="Breakout Rooms"
          >
            <LayoutGrid className="h-5 w-5" />
          </Button>
        )}

        {/* Lobby List Toggle (Host only) */}
        {isHost && (
          <Button
            onClick={onToggleLobby}
            variant="ghost"
            aria-label="Lobby queue"
            className={`h-11 w-11 rounded-xl p-0 transition-colors relative ${
              lobbyOpen
                ? "bg-slate-850 text-slate-100"
                : "bg-slate-850 hover:bg-slate-800 text-slate-100"
            }`}
            title="Lobby Queue"
          >
            <Users2 className="h-5 w-5" />
            {lobbyCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 bg-yellow-600 text-white rounded-full text-[10px] h-5 w-5 flex items-center justify-center font-bold">
                {lobbyCount}
              </span>
            )}
          </Button>
        )}

        {/* Record Toggle (Host only) */}
        {isHost && (
          <Button
            onClick={onToggleRecording}
            disabled={recordingLoading}
            variant="ghost"
            aria-label={isRecording ? "Stop recording" : "Start recording"}
            className={`h-11 w-11 rounded-xl p-0 transition-colors ${
              isRecording
                ? "bg-red-600 hover:bg-red-500 text-white"
                : "bg-slate-850 hover:bg-slate-800 text-slate-100"
            }`}
            title={isRecording ? "Stop Recording" : "Start Recording"}
          >
            {recordingLoading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <span
                className={`h-3 w-3 rounded-full ${
                  isRecording ? "bg-white" : "bg-red-500"
                }`}
              />
            )}
          </Button>
        )}

        {/* Device Settings */}
        <Button
          type="button"
          onClick={onOpenDeviceSettings}
          variant="ghost"
          aria-label="Device settings"
          title="Device settings"
          className="h-11 w-11 rounded-xl p-0 bg-slate-850 hover:bg-slate-800 text-slate-100 transition-colors"
        >
          <Settings className="h-5 w-5" />
        </Button>

        {/* Leave Meeting */}
        <Button
          onClick={onLeaveMeeting}
          variant="ghost"
          aria-label="Leave meeting"
          className="h-11 px-4 bg-red-600 hover:bg-red-500 text-white rounded-xl font-medium transition-colors flex items-center gap-1.5"
        >
          <LogOut className="h-4 w-4" />
          Leave
        </Button>
      </div>
    </div>
  );
}
