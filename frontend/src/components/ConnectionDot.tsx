import type { HubStatus } from "@/lib/useChatHub";

const STYLE: Record<HubStatus, { color: string; label: string }> = {
  connected: { color: "bg-emerald-400", label: "Tempo real conectado" },
  connecting: { color: "bg-amber-400", label: "Conectando..." },
  reconnecting: { color: "bg-amber-400", label: "Reconectando..." },
  disconnected: { color: "bg-red-500", label: "Sem conexão em tempo real" },
};

export function ConnectionDot({ status }: { status: HubStatus }) {
  const s = STYLE[status];
  return (
    <span className="inline-flex items-center gap-1.5 text-xs opacity-90" title={s.label}>
      <span className={`h-2 w-2 rounded-full ${s.color}`} />
      {s.label}
    </span>
  );
}
