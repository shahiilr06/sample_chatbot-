export type MessageRole = "user" | "assistant" | "system";

export type MessageFeedback = "like" | "dislike" | null;

export type ThemeMode = "light" | "dark" | "system";

export interface Attachment {
  id: string;
  name: string;
  type: string;
  size: number;
  previewUrl?: string;
  textContent?: string;
}

export interface Message {
  id: string;
  role: MessageRole;
  content: string;
  createdAt: number;
  attachments?: Attachment[];
  feedback?: MessageFeedback;
  isError?: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  messages: Message[];
  createdAt: number;
  updatedAt: number;
}

export interface UserSettings {
  displayName: string;
  systemPrompt: string;
  showTimestamps: boolean;
  showLineNumbers: boolean;
}
