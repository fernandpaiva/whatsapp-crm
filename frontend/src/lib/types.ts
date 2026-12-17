// Espelho dos DTOs do back-end (WhatsappCrm.Api/DTOs).

export type ContactStatus = "New" | "InProgress" | "Closed";
export type MessageDirection = "Inbound" | "Outbound";

export interface Message {
  id: number;
  contactId: number;
  direction: MessageDirection; // Inbound = cliente -> empresa
  text: string;
  createdAt: string;
}

export interface ContactSummary {
  id: number;
  name: string;
  phone: string;
  status: ContactStatus;
  lastMessageAt: string;
  lastMessage: string | null;
}

export interface AiAssist {
  summary: string;
  intent: string;
  suggestedReply: string;
  suggestedStatus: ContactStatus;
}
