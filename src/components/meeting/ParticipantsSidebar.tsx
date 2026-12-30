"use client";

import {
  Hand,
  Mic,
  MicOff,
  UserX,
  Users,
  Video,
  VideoOff,
  VolumeX,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { getInitials } from "@/components/meeting/types";

export interface ParticipantListItem {
  identity: string;
  name?: string;
  isMicrophoneEnabled: boolean;
  isCameraEnabled: boolean;
}

interface ParticipantsSidebarProps {
  participants: ParticipantListItem[];
  localIdentity?: string;
  isHost: boolean;
  pendingIdentity?: string | null;
  raisedHands?: Set<string>;
  onParticipantAction: (identity: string, action: "mute" | "remove") => void;
  onClose: () => void;
}

export function ParticipantsSidebar({
  participants,
  localIdentity,
  isHost,
  pendingIdentity,
  raisedHands,
  onParticipantAction,
  onClose,
}: ParticipantsSidebarProps) {
  const raisedHandCount = participants.reduce(
    (count, p) => (raisedHands?.has(p.identity) ? count + 1 : count),
    0
  );

  return (
    <div className="fixed inset-0 w-full md:static md:w-80 h-full bg-slate-900 md:border-l border-slate-800 flex flex-col z-40">
      <div className="p-4 border-b border-slate-850 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <h3 className="font-bold text-sm text-slate-100 flex items-center gap-1.5">
            <Users className="h-4 w-4 text-blue-500" />
            Participants ({participants.length})
          </h3>
          {raisedHandCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 border border-amber-500/30 px-2 py-0.5 text-[11px] font-semibold text-amber-400">
              <Hand className="h-3 w-3" />
              {raisedHandCount} raised
            </span>
          )}
        </div>
        <Button
          type="button"
          onClick={onClose}
          variant="ghost"
          aria-label="Close participants"
          className="text-slate-500 hover:text-slate-300 p-1 h-fit"
        >
          Close
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
        {participants.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-slate-500 pt-12">
            <Users className="h-8 w-8 text-slate-700 mb-2" />
            <p className="text-xs">No active participants.</p>
          </div>
        ) : (
          participants.map((p) => {
            const displayName = p.name || p.identity;
            const isLocal = p.identity === localIdentity;
            const isPending = pendingIdentity === p.identity;
            const isHandRaised = raisedHands?.has(p.identity) ?? false;

            return (
              <div
                key={p.identity}
                className="p-3 bg-slate-850 rounded-xl border border-slate-800 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="h-8 w-8 rounded-full bg-blue-500/10 text-blue-400 flex items-center justify-center text-xs font-bold shrink-0">
                    {getInitials(displayName)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-slate-200 truncate">
                        {displayName}
                      </span>
                      {isLocal && (
                        <span className="text-[10px] text-slate-400 font-medium shrink-0">
                          (You)
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {isHandRaised && (
                    <span
                      aria-label={`${displayName} hand raised`}
                      className="p-1 rounded-md bg-amber-500/20 text-amber-400"
                    >
                      <Hand className="h-3.5 w-3.5" />
                    </span>
                  )}

                  <span
                    className={`p-1 rounded-md ${
                      p.isMicrophoneEnabled
                        ? "text-slate-300"
                        : "text-red-400 bg-red-500/10"
                    }`}
                    aria-label={
                      p.isMicrophoneEnabled
                        ? `${displayName} microphone on`
                        : `${displayName} microphone muted`
                    }
                  >
                    {p.isMicrophoneEnabled ? (
                      <Mic className="h-3.5 w-3.5" />
                    ) : (
                      <MicOff className="h-3.5 w-3.5" />
                    )}
                  </span>

                  <span
                    className={`p-1 rounded-md ${
                      p.isCameraEnabled
                        ? "text-slate-300"
                        : "text-red-400 bg-red-500/10"
                    }`}
                    aria-label={
                      p.isCameraEnabled
                        ? `${displayName} camera on`
                        : `${displayName} camera off`
                    }
                  >
                    {p.isCameraEnabled ? (
                      <Video className="h-3.5 w-3.5" />
                    ) : (
                      <VideoOff className="h-3.5 w-3.5" />
                    )}
                  </span>

                  {isHost && !isLocal && (
                    <>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={`Mute ${displayName}`}
                        disabled={!p.isMicrophoneEnabled || isPending}
                        onClick={() => onParticipantAction(p.identity, "mute")}
                        className="h-7 w-7 rounded-lg text-slate-300 hover:text-amber-400 hover:bg-amber-500/10 disabled:opacity-40"
                      >
                        <VolumeX className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={`Remove ${displayName}`}
                        disabled={isPending}
                        onClick={() =>
                          onParticipantAction(p.identity, "remove")
                        }
                        className="h-7 w-7 rounded-lg text-red-400 hover:text-red-300 hover:bg-red-500/10 disabled:opacity-40"
                      >
                        <UserX className="h-3.5 w-3.5" />
                      </Button>
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
