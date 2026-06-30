import { Badge } from "@/components/ui/badge";

interface Member {
  id: string;
  role: string;
  accepted_at: string | null;
  users: { id: string; name: string | null; email: string | null } | null;
}

const ROLE_VARIANT: Record<string, "default" | "secondary" | "outline"> = {
  owner: "default",
  editor: "secondary",
  viewer: "outline",
};

export function MemberList({ members, isOwner }: { members: Member[]; isOwner: boolean }) {
  return (
    <div className="divide-y divide-slate-100">
      {members.map((m) => (
        <div key={m.id} className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
          <div>
            <p className="text-sm font-medium text-slate-900">
              {m.users?.name ?? m.users?.email ?? "Unknown"}
            </p>
            {m.users?.name && (
              <p className="text-xs text-slate-400">{m.users.email}</p>
            )}
          </div>
          <div className="flex items-center gap-3">
            {!m.accepted_at && (
              <span className="text-xs text-amber-600">Pending invite</span>
            )}
            <Badge variant={ROLE_VARIANT[m.role] ?? "outline"} className="capitalize">
              {m.role}
            </Badge>
            {isOwner && m.role !== "owner" && (
              <span className="text-xs text-red-400 cursor-pointer hover:text-red-600">
                Remove
              </span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
