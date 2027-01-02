"use client";

import { Lock, ShieldCheck, ShieldX, Unlock, Users2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { LobbyRequest } from "@/components/meeting/types";

interface LobbySidebarProps {
  lobbyRequests: LobbyRequest[];
  onLobbyAction: (targetUserId: string, action: "admit" | "deny") => void;
  onClose: () => void;
  lobbyEnabled?: boolean;
  isLocked?: boolean;
  controlsPending?: boolean;
  onToggleLobbyEnabled?: () => void;
  onToggleRoomLock?: () => void;
  onAdmitAll?: () => void;
}

export function LobbySidebar({
  lobbyRequests,
  onLobbyAction,
  onClose,
  lobbyEnabled = true,
  isLocked = false,
  controlsPending = false,
  onToggleLobbyEnabled,
  onToggleRoomLock,
  onAdmitAll,
}: LobbySidebarProps) {
  return (
    <div className="fixed inset-0 w-full md:static md:w-80 h-full bg-slate-900 md:border-l border-slate-800 flex flex-col z-40">
      <div className="p-4 border-b border-slate-850 flex items-center justify-between">
        <h3 className="font-bold text-sm text-slate-100 flex items-center gap-1.5">
          <Users2 className="h-4 w-4 text-yellow-500" />
          Lobby Queue
        </h3>
        <Button
          onClick={onClose}
          variant="ghost"
          aria-label="Close lobby"
          className="text-slate-500 hover:text-slate-300 p-1 h-fit"
        >
          Close
        </Button>
      </div>

      <div className="p-3 border-b border-slate-800 space-y-2.5 bg-slate-900/60">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-200">Waiting Room</p>
            <p className="text-[11px] text-slate-400">
              {lobbyEnabled ? "Guests wait for approval" : "Guests join directly"}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={lobbyEnabled}
            aria-label="Toggle waiting room"
            disabled={controlsPending}
            onClick={onToggleLobbyEnabled}
            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50 ${
              lobbyEnabled ? "bg-blue-600" : "bg-slate-700"
            }`}
          >
            <span
              className={`pointer-events-none block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                lobbyEnabled ? "translate-x-4" : "translate-x-0.5"
              }`}
            />
          </button>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex items-center gap-1.5">
            {isLocked ? (
              <Lock className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            ) : (
              <Unlock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            )}
            <div>
              <p className="text-xs font-semibold text-slate-200">Lock Room</p>
              <p className="text-[11px] text-slate-400">
                {isLocked ? "No new participants allowed" : "Open to new participants"}
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={isLocked}
            aria-label="Toggle room lock"
            disabled={controlsPending}
            onClick={onToggleRoomLock}
            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 disabled:cursor-not-allowed disabled:opacity-50 ${
              isLocked ? "bg-amber-600" : "bg-slate-700"
            }`}
          >
            <span
              className={`pointer-events-none block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                isLocked ? "translate-x-4" : "translate-x-0.5"
              }`}
            />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {lobbyRequests.length > 0 && onAdmitAll && (
          <Button
            type="button"
            size="sm"
            disabled={controlsPending}
            onClick={onAdmitAll}
            className="w-full bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold h-8 rounded-lg"
          >
            <ShieldCheck className="h-3.5 w-3.5 mr-1.5" />
            Admit All ({lobbyRequests.length})
          </Button>
        )}
        {lobbyRequests.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-slate-500 pt-12">
            <ShieldCheck className="h-8 w-8 text-slate-700 mb-2" />
            <p className="text-xs">No pending requests.</p>
          </div>
        ) : (
          lobbyRequests.map((req) => (
            <div
              key={req.userId}
              className="p-3 bg-slate-850 rounded-xl border border-slate-800 flex flex-col gap-3"
            >
              <div className="flex items-center gap-2">
                <div className="h-7 w-7 rounded-full bg-blue-500/10 text-blue-500 flex items-center justify-center text-xs font-bold">
                  {req.userName.charAt(0)}
                </div>
                <span className="text-xs font-semibold text-slate-200 truncate">
                  {req.userName}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  onClick={() => onLobbyAction(req.userId, "admit")}
                  size="sm"
                  className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold h-7 rounded-lg"
                >
                  <ShieldCheck className="h-3.5 w-3.5 mr-1" />
                  Admit
                </Button>
                <Button
                  onClick={() => onLobbyAction(req.userId, "deny")}
                  size="sm"
                  className="flex-1 bg-red-600/10 hover:bg-red-600/20 text-red-400 border border-red-500/20 text-xs font-semibold h-7 rounded-lg"
                >
                  <ShieldX className="h-3.5 w-3.5 mr-1" />
                  Deny
                </Button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
