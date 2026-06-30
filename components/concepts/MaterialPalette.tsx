import { Badge } from "@/components/ui/badge";
import type { MaterialEntry } from "@/lib/engines/concept-schema";

const BUDGET_VARIANT: Record<string, "success" | "warning" | "secondary"> = {
  "within tier": "success",
  "slight premium": "warning",
  "significant premium": "secondary",
};

const AVAILABILITY_VARIANT: Record<string, "default" | "warning" | "secondary"> = {
  "readily available": "default",
  "import required": "warning",
  "custom order": "secondary",
};

export function MaterialPalette({ materials }: { materials: MaterialEntry[] }) {
  return (
    <div className="divide-y divide-slate-100">
      {materials.map((m) => (
        <div key={m.name} className="py-3 first:pt-0 last:pb-0">
          <div className="flex items-start justify-between gap-2 mb-1">
            <div>
              <span className="font-medium text-sm text-slate-900">{m.name}</span>
              <span className="ml-2 text-xs text-slate-400 capitalize">{m.category} · {m.finish}</span>
            </div>
            <div className="flex gap-1.5 shrink-0">
              <Badge variant={BUDGET_VARIANT[m.budget_fit] ?? "secondary"}>
                {m.budget_fit}
              </Badge>
              <Badge variant={AVAILABILITY_VARIANT[m.market_availability] ?? "secondary"}>
                {m.market_availability}
              </Badge>
            </div>
          </div>
          <p className="text-xs text-slate-500">{m.notes}</p>
        </div>
      ))}
    </div>
  );
}
