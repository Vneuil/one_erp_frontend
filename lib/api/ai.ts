import { apiClient, ApiResponse } from "./client";

export interface AiProviderInfo {
  id: string;
  name: string;
  defaultModel: string;
}

export interface AiSettings {
  provider: string;
  model: string;
  hasApiKey: boolean;
  writeEnabled: boolean;
  dailyTokenBudget: number;
  memoryMessages: number;
  keyHint: string;
  providers: AiProviderInfo[];
}

export interface AiChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface AiConversation {
  id: string;
  title: string;
  lastMessageAt: string;
}

export interface AiStoredMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

export interface AiAuditLog {
  id: string;
  createdAt: string;
  userEmail: string;
  userName: string;
  channel: string;
  source?: string;
  event: string;
  tool?: string;
  args?: string;
  status: string;
  error?: string;
  actionId?: string;
  entityLabel?: string;
  provider?: string;
  model?: string;
  durationMs?: number;
}

export interface AiActionLine {
  label: string;
  before?: string;
  after?: string;
}

export interface AiAction {
  id: string;
  conversationId?: string;
  tool: string;
  module: string;
  action: "create" | "edit" | "delete";
  risk: "normal" | "high";
  summary: string;
  lines: AiActionLine[];
  status: "pending" | "executing" | "executed" | "failed" | "cancelled" | "expired";
  expiresAt: string;
  needsPhrase: boolean;
  phraseHint?: string;
  resultMessage?: string;
}

export interface AiTelegramConfig {
  enabled: boolean;
  writeEnabled: boolean;
  hasToken: boolean;
  botUsername: string;
  webhookUrl?: string;
}

export interface AiWhatsAppConfig {
  available: boolean;
  enabled: boolean;
  writeEnabled: boolean;
  number?: string;
}

export interface AiChannelIdentity {
  id: string;
  channel: string;
  externalId: string;
  externalName: string;
  verifiedAt: string;
  userId: string;
}

export interface McpToken {
  id: string;
  name: string;
  hint: string;
  createdAt: string;
  lastUsedAt: string | null;
  expiresAt: string | null;
  mine?: boolean;
}

export const aiApi = {
  listMcpTokens: async (): Promise<ApiResponse<McpToken[]>> => apiClient<McpToken[]>("/ai/mcp-tokens"),

  createMcpToken: async (name: string, expiresInDays = 90): Promise<ApiResponse<{ token: McpToken; secret: string }>> =>
    apiClient<{ token: McpToken; secret: string }>("/ai/mcp-tokens", { method: "POST", body: JSON.stringify({ name, expiresInDays }) }),

  usage: async (): Promise<ApiResponse<{ today: { tokensIn: number; tokensOut: number; turns: number }; dailyTokenBudget: number }>> =>
    apiClient<{ today: { tokensIn: number; tokensOut: number; turns: number }; dailyTokenBudget: number }>("/ai/usage"),

  revokeMcpToken: async (id: string): Promise<ApiResponse<null>> =>
    apiClient<null>(`/ai/mcp-tokens/${id}`, { method: "DELETE" }),

  getSettings: async (): Promise<ApiResponse<AiSettings>> => apiClient<AiSettings>("/ai/settings"),

  saveSettings: async (
    provider: string,
    model: string,
    apiKey: string,
    writeEnabled?: boolean,
    dailyTokenBudget?: number,
    memoryMessages?: number,
  ): Promise<ApiResponse<AiSettings>> =>
    apiClient<AiSettings>("/ai/settings", {
      method: "PUT",
      body: JSON.stringify({ provider, model, apiKey, writeEnabled, dailyTokenBudget, memoryMessages }),
    }),

  getTelegram: async (): Promise<ApiResponse<AiTelegramConfig>> => apiClient<AiTelegramConfig>("/ai/telegram"),

  saveTelegram: async (body: { botToken?: string; enabled?: boolean; writeEnabled?: boolean }): Promise<ApiResponse<AiTelegramConfig>> =>
    apiClient<AiTelegramConfig>("/ai/telegram", { method: "PUT", body: JSON.stringify(body) }),

  listChannels: async (
    all = false,
  ): Promise<ApiResponse<{ telegram: AiTelegramConfig; whatsapp: AiWhatsAppConfig; identities: AiChannelIdentity[] }>> =>
    apiClient<{ telegram: AiTelegramConfig; whatsapp: AiWhatsAppConfig; identities: AiChannelIdentity[] }>(
      `/ai/channels${all ? "?all=1" : ""}`,
    ),

  getWhatsApp: async (): Promise<ApiResponse<AiWhatsAppConfig>> => apiClient<AiWhatsAppConfig>("/ai/whatsapp"),

  saveWhatsApp: async (body: { enabled?: boolean; writeEnabled?: boolean }): Promise<ApiResponse<AiWhatsAppConfig>> =>
    apiClient<AiWhatsAppConfig>("/ai/whatsapp", { method: "PUT", body: JSON.stringify(body) }),

  createWhatsAppLinkCode: async (): Promise<
    ApiResponse<{ code: string; expiresAt: string; number: string; message: string; deepLink?: string }>
  > => apiClient<{ code: string; expiresAt: string; number: string; message: string; deepLink?: string }>("/ai/channels/whatsapp/link-code", { method: "POST" }),

  createTelegramLinkCode: async (): Promise<ApiResponse<{ code: string; expiresAt: string; botUsername: string; deepLink: string }>> =>
    apiClient<{ code: string; expiresAt: string; botUsername: string; deepLink: string }>("/ai/channels/telegram/link-code", { method: "POST" }),

  revokeChannel: async (id: string): Promise<ApiResponse<null>> => apiClient<null>(`/ai/channels/${id}/revoke`, { method: "POST" }),

  listActions: async (conversationId: string): Promise<ApiResponse<AiAction[]>> =>
    apiClient<AiAction[]>(`/ai/actions?conversationId=${conversationId}`),

  confirmAction: async (id: string, phrase?: string): Promise<ApiResponse<{ message: string }>> =>
    apiClient<{ message: string }>(`/ai/actions/${id}/confirm`, { method: "POST", body: JSON.stringify({ phrase: phrase ?? "" }) }),

  cancelAction: async (id: string): Promise<ApiResponse<null>> =>
    apiClient<null>(`/ai/actions/${id}/cancel`, { method: "POST" }),

  testConnection: async (): Promise<ApiResponse<{ reply: string }>> =>
    apiClient<{ reply: string }>("/ai/settings/test", { method: "POST" }),

  chat: async (message: string, conversationId?: string): Promise<ApiResponse<{ reply: string; conversationId: string; title: string; actions?: AiAction[] }>> =>
    apiClient<{ reply: string; conversationId: string; title: string; actions?: AiAction[] }>("/ai/chat", {
      method: "POST",
      body: JSON.stringify({ message, conversationId: conversationId ?? "" }),
    }),

  listConversations: async (): Promise<ApiResponse<AiConversation[]>> => apiClient<AiConversation[]>("/ai/conversations"),

  conversationMessages: async (id: string): Promise<ApiResponse<AiStoredMessage[]>> =>
    apiClient<AiStoredMessage[]>(`/ai/conversations/${id}/messages`),

  deleteConversation: async (id: string): Promise<ApiResponse<null>> =>
    apiClient<null>(`/ai/conversations/${id}`, { method: "DELETE" }),

  auditLogs: async (params: Record<string, string> = {}): Promise<ApiResponse<{ items: AiAuditLog[]; total: number }>> => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
    return apiClient<{ items: AiAuditLog[]; total: number }>(`/ai/audit-logs${qs ? `?${qs}` : ""}`);
  },
};
