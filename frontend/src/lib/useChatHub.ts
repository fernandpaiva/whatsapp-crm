"use client";

import { HubConnection, HubConnectionBuilder, HubConnectionState, LogLevel } from "@microsoft/signalr";
import { useEffect, useRef, useState } from "react";
import { API_URL } from "./api";
import type { ContactSummary, Message } from "./types";

export type HubStatus = "connecting" | "connected" | "reconnecting" | "disconnected";

interface Options {
  /** Muda o valor para reconectar (ex.: telefone do simulador). null = não conecta. */
  connectionKey: string | null;
  /** Roda ao conectar e a cada reconexão: entrar nos grupos e recarregar o que pode ter sido perdido. */
  onConnected: (conn: HubConnection) => Promise<void> | void;
  onMessageCreated?: (message: Message, contact: ContactSummary) => void;
  onContactUpdated?: (contact: ContactSummary) => void;
}

// O padrão do SignalR desiste depois de 4 tentativas (~40s). Aqui nunca desiste:
// o CRM pode ficar aberto o dia todo e precisa voltar sozinho se a API ou a rede caírem.
const RETRY_DELAYS_MS = [0, 2_000, 5_000];
const MAX_RETRY_DELAY_MS = 10_000;
const retryDelay = (attempt: number) => RETRY_DELAYS_MS[attempt] ?? MAX_RETRY_DELAY_MS;

/** Conexão SignalR com o back-end, que insiste até conectar e reconecta sozinha. */
export function useChatHub(options: Options): HubStatus {
  const [status, setStatus] = useState<HubStatus>("connecting");

  // Guarda os callbacks mais recentes sem recriar a conexão a cada render.
  const handlers = useRef(options);
  useEffect(() => {
    handlers.current = options;
  });

  const { connectionKey } = options;

  useEffect(() => {
    if (connectionKey === null) return;

    const conn = new HubConnectionBuilder()
      .withUrl(`${API_URL}/hubs/chat`)
      .withAutomaticReconnect({ nextRetryDelayInMilliseconds: (c) => retryDelay(c.previousRetryCount) })
      .configureLogging(LogLevel.Warning)
      .build();

    conn.on("messageCreated", (m: Message, c: ContactSummary) => handlers.current.onMessageCreated?.(m, c));
    conn.on("contactUpdated", (c: ContactSummary) => handlers.current.onContactUpdated?.(c));
    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    // Entra nos grupos e recarrega os dados. Se falhar com a conexão de pé, tenta de novo.
    const sync = async () => {
      try {
        await handlers.current.onConnected(conn);
      } catch {
        if (cancelled || conn.state !== HubConnectionState.Connected) return;
        clearTimeout(retryTimer);
        retryTimer = setTimeout(sync, MAX_RETRY_DELAY_MS);
      }
    };

    const onUp = () => {
      if (cancelled) return;
      setStatus("connected");
      void sync();
    };

    conn.onreconnecting(() => !cancelled && setStatus("reconnecting"));
    conn.onreconnected(onUp);
    conn.onclose(() => !cancelled && setStatus("disconnected"));

    // A reconexão automática só vale depois da primeira conexão; a primeira é por nossa conta.
    let starting: Promise<void>;
    const start = (attempt: number) => {
      starting = conn.start().then(onUp, () => {
        if (cancelled) return;
        setStatus("disconnected");
        retryTimer = setTimeout(() => start(attempt + 1), retryDelay(attempt + 1));
      });
    };
    setStatus("connecting");
    start(0);

    return () => {
      cancelled = true;
      clearTimeout(retryTimer);
      // Espera a negociação terminar antes de fechar (o React monta duas vezes em dev).
      void starting.finally(() => conn.stop());
    };
  }, [connectionKey]);

  return status;
}
