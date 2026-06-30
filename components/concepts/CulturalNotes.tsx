import { Badge } from "@/components/ui/badge";
import type { CulturalNote } from "@/lib/engines/concept-schema";

const STATUS_VARIANT: Record<string, "success" | "warning" | "secondary"> = {
  compliant: "success",
  partial: "warning",
  conflict: "secondary",
};

const STATUS_ICON: Record<string, string> = {
  compliant: "✓",
  partial: "△",
  conflict: "✕",
};

export function CulturalNotes({ notes }: { notes: CulturalNote[] }) {
  if (notes.length === 0) {
    return <p className="text-sm text-slate-400">No cultural rules enabled for this project.</p>;
  }

  return (
    <div className="space-y-3">
      {notes.map((n) => (
        <div key={n.rule_key} className="rounded-xl border border-slate-200 p-4">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-base">{STATUS_ICON[n.compliance_status]}</span>
            <span className="font-medium text-sm text-slate-900">{n.rule_label}</span>
            <Badge variant={STATUS_VARIANT[n.compliance_status] ?? "secondary"}>
              {n.compliance_status}
            </Badge>
          </div>
          <p className="text-sm text-slate-600">{n.note}</p>
          {n.trade_off && (
            <div className="mt-2 rounded-lg bg-amber-50 border border-amber-100 px-3 py-2">
              <p className="text-xs text-amber-800">
                <span className="font-medium">Trade-off: </span>{n.trade_off}
              </p>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
