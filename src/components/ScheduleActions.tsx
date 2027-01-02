"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Mail, Pencil, Trash2 } from "lucide-react";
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

export interface ScheduleActionsProps {
  schedule: {
    id: string;
    title: string;
    startAt: string;
    endAt: string;
    inviteeEmails: string[];
  };
  redirectAfterDelete?: string;
  compact?: boolean;
}

interface InviteDelivery {
  status?: string;
  sentCount?: number;
  failedEmails?: string[];
}

const STANDARD_DURATIONS = [
  { value: "15", label: "15 Minutes" },
  { value: "30", label: "30 Minutes" },
  { value: "45", label: "45 Minutes" },
  { value: "60", label: "1 Hour" },
  { value: "90", label: "1.5 Hours" },
  { value: "120", label: "2 Hours" },
];

function getInitialFormState(schedule: ScheduleActionsProps["schedule"]) {
  const start = new Date(schedule.startAt);
  const end = new Date(schedule.endAt);
  const year = start.getFullYear();
  const month = String(start.getMonth() + 1).padStart(2, "0");
  const day = String(start.getDate()).padStart(2, "0");
  const hours = String(start.getHours()).padStart(2, "0");
  const minutes = String(start.getMinutes()).padStart(2, "0");
  const diffMinutes = Math.max(
    1,
    Math.round((end.getTime() - start.getTime()) / 60000)
  );

  return {
    title: schedule.title,
    date: `${year}-${month}-${day}`,
    time: `${hours}:${minutes}`,
    duration: String(diffMinutes),
    inviteeEmails: schedule.inviteeEmails.join(", "),
    notifyInvitees: true,
  };
}

function formatDeliveryToast(
  baseMessage: string,
  delivery: InviteDelivery | undefined,
  hasInvitees: boolean,
  action: "update" | "resend" | "cancel"
): { description: string; variant: "default" | "success" | "destructive" } {
  if (!delivery || !hasInvitees) {
    return { description: baseMessage, variant: "success" };
  }

  const sentCount = delivery.sentCount ?? 0;
  const failedList = (delivery.failedEmails ?? []).join(", ");

  if (delivery.status === "sent") {
    if (action === "resend") {
      return {
        description: `Calendar invites resent to ${sentCount} invitee(s).`,
        variant: "success",
      };
    }
    if (action === "cancel") {
      return {
        description: `${baseMessage} Cancellation notices sent to ${sentCount} invitee(s).`,
        variant: "success",
      };
    }
    return {
      description: `${baseMessage} Updated invites sent to ${sentCount} invitee(s).`,
      variant: "success",
    };
  }

  if (delivery.status === "partial") {
    return {
      description: `${baseMessage} Sent ${sentCount} email(s); failed for: ${failedList}.`,
      variant: "default",
    };
  }

  if (delivery.status === "failed") {
    return {
      description:
        action === "resend"
          ? "Could not resend email invites."
          : `${baseMessage} Email delivery failed.`,
      variant: action === "resend" ? "destructive" : "default",
    };
  }

  if (delivery.status === "skipped") {
    return {
      description:
        action === "resend"
          ? "Email invites were skipped (email delivery not configured)."
          : `${baseMessage} Email invites were skipped (email delivery not configured).`,
      variant: "default",
    };
  }

  return { description: baseMessage, variant: "success" };
}

