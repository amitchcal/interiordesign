import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { getMarket } from "@/lib/market-profiles";
import { MemberList } from "@/components/agency/MemberList";
import { InviteMemberForm } from "@/components/agency/InviteMemberForm";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Building2, FolderOpen, Plus } from "lucide-react";
import type { MarketId, Project } from "@/types";

export const metadata = { title: "Agency Hub — Interior Design" };
export const dynamic = "force-dynamic";

const STATUS_VARIANT: Record<string, "default" | "success" | "warning" | "secondary" | "outline"> = {
  draft: "secondary",
  active: "default",
  completed: "success",
  archived: "outline",
};

export default async function AgencyHubPage() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Fetch orgs the user belongs to
  const { data: memberRows } = await supabase
    .from("org_members")
    .select(`
      role, accepted_at,
      organisations(id, name, plan, owner_id)
    `)
    .eq("user_id", user.id);

  const orgs = (memberRows ?? []).map((m) => ({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ...(m.organisations as any),
    myRole: m.role as string,
  }));

  if (orgs.length === 0) {
    return (
      <div className="min-h-screen bg-slate-50">
        <div className="max-w-2xl mx-auto px-4 py-16 text-center">
          <Building2 className="h-12 w-12 text-slate-300 mx-auto mb-4" />
          <h1 className="text-xl font-semibold text-slate-800 mb-2">No organisation yet</h1>
          <p className="text-slate-500 text-sm mb-6">
            Create an organisation to collaborate with your team. Requires the Agency plan.
          </p>
          <Link href="/billing">
            <Button variant="amber">Upgrade to Agency</Button>
          </Link>
        </div>
      </div>
    );
  }

  // For now, show the first org (in practice you'd have an org switcher)
  const org = orgs[0];
  const isOwner = org.myRole === "owner";
  const canEdit = org.myRole === "owner" || org.myRole === "editor";

  // Fetch all members
  const { data: members } = await supabase
    .from("org_members")
    .select("id, role, accepted_at, users(id, name, email)")
    .eq("org_id", org.id);

  // Fetch all org projects (RLS returns only what caller can see)
  const { data: projects } = await supabase
    .from("projects")
    .select("id, name, market_profile_id, status, intake, created_at, user_id")
    .eq("org_id", org.id)
    .order("created_at", { ascending: false });

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-5xl mx-auto px-4 py-8">

        {/* Header */}
        <div className="flex items-center justify-between mb-6 flex-wrap gap-4">
          <div className="flex items-center gap-3">
            <Building2 className="h-6 w-6 text-indigo-600" />
            <div>
              <h1 className="text-2xl font-semibold text-slate-900">{org.name}</h1>
              <p className="text-sm text-slate-500 capitalize">{org.plan} plan · {org.myRole}</p>
            </div>
          </div>
          {canEdit && (
            <Link href={`/projects/new?org=${org.id}`}>
              <Button variant="amber" className="gap-2">
                <Plus className="h-4 w-4" />
                New project
              </Button>
            </Link>
          )}
        </div>

        <div className="grid gap-6 lg:grid-cols-3">

          {/* Projects — 2/3 width */}
          <div className="lg:col-span-2 space-y-4">
            <h2 className="font-semibold text-slate-800">
              Projects
              <span className="ml-2 text-sm font-normal text-slate-400">
                ({(projects ?? []).length})
              </span>
            </h2>

            {(!projects || projects.length === 0) && (
              <div className="text-center py-12 text-slate-400 border-2 border-dashed border-slate-200 rounded-2xl">
                <FolderOpen className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">No projects in this organisation yet.</p>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              {(projects ?? []).map((project) => {
                const market = getMarket(project.market_profile_id as MarketId);
                const intake = project.intake;
                const isMine = project.user_id === user.id;
                return (
                  <Link
                    key={project.id}
                    href={canEdit || isMine ? `/projects/${project.id}` : "#"}
                    className={canEdit || isMine ? "" : "pointer-events-none opacity-60"}
                  >
                    <Card className="h-full hover:shadow-md transition-shadow">
                      <CardContent className="p-4">
                        <div className="flex justify-between items-start gap-2 mb-2">
                          <h3 className="text-sm font-semibold text-slate-900 leading-snug">
                            {project.name}
                          </h3>
                          <Badge variant={STATUS_VARIANT[project.status] ?? "secondary"}>
                            {project.status}
                          </Badge>
                        </div>
                        <p className="text-xs text-slate-500">
                          {market.currencySymbol} {market.label}
                          {intake?.property_type ? ` · ${intake.property_type}` : ""}
                        </p>
                        {!canEdit && !isMine && (
                          <p className="text-xs text-amber-600 mt-1">View only</p>
                        )}
                      </CardContent>
                    </Card>
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Members — 1/3 width */}
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Team members</CardTitle>
                {!isOwner && (
                  <CardDescription>
                    Only the org owner can invite members.
                  </CardDescription>
                )}
              </CardHeader>
              <CardContent className="space-y-4">
                <MemberList
                  members={(members ?? []) as unknown as Parameters<typeof MemberList>[0]["members"]}
                  isOwner={isOwner}
                />
                {isOwner && org.plan === "agency" && (
                  <div className="pt-3 border-t border-slate-100">
                    <p className="text-xs font-medium text-slate-700 mb-3">Invite member</p>
                    <InviteMemberForm orgId={org.id} />
                  </div>
                )}
                {isOwner && org.plan !== "agency" && (
                  <div className="pt-3 border-t border-slate-100">
                    <p className="text-xs text-slate-500">
                      Invite team members on the{" "}
                      <Link href="/billing" className="text-indigo-600 underline">
                        Agency plan
                      </Link>.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Role legend */}
            <Card>
              <CardContent className="pt-4 space-y-2">
                <p className="text-xs font-medium text-slate-700 mb-2">Role permissions</p>
                {[
                  { role: "Owner", perms: "Full access, manage members, billing" },
                  { role: "Editor", perms: "Create & edit projects, generate concepts" },
                  { role: "Viewer", perms: "Read-only — cannot create or edit" },
                ].map((r) => (
                  <div key={r.role} className="flex gap-2">
                    <span className="text-xs font-medium text-slate-800 w-14 shrink-0">{r.role}</span>
                    <span className="text-xs text-slate-500">{r.perms}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

        </div>
      </div>
    </div>
  );
}
