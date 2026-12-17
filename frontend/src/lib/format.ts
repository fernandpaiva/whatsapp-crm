import type { ContactStatus, Message } from "./types";

export const STATUS_LABEL: Record<ContactStatus, string> = {
  New: "Novo",
  InProgress: "Em atendimento",
  Closed: "Fechado",
};

export const STATUS_ORDER: ContactStatus[] = ["New", "InProgress", "Closed"];

export function formatPhone(digits: string): string {
  const d = digits.startsWith("55") && digits.length > 11 ? digits.slice(2) : digits;
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return digits;
}

export function onlyDigits(value: string): string {
  return value.replace(/\D/g, "");
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

/** Hora se for hoje, senão a data (como a lista do WhatsApp). */
export function formatListDate(iso: string): string {
  const date = new Date(iso);
  const today = new Date();
  return date.toDateString() === today.toDateString()
    ? formatTime(iso)
    : date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

/** Junta mensagens sem duplicar: a mesma mensagem pode chegar pela resposta HTTP e pelo SignalR. */
export function mergeMessages(current: Message[], incoming: Message[]): Message[] {
  const byId = new Map(current.map((m) => [m.id, m]));
  for (const m of incoming) byId.set(m.id, m);
  return [...byId.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id - b.id);
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?";
}
