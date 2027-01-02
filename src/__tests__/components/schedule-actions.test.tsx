import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ScheduleActions from "@/components/ScheduleActions";

const mockRefresh = vi.fn();
const mockPush = vi.fn();
const mockToast = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: mockRefresh,
    push: mockPush,
  }),
}));

vi.mock("@/components/ui/use-toast", () => ({
  useToast: () => ({
    toast: mockToast,
  }),
}));

const baseSchedule = {
  id: "sched-1",
  title: "Weekly Product Sync",
  startAt: "2027-06-15T14:00:00.000Z",
  endAt: "2027-06-15T14:30:00.000Z",
  inviteeEmails: ["alice@example.com", "bob@example.com"],
};

describe("ScheduleActions", () => {
  const mockFetch = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", mockFetch);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders Edit, Resend Invites, and Cancel buttons when invitees exist, and hides Resend when empty", () => {
    const { rerender } = render(<ScheduleActions schedule={baseSchedule} />);

    expect(
      screen.getByRole("button", { name: "Edit meeting Weekly Product Sync" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Resend invites for Weekly Product Sync" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Cancel meeting Weekly Product Sync" })
    ).toBeInTheDocument();

    rerender(
      <ScheduleActions
        schedule={{ ...baseSchedule, inviteeEmails: [] }}
      />
    );

    expect(
      screen.queryByRole("button", { name: "Resend invites for Weekly Product Sync" })
    ).toBeNull();
  });

  it("pre-populates Edit dialog, submits PATCH /api/schedule/[id], shows toast, and refreshes router", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        id: "sched-1",
        title: "Updated Sync",
        inviteDelivery: { status: "sent", sentCount: 2, failedEmails: [] },
      }),
    });

    render(<ScheduleActions schedule={baseSchedule} />);

    fireEvent.click(
      screen.getByRole("button", { name: "Edit meeting Weekly Product Sync" })
    );

    const titleInput = screen.getByLabelText("Meeting Title") as HTMLInputElement;
    expect(titleInput.value).toBe("Weekly Product Sync");

    const inviteesInput = screen.getByLabelText(
      "Invitee Emails (Comma separated)"
    ) as HTMLTextAreaElement;
    expect(inviteesInput.value).toBe("alice@example.com, bob@example.com");

    const notifyCheckbox = screen.getByRole("checkbox") as HTMLInputElement;
    expect(notifyCheckbox.checked).toBe(true);

    fireEvent.change(titleInput, { target: { value: "Updated Sync" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(
        "/api/schedule/sched-1",
        expect.objectContaining({
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
        })
      );
    });

    const patchCall = mockFetch.mock.calls[0];
    const parsedBody = JSON.parse(patchCall[1].body);
    expect(parsedBody.title).toBe("Updated Sync");
    expect(parsedBody.notifyInvitees).toBe(true);
    expect(parsedBody.inviteeEmails).toBe("alice@example.com, bob@example.com");

    await waitFor(() => {
      expect(mockToast).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Meeting updated",
          variant: "success",
        })
      );
      expect(mockRefresh).toHaveBeenCalled();
    });
  });

  it("calls POST /api/schedule/[id]/resend and shows delivery toast", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        inviteDelivery: { status: "sent", sentCount: 2, failedEmails: [] },
      }),
    });

    render(<ScheduleActions schedule={baseSchedule} />);

    fireEvent.click(
      screen.getByRole("button", { name: "Resend invites for Weekly Product Sync" })
    );

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith("/api/schedule/sched-1/resend", {
        method: "POST",
      });
      expect(mockToast).toHaveBeenCalledWith({
        title: "Invites resent",
        description: "Calendar invites resent to 2 invitee(s).",
        variant: "success",
      });
    });
  });

  it("opens Cancel confirmation dialog, calls DELETE /api/schedule/[id], redirects when configured, and refreshes", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        deleted: true,
        id: "sched-1",
        inviteDelivery: { status: "skipped", sentCount: 0, failedEmails: [] },
      }),
    });

    render(
      <ScheduleActions
        schedule={baseSchedule}
        redirectAfterDelete="/dashboard"
      />
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Cancel meeting Weekly Product Sync" })
    );

    const confirmButton = await screen.findByRole("button", {
      name: "Confirm Cancel",
    });
    fireEvent.click(confirmButton);

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith("/api/schedule/sched-1", {
        method: "DELETE",
      });
      expect(mockToast).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Meeting cancelled",
        })
      );
      expect(mockPush).toHaveBeenCalledWith("/dashboard");
      expect(mockRefresh).toHaveBeenCalled();
    });
  });

  it("displays destructive toast when API request returns !res.ok", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({ error: "Forbidden" }),
    });

    render(<ScheduleActions schedule={baseSchedule} />);

    fireEvent.click(
      screen.getByRole("button", { name: "Resend invites for Weekly Product Sync" })
    );

    await waitFor(() => {
      expect(mockToast).toHaveBeenCalledWith({
        title: "Resend failed",
        description: "Forbidden",
        variant: "destructive",
      });
    });
  });
});
