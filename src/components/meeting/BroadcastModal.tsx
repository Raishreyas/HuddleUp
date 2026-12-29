"use client";

import { Megaphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface BroadcastModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  broadcastMessage: string;
  onBroadcastMessageChange: (value: string) => void;
  onSendBroadcast: () => void;
}

export function BroadcastModal({
  open,
  onOpenChange,
  broadcastMessage,
  onBroadcastMessageChange,
  onSendBroadcast,
}: BroadcastModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-slate-900 border-slate-800 text-slate-100 max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-bold">
            <Megaphone className="h-5 w-5 text-blue-500" /> Broadcast to All
            Rooms
          </DialogTitle>
          <DialogDescription className="text-slate-400">
            Send a flash broadcast announcement to all breakout rooms.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <textarea
            placeholder="Type broadcast message..."
            rows={3}
            value={broadcastMessage}
            onChange={(e) => onBroadcastMessageChange(e.target.value)}
            className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors resize-none"
          />
        </div>
        <DialogFooter>
          <Button
            onClick={onSendBroadcast}
            className="w-full bg-blue-600 hover:bg-blue-500"
          >
            Send Broadcast
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
