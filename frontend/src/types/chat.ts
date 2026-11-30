export type MessageRole = "user" | "assistant" | "system";

export type MessageFeedback = "like" | "dislike" | null;

export type ThemeMode = "light" | "dark" | "system";

export type MemoryCategory = "fact" | "project" | "preference";

export interface SourceLink {
  title: string;
  url: string;
}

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
  toolUses?: string[];
  sources?: SourceLink[];
}

export interface Conversation {
  id: string;
  title: string;
  messages: Message[];
  createdAt: number;
  updatedAt: number;
  messagesLoaded?: boolean;
}

export interface MemoryItem {
  id: string;
  category: MemoryCategory;
  content: string;
  sourceConversationId?: string | null;
  importance: number;
  createdAt: number;
  updatedAt: number;
}

export interface MCPServerConfig {
  id: string;
  name: string;
  transport: "stdio" | "streamable_http";
  command?: string | null;
  args: string[];
  url?: string | null;
  env: Record<string, string>;
  enabled: boolean;
  createdAt: number;
}

export interface UserSettings {
  displayName: string;
  roleOrBio: string;
  techStack: string;
  preferredTone: string;
  systemPrompt: string;
  showTimestamps: boolean;
  showLineNumbers: boolean;
}
