import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PollsSidebar } from "@/components/meeting/PollsSidebar";
import type { MeetingPoll } from "@/components/meeting/types";

function makePoll(overrides: Partial<MeetingPoll> = {}): MeetingPoll {
  return {
    id: "poll-1",
    question: "Where should we eat?",
    options: [
      { id: "opt-1", text: "Pizza" },
      { id: "opt-2", text: "Sushi" },
    ],
    votes: {},
    isClosed: false,
    createdAt: "2027-01-02T12:00:00.000Z",
    createdBy: "host-1",
    ...overrides,
  };
}

describe("PollsSidebar", () => {
  it("renders Create Poll form only for host and calls onClose when Close polls is clicked", () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <PollsSidebar
        polls={[]}
        localIdentity="user-1"
        isHost={false}
        onCreatePoll={vi.fn()}
        onVotePoll={vi.fn()}
        onClosePoll={vi.fn()}
        onClose={onClose}
      />
    );

    expect(
      screen.queryByLabelText("Poll question")
    ).not.toBeInTheDocument();
    expect(screen.getByText("No polls yet.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Close polls" }));
    expect(onClose).toHaveBeenCalledTimes(1);

    rerender(
      <PollsSidebar
        polls={[]}
        localIdentity="host-1"
        isHost={true}
        onCreatePoll={vi.fn()}
        onVotePoll={vi.fn()}
        onClosePoll={vi.fn()}
        onClose={onClose}
      />
    );

    expect(screen.getByLabelText("Poll question")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Launch Poll" })
    ).toBeDisabled();
  });

  it("allows host to add/remove options (2-6), submit trimmed poll, and resets form", () => {
    const onCreatePoll = vi.fn();
    render(
      <PollsSidebar
        polls={[]}
        localIdentity="host-1"
        isHost={true}
        onCreatePoll={onCreatePoll}
        onVotePoll={vi.fn()}
        onClosePoll={vi.fn()}
        onClose={vi.fn()}
      />
    );

    expect(
      screen.queryByRole("button", { name: /Remove option/i })
    ).not.toBeInTheDocument();

    const addOptionBtn = screen.getByRole("button", { name: /Add option/i });
    fireEvent.click(addOptionBtn);
    fireEvent.click(addOptionBtn);
    fireEvent.click(addOptionBtn);
    fireEvent.click(addOptionBtn);

    expect(screen.getByLabelText("Option 6")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Add option/i })
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Remove option 6" }));
    expect(screen.queryByLabelText("Option 6")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Add option/i })
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Poll question"), {
      target: { value: "  Best framework?  " },
    });
    fireEvent.change(screen.getByLabelText("Option 1"), {
      target: { value: "  Next.js  " },
    });
    fireEvent.change(screen.getByLabelText("Option 2"), {
      target: { value: "  Remix  " },
    });

    const launchBtn = screen.getByRole("button", { name: "Launch Poll" });
    expect(launchBtn).toBeEnabled();
    fireEvent.click(launchBtn);

    expect(onCreatePoll).toHaveBeenCalledTimes(1);
    expect(onCreatePoll).toHaveBeenCalledWith("Best framework?", [
      "Next.js",
      "Remix",
    ]);
    expect(screen.getByLabelText("Poll question")).toHaveValue("");
    expect(screen.getByLabelText("Option 1")).toHaveValue("");
    expect(screen.getByLabelText("Option 2")).toHaveValue("");
  });

  it("renders live tallies, invokes onVotePoll when unvoted, and disables options after voting", () => {
    const onVotePoll = vi.fn();
    const unvotedPoll = makePoll({
      votes: {
        "user-2": "opt-1",
        "user-3": "opt-2",
      },
    });

    const { rerender } = render(
      <PollsSidebar
        polls={[unvotedPoll]}
        localIdentity="user-1"
        isHost={false}
        onCreatePoll={vi.fn()}
        onVotePoll={onVotePoll}
        onClosePoll={vi.fn()}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByText("2 votes")).toBeInTheDocument();
    expect(screen.getAllByText("1 (50%)")).toHaveLength(2);

    const pizzaButton = screen.getByRole("button", { name: /Pizza/i });
    const sushiButton = screen.getByRole("button", { name: /Sushi/i });
    expect(pizzaButton).toBeEnabled();
    expect(sushiButton).toBeEnabled();

    fireEvent.click(pizzaButton);
    expect(onVotePoll).toHaveBeenCalledTimes(1);
    expect(onVotePoll).toHaveBeenCalledWith("poll-1", "opt-1");

    const votedPoll = makePoll({
      votes: {
        "user-1": "opt-1",
        "user-2": "opt-1",
        "user-3": "opt-2",
      },
    });

    rerender(
      <PollsSidebar
        polls={[votedPoll]}
        localIdentity="user-1"
        isHost={false}
        onCreatePoll={vi.fn()}
        onVotePoll={onVotePoll}
        onClosePoll={vi.fn()}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByText("3 votes")).toBeInTheDocument();
    expect(screen.getByText("2 (67%)")).toBeInTheDocument();
    expect(screen.getByText("1 (33%)")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Pizza/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Sushi/i })).toBeDisabled();
  });

  it("allows host to close an open poll and hides Close Poll and disables voting when closed", () => {
    const onClosePoll = vi.fn();
    const openPoll = makePoll({
      votes: { "user-2": "opt-1" },
      isClosed: false,
    });

    const { rerender } = render(
      <PollsSidebar
        polls={[openPoll]}
        localIdentity="host-1"
        isHost={true}
        onCreatePoll={vi.fn()}
        onVotePoll={vi.fn()}
        onClosePoll={onClosePoll}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByText("1 vote")).toBeInTheDocument();
    expect(screen.getByText("1 (100%)")).toBeInTheDocument();
    expect(screen.queryByText("Closed")).not.toBeInTheDocument();

    const closePollBtn = screen.getByRole("button", { name: "Close Poll" });
    fireEvent.click(closePollBtn);
    expect(onClosePoll).toHaveBeenCalledTimes(1);
    expect(onClosePoll).toHaveBeenCalledWith("poll-1");

    rerender(
      <PollsSidebar
        polls={[{ ...openPoll, isClosed: true }]}
        localIdentity="host-1"
        isHost={true}
        onCreatePoll={vi.fn()}
        onVotePoll={vi.fn()}
        onClosePoll={onClosePoll}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByText("Closed")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Pizza/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Sushi/i })).toBeDisabled();
    expect(
      screen.queryByRole("button", { name: "Close Poll" })
    ).not.toBeInTheDocument();
  });
});
