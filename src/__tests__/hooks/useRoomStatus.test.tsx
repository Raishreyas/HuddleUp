import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useRoomStatus } from "@/hooks/useRoomStatus";

interface MockRoomResponse {
  status?: string;
  activeRecordingId?: string | null;
  activeBreakoutSessionId?: string | null;
  lobbyEnabled?: boolean;
  isLocked?: boolean;
  waiting?: Array<{ userId: string; user: { name: string } }>;
}

function createFetchMock(payload: MockRoomResponse | (() => MockRoomResponse), ok = true) {
  return vi.fn(async () => {
    const body = typeof payload === "function" ? payload() : payload;
    return {
      ok,
      json: async () => body,
    } as Response;
  });
}

describe("useRoomStatus", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("polls /api/rooms/[id] immediately and on a single 4s interval, clearing on unmount", async () => {
    const fetchMock = createFetchMock({ status: "active", activeRecordingId: null });
    vi.stubGlobal("fetch", fetchMock);

    const { unmount } = renderHook(() =>
      useRoomStatus({
        roomId: "room-123",
        isHost: false,
        isBreakoutActive: false,
        onRoomEnded: vi.fn(),
        onBreakoutEndedByPoll: vi.fn(),
      })
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith("/api/rooms/room-123");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3999);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);

    unmount();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(8000);
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("updates recording state and maps waiting participants to lobbyRequests for host", async () => {
    let pollCount = 0;
    const fetchMock = createFetchMock(() => {
      pollCount += 1;
      if (pollCount === 1) {
        return {
          status: "active",
          activeRecordingId: "rec-1",
          waiting: [
            { userId: "u-1", user: { name: "Alice" } },
            { userId: "u-2", user: { name: "Bob" } },
          ],
        };
      }
      return {
        status: "active",
        activeRecordingId: null,
        waiting: [],
      };
    });
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() =>
      useRoomStatus({
        roomId: "room-host",
        isHost: true,
        isBreakoutActive: false,
        onRoomEnded: vi.fn(),
        onBreakoutEndedByPoll: vi.fn(),
      })
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.isRecording).toBe(true);
    expect(result.current.recordingId).toBe("rec-1");
    expect(result.current.lobbyRequests).toEqual([
      { userId: "u-1", userName: "Alice" },
      { userId: "u-2", userName: "Bob" },
    ]);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(4000);
    });

    expect(result.current.isRecording).toBe(false);
    expect(result.current.recordingId).toBeNull();
    expect(result.current.lobbyRequests).toEqual([]);
  });

  it("does not populate lobbyRequests when isHost is false", async () => {
    const fetchMock = createFetchMock({
      status: "active",
      activeRecordingId: null,
      waiting: [{ userId: "u-1", user: { name: "Alice" } }],
    });
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() =>
      useRoomStatus({
        roomId: "room-guest",
        isHost: false,
        isBreakoutActive: false,
        onRoomEnded: vi.fn(),
        onBreakoutEndedByPoll: vi.fn(),
      })
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.lobbyRequests).toEqual([]);
  });

  it("calls onRoomEnded when status is ended", async () => {
    const onRoomEnded = vi.fn();
    const fetchMock = createFetchMock({ status: "ended" });
    vi.stubGlobal("fetch", fetchMock);

    renderHook(() =>
      useRoomStatus({
        roomId: "room-ended",
        isHost: false,
        isBreakoutActive: false,
        onRoomEnded,
        onBreakoutEndedByPoll: vi.fn(),
      })
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(onRoomEnded).toHaveBeenCalledTimes(1);
  });

  it("calls onBreakoutEndedByPoll only when isBreakoutActive is true and activeBreakoutSessionId is null", async () => {
    const onBreakoutEndedByPoll = vi.fn();
    let activeBreakoutSessionId: string | null = "bo-1";

    const fetchMock = createFetchMock(() => ({
      status: "active",
      activeRecordingId: null,
      activeBreakoutSessionId,
    }));
    vi.stubGlobal("fetch", fetchMock);

    const { rerender } = renderHook(
      ({ isBreakoutActive }: { isBreakoutActive: boolean }) =>
        useRoomStatus({
          roomId: "room-bo",
          isHost: false,
          isBreakoutActive,
          onRoomEnded: vi.fn(),
          onBreakoutEndedByPoll,
        }),
      { initialProps: { isBreakoutActive: true } }
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(onBreakoutEndedByPoll).not.toHaveBeenCalled();

    activeBreakoutSessionId = null;
    rerender({ isBreakoutActive: false });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4000);
    });
    expect(onBreakoutEndedByPoll).not.toHaveBeenCalled();

    rerender({ isBreakoutActive: true });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4000);
    });
    expect(onBreakoutEndedByPoll).toHaveBeenCalledTimes(1);
  });

  it("initializes lobbyEnabled to true and isLocked to false, updates from polling, and supports setters", async () => {
    const fetchMock = createFetchMock({
      status: "active",
      activeRecordingId: null,
      lobbyEnabled: false,
      isLocked: true,
    });
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() =>
      useRoomStatus({
        roomId: "room-controls",
        isHost: false,
        isBreakoutActive: false,
        onRoomEnded: vi.fn(),
        onBreakoutEndedByPoll: vi.fn(),
      })
    );

    expect(result.current.lobbyEnabled).toBe(true);
    expect(result.current.isLocked).toBe(false);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.lobbyEnabled).toBe(false);
    expect(result.current.isLocked).toBe(true);

    act(() => {
      result.current.setLobbyEnabled(true);
      result.current.setIsLocked(false);
    });

    expect(result.current.lobbyEnabled).toBe(true);
    expect(result.current.isLocked).toBe(false);
  });
});
