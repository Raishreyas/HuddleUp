import { act, renderHook, waitFor } from "@testing-library/react";
import type { FormEvent } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiChatMessage } from "@/components/meeting/types";

const publishDataMock = vi.fn();

vi.mock("@livekit/components-react", () => ({
  useRoomContext: () => ({
    localParticipant: {
      publishData: publishDataMock,
    },
  }),
}));

import { useMeetingChat } from "@/hooks/useMeetingChat";

describe("useMeetingChat", () => {
  beforeEach(() => {
    publishDataMock.mockReset();
    publishDataMock.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("loads chat history and maps sender names with userName and Participant fallbacks", async () => {
    const history: ApiChatMessage[] = [
      {
        id: "m-1",
        senderId: "u-2",
        content: "Hi team",
        sentAt: "2026-01-01T10:00:00.000Z",
        sender: { name: "Alice" },
      },
      {
        id: "m-2",
        senderId: "u-1",
        content: "My own message",
        sentAt: "2026-01-01T10:01:00.000Z",
      },
      {
        id: "m-3",
        senderId: "u-3",
        content: "Unknown sender",
        sentAt: "2026-01-01T10:02:00.000Z",
      },
    ];

    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => history,
    })) as unknown as typeof fetch;
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() =>
      useMeetingChat({
        roomId: "room-1",
        userId: "u-1",
        userName: "Jane Doe",
        chatOpen: false,
      })
    );

    await waitFor(() => {
      expect(result.current.messages).toHaveLength(3);
    });

    expect(fetchMock).toHaveBeenCalledWith("/api/rooms/room-1/chat");
    expect(result.current.messages.map((m) => m.senderName)).toEqual([
      "Alice",
      "Jane Doe",
      "Participant",
    ]);
    expect(result.current.messages[0].sentAt).toBeInstanceOf(Date);
  });

  it("appends incoming messages and increments unreadCount only when chatOpen is false", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => [],
    })) as unknown as typeof fetch;
    vi.stubGlobal("fetch", fetchMock);

    const { result, rerender } = renderHook(
      ({ chatOpen }: { chatOpen: boolean }) =>
        useMeetingChat({
          roomId: "room-2",
          userId: "u-1",
          userName: "Jane Doe",
          chatOpen,
        }),
      { initialProps: { chatOpen: false } }
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    act(() => {
      result.current.appendIncomingChatMessage("Alice", "Hello");
    });

    expect(result.current.messages).toHaveLength(1);
    expect(result.current.messages[0]).toMatchObject({
      senderName: "Alice",
      content: "Hello",
    });
    expect(result.current.unreadCount).toBe(1);

    rerender({ chatOpen: true });

    act(() => {
      result.current.appendIncomingChatMessage("Bob", "While open");
    });

    expect(result.current.messages).toHaveLength(2);
    expect(result.current.unreadCount).toBe(1);
  });

  it("sends trimmed message via publishData and POST /api/rooms/[id]/chat", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "/api/rooms/room-3/chat") {
        return {
          ok: true,
          json: async () => [],
        } as Response;
      }
      return { ok: false } as Response;
    });
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() =>
      useMeetingChat({
        roomId: "room-3",
        userId: "u-1",
        userName: "Jane Doe",
        chatOpen: true,
      })
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    act(() => {
      result.current.setChatInput("   Hello world!   ");
    });

    const preventDefault = vi.fn();
    const fakeEvent = { preventDefault } as unknown as FormEvent;

    await act(async () => {
      await result.current.handleSendMessage(fakeEvent);
    });

    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(result.current.chatInput).toBe("");
    expect(result.current.messages).toHaveLength(1);
    expect(result.current.messages[0]).toMatchObject({
      senderName: "Jane Doe",
      content: "Hello world!",
    });

    expect(publishDataMock).toHaveBeenCalledTimes(1);
    const [encodedPayload, options] = publishDataMock.mock.calls[0];
    const decoded = JSON.parse(new TextDecoder().decode(encodedPayload));
    expect(decoded).toEqual({
      type: "chat",
      senderName: "Jane Doe",
      content: "Hello world!",
    });
    expect(options).toEqual({ reliable: true });

    expect(fetchMock).toHaveBeenCalledWith("/api/rooms/room-3/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: "Hello world!" }),
    });
  });

  it("does not publish or post when chatInput is whitespace only", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => [],
    })) as unknown as typeof fetch;
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() =>
      useMeetingChat({
        roomId: "room-4",
        userId: "u-1",
        userName: "Jane Doe",
        chatOpen: true,
      })
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    act(() => {
      result.current.setChatInput("   ");
    });

    const preventDefault = vi.fn();
    await act(async () => {
      await result.current.handleSendMessage({
        preventDefault,
      } as unknown as FormEvent);
    });

    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(publishDataMock).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
