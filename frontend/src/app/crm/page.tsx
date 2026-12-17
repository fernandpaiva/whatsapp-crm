"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ExternalLink, Sparkles } from "lucide-react";
import { ConnectionDot } from "@/components/ConnectionDot";
import { StatusBadge } from "@/components/StatusBadge";
import { WhatsappIcon } from "@/components/WhatsappIcon";
import { api } from "@/lib/api";
import { STATUS_LABEL, STATUS_ORDER, formatListDate, formatPhone, formatTime, initials, mergeMessages } from "@/lib/format";
import type { AiAssist, ContactStatus, ContactSummary, Message } from "@/lib/types";
import { useChatHub } from "@/lib/useChatHub";

type Filter = "All" | ContactStatus;

/** Tela do CRM: contatos à esquerda, conversa à direita, tudo atualizando em tempo real. */
export default function CrmPage() {
  const [contacts, setContacts] = useState<ContactSummary[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [unread, setUnread] = useState<Record<number, number>>({});
  const [filter, setFilter] = useState<Filter>("All");
  const [search, setSearch] = useState("");
  const [aiEnabled, setAiEnabled] = useState(false);

  // Qual conversa está aberta agora, para o código que roda depois de uma espera (SignalR e API).
  const selectedRef = useRef<number | null>(null);

  const upsertContact = useCallback((c: ContactSummary) => {
    setContacts((cur) =>
      [c, ...cur.filter((x) => x.id !== c.id)].sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt)),
    );
  }, []);

  // Se o atendente já trocou de conversa quando a resposta chega, ela é descartada.
  const loadMessages = useCallback(async (id: number) => {
    const history = await api.messages(id);
    if (selectedRef.current !== id) return;
    setMessages((cur) => mergeMessages(cur, history));
    setLoadError(false);
  }, []);

  const status = useChatHub({
    connectionKey: "crm",
    // A cada (re)conexão: entra no grupo e recarrega a lista, para não perder nada do período offline.
    onConnected: useCallback(async (conn) => {
      await conn.invoke("JoinCrm");
      setContacts(await api.contacts());
      if (selectedRef.current) await loadMessages(selectedRef.current);
    }, [loadMessages]),
    onMessageCreated: (m, c) => {
      upsertContact(c);
      if (m.contactId === selectedRef.current) {
        setMessages((cur) => mergeMessages(cur, [m]));
      } else if (m.direction === "Inbound") {
        setUnread((u) => ({ ...u, [m.contactId]: (u[m.contactId] ?? 0) + 1 }));
      }
    },
    onContactUpdated: upsertContact,
  });

  useEffect(() => {
    api.aiStatus().then((s) => setAiEnabled(s.enabled)).catch(() => setAiEnabled(false));
  }, []);

  async function open(id: number) {
    selectedRef.current = id;
    setSelectedId(id);
    setMessages([]);
    setLoadError(false);
    setUnread((u) => ({ ...u, [id]: 0 }));
    try {
      await loadMessages(id);
    } catch {
      if (selectedRef.current === id) setLoadError(true);
    }
  }

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { All: contacts.length, New: 0, InProgress: 0, Closed: 0 };
    contacts.forEach((x) => c[x.status]++);
    return c;
  }, [contacts]);

  const visible = contacts.filter((c) => {
    if (filter !== "All" && c.status !== filter) return false;
    const q = search.trim().toLowerCase();
    return !q || c.name.toLowerCase().includes(q) || c.phone.includes(q.replace(/\D/g, "") || "\u0000");
  });

  const selected = contacts.find((c) => c.id === selectedId) ?? null;

  return (
    <main className="flex h-screen bg-zinc-100 text-zinc-900">
      <aside className="flex w-[360px] shrink-0 flex-col border-r border-zinc-200 bg-white">
        <div className="border-b border-zinc-200 px-4 py-3">
          <div className="flex items-center justify-between">
            <h1 className="text-lg font-semibold">CRM · Conversas</h1>
            <Link href="/whatsapp" target="_blank" className="flex items-center gap-1 text-xs text-emerald-700 hover:underline">
              <WhatsappIcon className="h-3.5 w-3.5" /> Simulador <ExternalLink className="h-3 w-3" />
            </Link>
          </div>
          <ConnectionDot status={status} />
          <input
            className="mt-3 w-full rounded-lg bg-zinc-100 px-3 py-2 text-sm outline-none"
            placeholder="Buscar por nome ou telefone"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="mt-3 flex flex-wrap gap-1.5">
            {(["All", ...STATUS_ORDER] as Filter[]).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`rounded-full px-2.5 py-1 text-xs ${
                  filter === f ? "bg-emerald-700 text-white" : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200"
                }`}
              >
                {f === "All" ? "Todos" : STATUS_LABEL[f]} ({counts[f]})
              </button>
            ))}
          </div>
        </div>

        <ul className="flex-1 overflow-y-auto">
          {visible.length === 0 && (
            <li className="p-6 text-center text-sm text-zinc-500">
              {contacts.length === 0 ? "Nenhuma conversa ainda. Mande uma mensagem pelo simulador." : "Nada neste filtro."}
            </li>
          )}
          {visible.map((c) => (
            <li key={c.id}>
              <button
                onClick={() => open(c.id)}
                className={`flex w-full items-center gap-3 border-b border-zinc-100 px-4 py-3 text-left hover:bg-zinc-50 ${
                  c.id === selectedId ? "bg-emerald-50" : ""
                }`}
              >
                <Avatar name={c.name} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium">{c.name}</span>
                    <span className="shrink-0 text-[11px] text-zinc-500">{formatListDate(c.lastMessageAt)}</span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between gap-2">
                    <span className="truncate text-sm text-zinc-500">{c.lastMessage ?? ""}</span>
                    {(unread[c.id] ?? 0) > 0 && (
                      <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-500 px-1 text-[11px] font-semibold text-white">
                        {unread[c.id]}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <StatusBadge status={c.status} />
                    <span className="text-[11px] text-zinc-400">{formatPhone(c.phone)}</span>
                  </div>
                </div>
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <section className="flex min-w-0 flex-1 flex-col">
        {selected && loadError && (
          <p className="bg-red-50 px-5 py-1.5 text-xs text-red-700">
            Não foi possível carregar a conversa.{" "}
            <button onClick={() => open(selected.id)} className="font-medium underline">
              Tentar de novo
            </button>
          </p>
        )}
        {selected ? (
          <Conversation key={selected.id} contact={selected} messages={messages} aiEnabled={aiEnabled}
            onSent={(m) => {
              if (m.contactId === selectedRef.current) setMessages((cur) => mergeMessages(cur, [m]));
            }}
            onContactChanged={upsertContact} />
        ) : (
          <div className="flex flex-1 items-center justify-center text-zinc-500">Selecione uma conversa à esquerda.</div>
        )}
      </section>
    </main>
  );
}

function Avatar({ name }: { name: string }) {
  return (
    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-100 font-semibold text-emerald-800">
      {initials(name)}
    </div>
  );
}

interface ConversationProps {
  contact: ContactSummary;
  messages: Message[];
  aiEnabled: boolean;
  onSent: (m: Message) => void;
  onContactChanged: (c: ContactSummary) => void;
}

function Conversation({ contact, messages, aiEnabled, onSent, onContactChanged }: ConversationProps) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ai, setAi] = useState<AiAssist | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function send(e: FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setError(null);
    try {
      onSent(await api.reply(contact.id, body));
      setText("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao enviar.");
    } finally {
      setSending(false);
    }
  }

  async function changeStatus(status: ContactStatus) {
    if (status === contact.status) return;
    try {
      onContactChanged(await api.updateStatus(contact.id, status));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao mudar status.");
    }
  }

  async function askAi() {
    setAiLoading(true);
    setError(null);
    try {
      setAi(await api.aiAssist(contact.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha na IA.");
    } finally {
      setAiLoading(false);
    }
  }

  return (
    <>
      <header className="flex items-center gap-3 border-b border-zinc-200 bg-white px-5 py-3">
        <Avatar name={contact.name} />
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold">{contact.name}</div>
          <div className="text-sm text-zinc-500">{formatPhone(contact.phone)}</div>
        </div>
        <div className="flex overflow-hidden rounded-lg border border-zinc-200 text-xs">
          {STATUS_ORDER.map((s) => (
            <button
              key={s}
              onClick={() => changeStatus(s)}
              className={`px-3 py-1.5 ${s === contact.status ? "bg-emerald-700 text-white" : "bg-white hover:bg-zinc-50"}`}
            >
              {STATUS_LABEL[s]}
            </button>
          ))}
        </div>
        {aiEnabled && (
          <button
            onClick={askAi}
            disabled={aiLoading || messages.length === 0}
            className="flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-violet-700 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {aiLoading ? "Analisando..." : "Sugerir com IA"}
          </button>
        )}
      </header>

      {ai && (
        <div className="border-b border-violet-200 bg-violet-50 px-5 py-3 text-sm">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <p><span className="font-semibold text-violet-900">Resumo:</span> {ai.summary}</p>
              <p><span className="font-semibold text-violet-900">Intenção:</span> {ai.intent}</p>
              <p>
                <span className="font-semibold text-violet-900">Status sugerido:</span> {STATUS_LABEL[ai.suggestedStatus]}
                {ai.suggestedStatus !== contact.status && (
                  <button onClick={() => changeStatus(ai.suggestedStatus)} className="ml-2 text-xs text-violet-700 underline">
                    aplicar
                  </button>
                )}
              </p>
              <p className="rounded-md bg-white p-2 italic text-zinc-700">“{ai.suggestedReply}”</p>
            </div>
            <div className="flex shrink-0 flex-col gap-1.5">
              <button onClick={() => setText(ai.suggestedReply)} className="rounded-md bg-violet-600 px-3 py-1 text-xs text-white hover:bg-violet-700">
                Usar resposta
              </button>
              <button onClick={() => setAi(null)} className="text-xs text-zinc-500 hover:underline">
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 space-y-2 overflow-y-auto bg-[#efeae2] px-6 py-4">
        {messages.map((m) => {
          const fromAgent = m.direction === "Outbound";
          return (
            <div key={m.id} className={`flex ${fromAgent ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[65%] rounded-lg px-3 pb-1 pt-2 text-sm shadow-sm ${fromAgent ? "bg-[#d9fdd3]" : "bg-white"}`}>
                <p className="whitespace-pre-wrap break-words">{m.text}</p>
                <p className="mt-0.5 text-right text-[10.5px] text-zinc-500">
                  {fromAgent ? "Atendente · " : ""}
                  {formatTime(m.createdAt)}
                </p>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {error && <p className="bg-red-50 px-5 py-1.5 text-xs text-red-700">{error}</p>}
      <form onSubmit={send} className="flex items-end gap-2 border-t border-zinc-200 bg-white px-4 py-3">
        <textarea
          className="max-h-40 min-h-[42px] flex-1 resize-none rounded-lg bg-zinc-100 px-3 py-2.5 text-sm outline-none"
          placeholder={`Responder ${contact.name}...`}
          title="Enter envia · Shift+Enter quebra linha"
          value={text}
          rows={1}
          maxLength={4096}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
        />
        <button
          disabled={!text.trim() || sending}
          className="rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
        >
          Enviar
        </button>
      </form>
    </>
  );
}
