import { STATUS_LABEL } from "@/lib/format";
import type { ContactStatus } from "@/lib/types";

const COLORS: Record<ContactStatus, string> = {
  New: "bg-sky-100 text-sky-800",
  InProgress: "bg-amber-100 text-amber-800",
  Closed: "bg-zinc-200 text-zinc-700",
};

export function StatusBadge({ status }: { status: ContactStatus }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${COLORS[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  );
}
