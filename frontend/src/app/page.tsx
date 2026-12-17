import Link from "next/link";
import { Users } from "lucide-react";
import { WhatsappIcon } from "@/components/WhatsappIcon";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 bg-zinc-100 p-8 text-zinc-900">
      <div className="text-center">
        <h1 className="text-3xl font-semibold">WhatsApp → CRM</h1>
        <p className="mt-2 text-zinc-600">Abra as duas telas lado a lado para ver as mensagens em tempo real.</p>
      </div>
      <div className="grid w-full max-w-2xl gap-4 sm:grid-cols-2">
        <Link href="/whatsapp" target="_blank" className="rounded-2xl bg-[#008069] p-6 text-white shadow hover:opacity-95">
          <WhatsappIcon className="h-9 w-9" />
          <h2 className="mt-3 text-xl font-semibold">Simulador de WhatsApp</h2>
          <p className="mt-1 text-sm text-white/80">O cliente informa nome e telefone e conversa com a empresa.</p>
        </Link>
        <Link href="/crm" target="_blank" className="rounded-2xl bg-white p-6 shadow hover:bg-zinc-50">
          <Users className="h-9 w-9 text-emerald-700" />
          <h2 className="mt-3 text-xl font-semibold">CRM</h2>
          <p className="mt-1 text-sm text-zinc-600">Contatos, histórico, status, resposta e sugestões com IA.</p>
        </Link>
      </div>
    </main>
  );
}
