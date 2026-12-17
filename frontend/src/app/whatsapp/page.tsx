"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Building2, CheckCheck, ExternalLink, SendHorizontal, Users } from "lucide-react";
import { ConnectionDot } from "@/components/ConnectionDot";
import { WhatsappIcon } from "@/components/WhatsappIcon";
import { api } from "@/lib/api";
import { formatPhone, formatTime, mergeMessages, onlyDigits } from "@/lib/format";
import type { Message } from "@/lib/types";
import { useChatHub } from "@/lib/useChatHub";

interface Profile {
  name: string;
  phone: string; // só dígitos
}

const STORAGE_KEY = "wa-sim-profile";

/**
 * Simulador de WhatsApp: o "celular do cliente".
 * Envia pelo webhook (como o WhatsApp faria) e recebe as respostas do CRM em tempo real.
 */
export default function WhatsappSimulatorPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) setProfile(JSON.parse(saved));
    setLoaded(true);
  }, []);

  function enter(p: Profile) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
    setProfile(p);
  }

  function leave() {
    localStorage.removeItem(STORAGE_KEY);
    setProfile(null);
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#d1d7db] p-4">
      <div className="flex h-[min(780px,95vh)] w-full max-w-[420px] flex-col overflow-hidden rounded-[2rem] border-[10px] border-zinc-900 bg-white shadow-2xl">
        {!loaded ? null : profile ? (
          <Chat profile={profile} onLeave={leave} />
        ) : (
          <Identify onEnter={enter} />
        )}
      </div>
      <Link href="/crm" target="_blank" className="fixed bottom-4 right-4 flex items-center gap-2 rounded-full bg-zinc-900 px-4 py-2 text-sm text-white shadow">
        <Users className="h-4 w-4" /> Abrir CRM <ExternalLink className="h-3.5 w-3.5" />
      </Link>
    </main>
  );
}

function Identify({ onEnter }: { onEnter: (p: Profile) => void }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    const digits = onlyDigits(phone);
    if (!name.trim()) return setError("Informe seu nome.");
    if (digits.length < 10 || digits.length > 13) return setError("Telefone com DDD, ex.: (19) 99999-0000.");
    onEnter({ name: name.trim(), phone: digits });
  }

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col justify-center gap-4 bg-[#008069] p-8 text-white">
      <div className="mb-4 text-center">
        <WhatsappIcon className="mx-auto h-14 w-14" />
        <h1 className="mt-3 text-2xl font-semibold">Simulador de WhatsApp</h1>
        <p className="mt-1 text-sm text-white/80">Converse com a empresa como se fosse pelo seu celular.</p>
      </div>
      <label className="text-sm">
        Seu nome
        <input
          className="mt-1 w-full rounded-lg px-3 py-2 text-zinc-900 outline-none"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Maria Souza"
          autoFocus
        />
      </label>
      <label className="text-sm">
        Seu telefone (com DDD)
        <input
          className="mt-1 w-full rounded-lg px-3 py-2 text-zinc-900 outline-none"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="(19) 99999-0000"
          inputMode="tel"
        />
      </label>
      {error && <p className="rounded bg-white/15 px-3 py-2 text-sm">{error}</p>}
      <button className="mt-2 rounded-full bg-white py-2.5 font-semibold text-[#008069] hover:bg-white/90">Começar conversa</button>
    </form>
  );
}

function Chat({ profile, onLeave }: { profile: Profile; onLeave: () => void }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const status = useChatHub({
    connectionKey: profile.phone,
    // Entra no grupo antes de buscar o histórico: nada que chegue no meio do caminho se perde.
    onConnected: useCallback(
      async (conn) => {
        await conn.invoke("JoinConversation", profile.phone);
        const history = await api.conversation(profile.phone);
        setMessages((cur) => mergeMessages(cur, history));
      },
      [profile.phone],
    ),
    onMessageCreated: (m) => setMessages((cur) => mergeMessages(cur, [m])),
  });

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
      const m = await api.sendFromWhatsapp(profile.name, profile.phone, body);
      setMessages((cur) => mergeMessages(cur, [m]));
      setText("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao enviar.");
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <header className="flex items-center gap-3 bg-[#008069] px-4 py-3 text-white">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20">
          <Building2 className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-semibold leading-tight">Atendimento</div>
          <ConnectionDot status={status} />
        </div>
        <button onClick={onLeave} className="text-xs text-white/80 underline hover:text-white" title="Trocar nome/telefone">
          {profile.name} · {formatPhone(profile.phone)}
        </button>
      </header>

      <div className="flex-1 space-y-1.5 overflow-y-auto bg-[#efeae2] px-3 py-4">
        {messages.length === 0 && (
          <p className="mx-auto mt-6 w-fit rounded-lg bg-[#fff5c4] px-3 py-2 text-center text-xs text-zinc-700">
            Mande a primeira mensagem para a empresa.
          </p>
        )}
        {messages.map((m) => {
          const mine = m.direction === "Inbound"; // do ponto de vista do cliente, Inbound é "eu"
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[80%] rounded-lg px-2.5 pb-1 pt-1.5 text-[14.5px] shadow-sm ${
                  mine ? "rounded-tr-none bg-[#d9fdd3]" : "rounded-tl-none bg-white"
                }`}
              >
                <p className="whitespace-pre-wrap break-words text-zinc-900">{m.text}</p>
                <p className="mt-0.5 flex items-center justify-end gap-1 text-[10.5px] text-zinc-500">
                  {formatTime(m.createdAt)} {mine && <CheckCheck className="h-3.5 w-3.5 text-sky-500" />}
                </p>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {error && <p className="bg-red-50 px-4 py-1.5 text-xs text-red-700">{error}</p>}
      <form onSubmit={send} className="flex items-center gap-2 bg-[#f0f2f5] px-3 py-2.5">
        <input
          className="flex-1 rounded-full bg-white px-4 py-2.5 text-sm text-zinc-900 outline-none"
          placeholder="Mensagem"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={4096}
          autoFocus
        />
        <button
          disabled={!text.trim() || sending}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-[#008069] text-white disabled:opacity-50"
          aria-label="Enviar"
        >
          <SendHorizontal className="h-5 w-5" />
        </button>
      </form>
    </>
  );
}
