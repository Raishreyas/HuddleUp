"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRoomContext } from "@livekit/components-react";
import type { ApiChatMessage, ChatMessage } from "@/components/meeting/types";

interface UseMeetingChatOptions {
  roomId: string;
  userId: string;
  userName: string;
  chatOpen: boolean;
}

export function useMeetingChat({
  roomId,
  userId,
  userName,
  chatOpen,
}: UseMeetingChatOptions) {
  const room = useRoomContext();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [unreadCount, setUnreadCount] = useState(0);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  const chatOpenRef = useRef(chatOpen);
  chatOpenRef.current = chatOpen;

  useEffect(() => {
    let active = true;

    const fetchChatHistory = async () => {
      try {
        const response = await fetch(`/api/rooms/${roomId}/chat`);
        if (response.ok && active) {
          const data: ApiChatMessage[] = await response.json();
          const formatted: ChatMessage[] = data.map((msg) => ({
            id: msg.id,
            senderName:
              msg.sender?.name ||
              (msg.senderId === userId ? userName : "Participant"),
            content: msg.content,
            sentAt: new Date(msg.sentAt),
          }));
          setMessages(formatted);
        }
      } catch (err) {
        console.error("Error loading chat history:", err);
      }
    };

    fetchChatHistory();

    return () => {
      active = false;
    };
  }, [roomId, userId, userName]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, chatOpen]);

  const appendIncomingChatMessage = useCallback(
    (senderName: string, content: string) => {
      const newMsg: ChatMessage = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        senderName,
        content,
        sentAt: new Date(),
      };
      setMessages((prev) => [...prev, newMsg]);

      if (!chatOpenRef.current) {
        setUnreadCount((prev) => prev + 1);
      }
    },
    []
  );

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !room) return;

    const text = chatInput.trim();
    setChatInput("");

    const myMsg: ChatMessage = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      senderName: userName,
      content: text,
      sentAt: new Date(),
    };
    setMessages((prev) => [...prev, myMsg]);

    try {
      const encoder = new TextEncoder();
      const payload = encoder.encode(
        JSON.stringify({ type: "chat", senderName: userName, content: text })
      );
      await room.localParticipant.publishData(payload, { reliable: true });

      await fetch(`/api/rooms/${roomId}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: text }),
      });
    } catch (error) {
      console.error("Error sending message:", error);
    }
  };

  return {
    messages,
    chatInput,
    setChatInput,
    unreadCount,
    setUnreadCount,
    chatBottomRef,
    handleSendMessage,
    appendIncomingChatMessage,
  };
}
