"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Download, Loader2, Play, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast";

interface RecordingActionsProps {
  recordingId: string;
  roomName: string;
}

export default function RecordingActions({
  recordingId,
  roomName,
}: RecordingActionsProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [playOpen, setPlayOpen] = useState(false);
  const [playbackUrl, setPlaybackUrl] = useState<string | null>(null);
  const [isLoadingUrl, setIsLoadingUrl] = useState(false);
  const [playError, setPlayError] = useState<string | null>(null);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleOpenPlayer = async () => {
    setPlayOpen(true);
    setPlayError(null);
    setPlaybackUrl(null);
    setIsLoadingUrl(true);

    try {
      const res = await fetch(`/api/recordings/${recordingId}/url?mode=json`);
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setPlayError(
          typeof data?.error === "string"
            ? data.error
            : "Failed to load recording"
        );
        return;
      }

      if (typeof data?.url === "string" && data.url.length > 0) {
        setPlaybackUrl(data.url);
      } else {
        setPlayError("Failed to load recording");
      }
    } catch {
      setPlayError("Failed to load recording");
    } finally {
      setIsLoadingUrl(false);
    }
  };

  const handlePlayOpenChange = (open: boolean) => {
    setPlayOpen(open);
    if (!open) {
      setPlaybackUrl(null);
      setPlayError(null);
    }
  };

  const handleConfirmDelete = async () => {
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/recordings/${recordingId}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        const message =
          typeof data?.error === "string"
            ? data.error
            : "Failed to delete recording";
        toast({
          title: "Delete failed",
          description: message,
          variant: "destructive",
        });
        return;
      }

      setConfirmOpen(false);
      toast({
        title: "Recording deleted",
        description: `Removed recording for ${roomName}.`,
      });
      router.refresh();
    } catch {
      toast({
        title: "Delete failed",
        description: "Failed to delete recording",
        variant: "destructive",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="flex items-center gap-2">
      <Button
        type="button"
        size="sm"
        onClick={handleOpenPlayer}
        aria-label={`Play recording for ${roomName}`}
        className="bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20"
      >
        <Play className="h-3.5 w-3.5" />
        Play
      </Button>

      <Button
        type="button"
        size="sm"
        variant="destructive"
        onClick={() => setConfirmOpen(true)}
        aria-label={`Delete recording for ${roomName}`}
      >
        <Trash2 className="h-3.5 w-3.5" />
        Delete
      </Button>

      <Dialog open={playOpen} onOpenChange={handlePlayOpenChange}>
        <DialogContent className="max-w-3xl bg-slate-900 border-slate-800">
          <DialogHeader>
            <DialogTitle>{roomName} — Recording</DialogTitle>
          </DialogHeader>

          {isLoadingUrl && (
            <div className="flex items-center justify-center gap-2 py-12 text-slate-300 text-sm">
              <Loader2 className="h-5 w-5 animate-spin text-blue-400" />
              <span>Loading recording...</span>
            </div>
          )}

          {!isLoadingUrl && playError && (
            <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
              <span>{playError}</span>
            </div>
          )}

          {!isLoadingUrl && !playError && playbackUrl && (
            <div className="space-y-3">
              <video
                controls
                autoPlay
                playsInline
                src={playbackUrl}
                className="w-full rounded-lg bg-black max-h-[70vh]"
              />
              <div className="flex justify-end">
                <a
                  href={playbackUrl}
                  download
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition-colors"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download MP4
                </a>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="max-w-md bg-slate-900 border-slate-800">
          <DialogHeader>
            <DialogTitle>Delete Recording</DialogTitle>
            <DialogDescription>
              Are you sure you want to permanently delete the recording for{" "}
              {roomName}? This removes it from storage and cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isDeleting}
              onClick={() => setConfirmOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isDeleting}
              onClick={handleConfirmDelete}
            >
              {isDeleting ? "Deleting..." : "Confirm Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
