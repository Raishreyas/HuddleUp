"use client";

import { LogOut, Megaphone, Users } from "lucide-react";
import type { Participant } from "livekit-client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { BreakoutRoomConfig } from "@/components/meeting/types";

interface BreakoutModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isBreakoutActive: boolean;
  numRooms: number;
  onNumRoomsChange: (num: number) => void;
  breakoutRooms: BreakoutRoomConfig[];
  participants: Participant[];
  localIdentity?: string;
  onAssignParticipant: (clerkId: string, roomIndex: number) => void;
  onStartBreakout: () => void;
  onEndBreakout: () => void;
  onOpenBroadcastModal: () => void;
}

export function BreakoutModal({
  open,
  onOpenChange,
  isBreakoutActive,
  numRooms,
  onNumRoomsChange,
  breakoutRooms,
  participants,
  localIdentity,
  onAssignParticipant,
  onStartBreakout,
  onEndBreakout,
  onOpenBroadcastModal,
}: BreakoutModalProps) {
  const remoteParticipants = participants.filter(
    (p) => p.identity !== localIdentity
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-slate-900 border-slate-800 text-slate-100 max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-bold">
            <Users className="h-5 w-5 text-blue-500" /> Breakout Rooms
          </DialogTitle>
          <DialogDescription className="text-slate-400">
            Divide your participants into custom sub-rooms.
          </DialogDescription>
        </DialogHeader>

        {isBreakoutActive ? (
          /* Breakout is already active: show controls to end / broadcast */
          <div className="space-y-4 py-4">
            <Badge
              variant="success"
              className="w-full justify-center py-2 animate-pulse text-sm"
            >
              Breakout Session Active
            </Badge>
            <div className="grid grid-cols-2 gap-2">
              <Button
                onClick={onOpenBroadcastModal}
                className="bg-slate-800 border border-slate-700 hover:bg-slate-700 text-xs"
              >
                <Megaphone className="h-4 w-4 mr-1" /> Broadcast Msg
              </Button>
              <Button
                onClick={onEndBreakout}
                className="bg-red-600 hover:bg-red-500 text-xs"
              >
                <LogOut className="h-4 w-4 mr-1" /> End Breakout
              </Button>
            </div>
          </div>
        ) : (
          /* Breakout Setup Form */
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <label className="text-xs text-slate-400 font-semibold">
                NUMBER OF ROOMS
              </label>
              <select
                value={numRooms}
                onChange={(e) => onNumRoomsChange(parseInt(e.target.value, 10))}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm focus:outline-none"
              >
                <option value="2">2 Rooms</option>
                <option value="3">3 Rooms</option>
                <option value="4">4 Rooms</option>
                <option value="5">5 Rooms</option>
              </select>
            </div>

            {/* Assignment list */}
            <div className="space-y-2">
              <label className="text-xs text-slate-400 font-semibold">
                ASSIGN PARTICIPANTS
              </label>
              <div className="border border-slate-850 rounded-xl p-3 bg-slate-950 max-h-48 overflow-y-auto space-y-2">
                {remoteParticipants.map((p) => {
                  const currentRoomIdx = breakoutRooms.findIndex((room) =>
                    room.participants.includes(p.identity)
                  );
                  return (
                    <div
                      key={p.identity}
                      className="flex items-center justify-between gap-4 py-1 border-b border-slate-900/60 last:border-0"
                    >
                      <span className="text-xs truncate font-medium text-slate-300">
                        {p.name || p.identity}
                      </span>
                      <select
                        value={
                          currentRoomIdx === -1 ? "" : currentRoomIdx.toString()
                        }
                        onChange={(e) => {
                          if (e.target.value !== "") {
                            onAssignParticipant(
                              p.identity,
                              parseInt(e.target.value, 10)
                            );
                          }
                        }}
                        className="bg-slate-900 border border-slate-800 rounded px-2 py-1 text-xs focus:outline-none text-slate-100"
                      >
                        <option value="">Unassigned</option>
                        {breakoutRooms.map((room, roomIdx) => (
                          <option key={roomIdx} value={roomIdx.toString()}>
                            {room.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
                {remoteParticipants.length === 0 && (
                  <p className="text-xs text-center text-slate-600 py-4">
                    No remote participants in the meeting to assign.
                  </p>
                )}
              </div>
            </div>

            <DialogFooter className="pt-4">
              <Button
                onClick={onStartBreakout}
                disabled={participants.length <= 1}
                className="w-full bg-blue-600 hover:bg-blue-500 text-white font-semibold py-2 rounded-lg"
              >
                Start Breakout Session
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
