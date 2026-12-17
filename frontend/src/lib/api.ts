import type { AiAssist, ContactStatus, ContactSummary, Message } from "./types";

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5080";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  if (!res.ok) {
    // ASP.NET devolve ProblemDetails: usa o detalhe/erros de validação quando houver.
    const body = await res.json().catch(() => null);
    const validation = body?.errors ? Object.values(body.errors).flat().join(" ") : null;
    throw new ApiError(res.status, validation || body?.detail || body?.title || `Erro ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  // Simulador (faz o papel do WhatsApp)
  sendFromWhatsapp: (name: string, phone: string, text: string) =>
    request<Message>("/api/webhook/whatsapp", { method: "POST", body: JSON.stringify({ name, phone, text }) }),
  conversation: (phone: string) =>
    request<Message[]>(`/api/simulator/conversation?phone=${encodeURIComponent(phone)}`),

  // CRM
  contacts: () => request<ContactSummary[]>("/api/contacts"),
  messages: (contactId: number) => request<Message[]>(`/api/contacts/${contactId}/messages`),
  reply: (contactId: number, text: string) =>
    request<Message>(`/api/contacts/${contactId}/messages`, { method: "POST", body: JSON.stringify({ text }) }),
  updateStatus: (contactId: number, status: ContactStatus) =>
    request<ContactSummary>(`/api/contacts/${contactId}/status`, { method: "PATCH", body: JSON.stringify({ status }) }),

  // IA
  aiStatus: () => request<{ enabled: boolean }>("/api/ai/status"),
  aiAssist: (contactId: number) => request<AiAssist>(`/api/ai/contacts/${contactId}/assist`, { method: "POST" }),
};
