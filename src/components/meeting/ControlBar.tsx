"use client";

import {
  Loader2,
  LogOut,
  MessageSquare,
  Mic,
  MicOff,
  Monitor,
  Users,
  Users2,
  Video as VideoIcon,
  VideoOff,
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface ControlBarProps {
  isAudioEnabled: boolean;
  isVideoEnabled: boolean;
  isScreenSharing: boolean;
  chatOpen: boolean;
  unreadCount: number;
  isHost: boolean;
  lobbyOpen: boolean;
  lobbyCount: number;
  isRecording: boolean;
  recordingLoading: boolean;
  onToggleAudio: () => void;
  onToggleVideo: () => void;
  onToggleScreenShare: () => void;
  onToggleChat: () => void;
  onOpenBreakoutModal: () => void;
  onToggleLobby: () => void;
  onToggleRecording: () => void;
  onLeaveMeeting: () => void;
}

export function ControlBar({
  isAudioEnabled,
  isVideoEnabled,
  isScreenSharing,
  chatOpen,
  unreadCount,
  isHost,
  lobbyOpen,
  lobbyCount,
  isRecording,
  recordingLoading,
  onToggleAudio,
  onToggleVideo,
  onToggleScreenShare,
  onToggleChat,
  onOpenBreakoutModal,
  onToggleLobby,
  onToggleRecording,
  onLeaveMeeting,
}: ControlBarProps) {
  return (
    <div className="flex items-center justify-center py-1 sm:py-2 z-20 w-full">
      <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-3 bg-slate-900/90 border border-slate-800 px-3 sm:px-6 py-2 sm:py-3 rounded-2xl backdrop-blur-md shadow-2xl max-w-full">
        {/* Audio Toggle */}
        <Button
          onClick={onToggleAudio}
          variant="ghost"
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
          className={`h-11 w-11 rounded-xl p-0 transition-colors ${
            isScreenSharing
              ? "bg-blue-600 hover:bg-blue-500 text-white"
              : "bg-slate-850 hover:bg-slate-800 text-slate-100"
          }`}
        >
          <Monitor className="h-5 w-5" />
        </Button>

        {/* Chat Toggle */}
        <Button
          onClick={onToggleChat}
          variant="ghost"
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

        {/* Breakout Rooms Button (Host only) */}
        {isHost && (
          <Button
            onClick={onOpenBreakoutModal}
            variant="ghost"
            className="h-11 w-11 rounded-xl p-0 bg-slate-850 hover:bg-slate-800 text-slate-100 transition-colors"
            title="Breakout Rooms"
          >
            <Users className="h-5 w-5" />
          </Button>
        )}

        {/* Lobby List Toggle (Host only) */}
        {isHost && (
          <Button
            onClick={onToggleLobby}
            variant="ghost"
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

        {/* Leave Meeting */}
        <Button
          onClick={onLeaveMeeting}
          variant="ghost"
          className="h-11 px-4 bg-red-600 hover:bg-red-500 text-white rounded-xl font-medium transition-colors flex items-center gap-1.5"
        >
          <LogOut className="h-4 w-4" />
          Leave
        </Button>
      </div>
    </div>
  );
}