export default function ScheduleActions({
  schedule,
  redirectAfterDelete,
  compact = false,
}: ScheduleActionsProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [editOpen, setEditOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState(() => getInitialFormState(schedule));

  const [isResending, setIsResending] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);

  const hasCustomDuration = !STANDARD_DURATIONS.some(
    (opt) => opt.value === formData.duration
  );

  const handleOpenEdit = () => {
    setFormData(getInitialFormState(schedule));
    setEditOpen(true);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);

    try {
      const startAt = new Date(`${formData.date}T${formData.time}`);
      const durationMs = parseInt(formData.duration, 10) * 60 * 1000;
      const endAt = new Date(startAt.getTime() + durationMs);

      const res = await fetch(`/api/schedule/${schedule.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: formData.title,
          startAt: startAt.toISOString(),
          endAt: endAt.toISOString(),
          inviteeEmails: formData.inviteeEmails,
          notifyInvitees: formData.notifyInvitees,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const message =
          typeof data?.error === "string"
            ? data.error
            : "Failed to update meeting";
        toast({
          title: "Update failed",
          description: message,
          variant: "destructive",
        });
        return;
      }

      const hasInvitees =
        formData.notifyInvitees && Boolean(formData.inviteeEmails.trim());
      const { description, variant } = formatDeliveryToast(
        "Meeting updated.",
        data?.inviteDelivery as InviteDelivery | undefined,
        hasInvitees,
        "update"
      );

      toast({
        title: "Meeting updated",
        description,
        variant,
      });
      setEditOpen(false);
      router.refresh();
    } catch {
      toast({
        title: "Update failed",
        description: "Failed to update meeting. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleResendInvites = async () => {
    setIsResending(true);
    try {
      const res = await fetch(`/api/schedule/${schedule.id}/resend`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        const message =
          typeof data?.error === "string"
            ? data.error
            : "Failed to resend invites";
        toast({
          title: "Resend failed",
          description: message,
          variant: "destructive",
        });
        return;
      }

      const delivery = data?.inviteDelivery as InviteDelivery | undefined;
      const { description, variant } = formatDeliveryToast(
        "Invites processed.",
        delivery,
        true,
        "resend"
      );

      toast({
        title:
          delivery?.status === "failed"
            ? "Invite delivery failed"
            : "Invites resent",
        description,
        variant,
      });
    } catch {
      toast({
        title: "Resend failed",
        description: "Failed to resend invites. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsResending(false);
    }
  };

  const handleConfirmCancel = async () => {
    setIsCancelling(true);
    try {
      const res = await fetch(`/api/schedule/${schedule.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        const message =
          typeof data?.error === "string"
            ? data.error
            : "Failed to cancel meeting";
        toast({
          title: "Cancel failed",
          description: message,
          variant: "destructive",
        });
        return;
      }

      const { description, variant } = formatDeliveryToast(
        `Cancelled "${schedule.title}".`,
        data?.inviteDelivery as InviteDelivery | undefined,
        schedule.inviteeEmails.length > 0,
        "cancel"
      );

      toast({
        title: "Meeting cancelled",
        description,
        variant,
      });
      setCancelOpen(false);
      if (redirectAfterDelete) {
        router.push(redirectAfterDelete);
      }
      router.refresh();
    } catch {
      toast({
        title: "Cancel failed",
        description: "Failed to cancel meeting. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsCancelling(false);
    }
  };

  const buttonSizeClass = compact ? "h-8 px-2.5 text-xs" : "h-9 px-3 text-xs";

  return (
    <div
      className={
        compact
          ? "flex flex-wrap items-center gap-1.5"
          : "flex flex-wrap items-center gap-2"
      }
    >
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={handleOpenEdit}
        aria-label={`Edit meeting ${schedule.title}`}
        className={`${buttonSizeClass} bg-slate-900 border-slate-800 hover:bg-slate-800 text-slate-200 gap-1.5`}
      >
        <Pencil className="h-3.5 w-3.5" />
        {compact ? "Edit" : "Edit Meeting"}
      </Button>

      {schedule.inviteeEmails.length > 0 && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isResending}
          onClick={handleResendInvites}
          aria-label={`Resend invites for ${schedule.title}`}
          className={`${buttonSizeClass} bg-slate-900 border-slate-800 hover:bg-slate-800 text-slate-200 gap-1.5`}
        >
          {isResending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Mail className="h-3.5 w-3.5" />
          )}
          {compact ? "Resend" : "Resend Invites"}
        </Button>
      )}

      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setCancelOpen(true)}
        aria-label={`Cancel meeting ${schedule.title}`}
        className={`${buttonSizeClass} bg-slate-900 border-slate-800 hover:bg-red-950/60 hover:border-red-800/70 text-red-400 hover:text-red-300 gap-1.5`}
      >
        <Trash2 className="h-3.5 w-3.5" />
        {compact ? "Cancel" : "Cancel Meeting"}
      </Button>

      {/* Edit Meeting Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-[440px] bg-slate-900 border-slate-800 text-slate-100">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">
              Edit Scheduled Meeting
            </DialogTitle>
            <DialogDescription className="text-slate-400">
              Update meeting details or invitee list.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEditSubmit} className="space-y-4 py-2">
            <div className="space-y-1.5">
              <label
                htmlFor={`edit-title-${schedule.id}`}
                className="text-sm font-medium text-slate-300"
              >
                Meeting Title
              </label>
              <input
                id={`edit-title-${schedule.id}`}
                type="text"
                name="title"
                required
                value={formData.title}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, title: e.target.value }))
                }
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor={`edit-date-${schedule.id}`}
                  className="text-sm font-medium text-slate-300"
                >
                  Date
                </label>
                <input
                  id={`edit-date-${schedule.id}`}
                  type="date"
                  name="date"
                  required
                  value={formData.date}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, date: e.target.value }))
                  }
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor={`edit-time-${schedule.id}`}
                  className="text-sm font-medium text-slate-300"
                >
                  Time
                </label>
                <input
                  id={`edit-time-${schedule.id}`}
                  type="time"
                  name="time"
                  required
                  value={formData.time}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, time: e.target.value }))
                  }
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor={`edit-duration-${schedule.id}`}
                className="text-sm font-medium text-slate-300"
              >
                Duration (Minutes)
              </label>
              <select
                id={`edit-duration-${schedule.id}`}
                name="duration"
                value={formData.duration}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, duration: e.target.value }))
                }
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
              >
                {hasCustomDuration && (
                  <option value={formData.duration}>
                    {formData.duration} Minutes
                  </option>
                )}
                {STANDARD_DURATIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor={`edit-invitees-${schedule.id}`}
                className="text-sm font-medium text-slate-300"
              >
                Invitee Emails (Comma separated)
              </label>
              <textarea
                id={`edit-invitees-${schedule.id}`}
                name="inviteeEmails"
                rows={2}
                placeholder="e.g. alice@example.com, bob@example.com"
                value={formData.inviteeEmails}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    inviteeEmails: e.target.value,
                  }))
                }
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors resize-none text-sm"
              />
            </div>

            <label className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={formData.notifyInvitees}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    notifyInvitees: e.target.checked,
                  }))
                }
                className="h-4 w-4 rounded border-slate-700 bg-slate-950 text-blue-600 focus:ring-blue-500"
              />
              Notify invitees with updated calendar invite
            </label>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditOpen(false)}
                disabled={isSaving}
                className="bg-slate-900 border-slate-800 text-slate-200 hover:bg-slate-800"
              >
                Close
              </Button>
              <Button
                type="submit"
                disabled={isSaving}
                className="bg-blue-600 hover:bg-blue-500 text-white font-semibold"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save Changes"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Cancel Meeting Confirmation Dialog */}
      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent className="sm:max-w-[420px] bg-slate-900 border-slate-800 text-slate-100">
          <DialogHeader>
            <DialogTitle>Cancel scheduled meeting?</DialogTitle>
            <DialogDescription className="text-slate-400">
              This will cancel{" "}
              <span className="font-semibold text-slate-200">
                {schedule.title}
              </span>
              , end the linked meeting room, and send cancellation (.ics) emails
              to any invitees.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCancelOpen(false)}
              disabled={isCancelling}
              className="bg-slate-900 border-slate-800 text-slate-200 hover:bg-slate-800"
            >
              Keep Meeting
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmCancel}
              disabled={isCancelling}
            >
              {isCancelling ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Cancelling...
                </>
              ) : (
                "Confirm Cancel"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
