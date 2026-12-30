"use client";

import type { RefObject } from "react";
import { MessageSquare, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { ChatMessage } from "@/components/meeting/types";

interface ChatSidebarProps {
  messages: ChatMessage[];
  userName: string;
  chatInput: string;
  onChatInputChange: (value: string) => void;
  onSendMessage: (e: React.FormEvent) => void;
  onClose: () => void;
  chatBottomRef: RefObject<HTMLDivElement>;
}

export function ChatSidebar({
  messages,
  userName,
  chatInput,
  onChatInputChange,
  onSendMessage,
  onClose,
  chatBottomRef,
}: ChatSidebarProps) {
  return (
    <div className="fixed inset-0 w-full md:static md:w-80 h-full bg-slate-900 md:border-l border-slate-800 flex flex-col justify-between z-40 animate-slide-in">
      <div className="p-4 border-b border-slate-850 flex items-center justify-between">
        <h3 className="font-bold text-sm text-slate-100 flex items-center gap-1.5">
          <MessageSquare className="h-4 w-4 text-blue-500" />
          Meeting Chat
        </h3>
        <Button
          onClick={onClose}
          variant="ghost"
          aria-label="Close chat"
          className="text-slate-500 hover:text-slate-300 p-1 h-fit"
        >
          Close
        </Button>
      </div>

      {/* Messages */}
      <ScrollArea className="flex-1 p-4 space-y-4">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-slate-500 pt-12">
            <MessageSquare className="h-8 w-8 text-slate-700 mb-2" />
            <p className="text-xs">
              No messages yet. Send a message to get started!
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((msg) => {
              const isMe = msg.senderName === userName;
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    isMe ? "items-end" : "items-start"
                  } space-y-1`}
                >
                  <span className="text-[10px] text-slate-500 font-medium">
                    {msg.senderName}
                  </span>
                  <div
                    className={`px-3 py-2 rounded-xl text-sm max-w-[240px] break-words ${
                      isMe
                        ? "bg-blue-600 text-white"
                        : "bg-slate-850 text-slate-100"
                    }`}
                  >
                    {msg.content}
                  </div>
                  <span className="text-[9px] text-slate-600">
                    {msg.sentAt.toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              );
            })}
            <div ref={chatBottomRef} />
          </div>
        )}
      </ScrollArea>

      {/* Chat Form */}
      <form
        onSubmit={onSendMessage}
        className="p-4 border-t border-slate-850 flex gap-2"
      >
        <input
          type="text"
          placeholder="Send message..."
          value={chatInput}
          onChange={(e) => onChatInputChange(e.target.value)}
          className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-blue-500"
        />
        <Button
          type="submit"
          size="icon"
          aria-label="Send message"
          className="bg-blue-600 hover:bg-blue-500 h-9 w-9"
        >
          <Send className="h-4 w-4" />
        </Button>
      </form>
    </div>
  );
}
