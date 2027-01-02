export interface ChatMessage {
  id: string;
  senderName: string;
  content: string;
  sentAt: Date;
}

export interface LobbyRequest {
  userId: string;
  userName: string;
  avatarUrl?: string;
}

export interface BreakoutRoomConfig {
  name: string;
  participants: string[];
}

export interface ApiChatMessage {
  id: string;
  senderId: string;
  content: string;
  sentAt: string;
  sender?: {
    name: string;
  };
}

export interface ApiWaitingParticipant {
  userId: string;
  user: {
    name: string;
  };
}

export interface BreakoutTokenTarget {
  token: string;
  roomName: string;
  livekitRoomName?: string;
}

export const REACTION_EMOJIS = ["👍", "👏", "❤️", "😂", "🎉", "😮"] as const;

export interface FloatingReaction {
  id: string;
  senderName: string;
  emoji: string;
}

export interface PollOption {
  id: string;
  text: string;
}

export interface MeetingPoll {
  id: string;
  question: string;
  options: PollOption[];
  /** Maps voterIdentity -> optionId */
  votes: Record<string, string>;
  isClosed: boolean;
  createdAt: string;
  createdBy: string;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
