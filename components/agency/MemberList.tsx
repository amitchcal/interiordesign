"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import type { OrgMemberView } from "@/lib/agency/members";

const ROLE_VARIANT: Record<string, "default" | "secondary" | "outline"> = {
  owner: "default",
  designer: "secondary",
  viewer: "outline",
};

export function MemberList({ orgId, members, isOwner }: { orgId: string; members: OrgMemberView[]; isOwner: boolean }) {
  const router = useRouter();
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const remove = async (userId: string) => {
    setRemoving(userId);
    setError(null);
    const res = await fetch(`/api/orgs/${orgId}/members/${userId}`, { method: "DELETE" });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setError(json.error?.message ?? "Could not remove this member.");
    } else {
      router.refresh();
    }
    setRemoving(null);
  };

  return (
    <div className="divide-y divide-slate-100">
      {members.map((m) => (
        <div key={m.user_id} className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
          <div>
            <p className="text-sm font-medium text-slate-900">{m.name ?? m.email ?? "Unknown"}</p>
            {m.name && m.email && <p className="text-xs text-slate-400">{m.email}</p>}
          </div>
          <div className="flex items-center gap-3">
            {m.pending && <span className="text-xs text-amber-600">Pending invite</span>}
            <Badge variant={ROLE_VARIANT[m.role] ?? "outline"} className="capitalize">
              {m.role}
            </Badge>
            {isOwner && m.role !== "owner" && (
              <button
                type="button"
                className="text-xs text-red-500 hover:text-red-700 disabled:opacity-50"
                disabled={removing === m.user_id}
                onClick={() => remove(m.user_id)}
              >
                {removing === m.user_id ? "Removing…" : "Remove"}
              </button>
            )}
          </div>
        </div>
      ))}
      {error && <p className="text-xs text-red-500 pt-2">{error}</p>}
    </div>
  );
}
