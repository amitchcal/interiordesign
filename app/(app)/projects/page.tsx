import { createClient } from "@/lib/supabase/server";
import { getMarket } from "@/lib/market-profiles";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { checkProjectQuota } from "@/lib/billing/quota";
import { UNLIMITED } from "@/lib/billing/plans";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import Link from "next/link";
import { Plus, FolderOpen } from "lucide-react";
import type { Project, MarketId } from "@/types";

export const metadata = { title: "Projects — Interior Design" };

const STATUS_VARIANT: Record<string, "default" | "success" | "warning" | "secondary" | "outline"> = {
  draft: "secondary",
  active: "default",
  completed: "success",
  archived: "outline",
};

export default async function ProjectsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <p className="text-slate-500">Please sign in to view your projects.</p>
      </div>
    );
  }

  const [{ data: projects }, quota] = await Promise.all([
    supabase
      .from("projects")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    checkProjectQuota(supabaseAdmin, user.id, null).catch(() => null),
  ]);

  const atQuota = quota ? !quota.allowed : false;
  const showUsage = quota !== null && quota.limit !== UNLIMITED;

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-4xl mx-auto px-4 py-8">

        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">Projects</h1>
            {showUsage && quota && (
              <p className="text-sm text-slate-500 mt-0.5">
                {quota.used} / {quota.limit} {quota.basis === "active" ? "active projects" : "projects this period"} used
                {atQuota && (
                  <span className="ml-2 text-amber-600 font-medium">· Upgrade to create more</span>
                )}
              </p>
            )}
          </div>
          <Link href={atQuota ? "/billing" : "/projects/new"}>
            <Button variant={atQuota ? "outline" : "amber"} className="gap-2">
              <Plus className="h-4 w-4" />
              {atQuota ? "Upgrade to add more" : "New project"}
            </Button>
          </Link>
        </div>

        {/* Quota warning banner */}
        {atQuota && quota && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 mb-6 text-sm text-amber-800">
            You&apos;ve reached your plan limit of {quota.limit}{" "}
            {quota.basis === "active" ? "active projects" : "projects this billing period"}.{" "}
            <Link href="/billing" className="font-semibold underline">Upgrade</Link>
            {" "}to create more.
          </div>
        )}

        {/* Empty state */}
        {(!projects || projects.length === 0) && (
          <div className="text-center py-20">
            <FolderOpen className="h-12 w-12 text-slate-300 mx-auto mb-4" />
            <h2 className="text-slate-700 font-medium">No projects yet</h2>
            <p className="text-slate-400 text-sm mt-1 mb-6">Create your first project to get started.</p>
            <Link href="/projects/new">
              <Button variant="amber">
                <Plus className="h-4 w-4 mr-2" />
                Create first project
              </Button>
            </Link>
          </div>
        )}

        {/* Project grid */}
        {projects && projects.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2">
            {projects.map((project: Project) => {
              const market = getMarket(project.market_profile_id as MarketId);
              const intake = project.intake;
              return (
                <Link key={project.id} href={`/projects/${project.id}`}>
                  <Card className="h-full hover:shadow-md transition-shadow cursor-pointer">
                    <CardContent className="p-5">
                      <div className="flex items-start justify-between gap-2 mb-3">
                        <h2 className="font-semibold text-slate-900 text-sm leading-snug">{project.name}</h2>
                        <Badge variant={STATUS_VARIANT[project.status] ?? "secondary"}>
                          {project.status}
                        </Badge>
                      </div>
                      <div className="space-y-1 text-xs text-slate-500">
                        <p>
                          <span className="font-medium">{market.currencySymbol}</span>
                          {" "}{market.label} · {market.areaUnit} · {market.unitSystem}
                        </p>
                        {intake?.property_type && <p>{intake.property_type}</p>}
                        {intake?.total_area && (
                          <p>{intake.total_area.toLocaleString()} {market.areaUnit}</p>
                        )}
                        {intake?.budget_tier && (
                          <p className="truncate">{intake.budget_tier}</p>
                        )}
                        {intake?.design_style && intake.design_style.length > 0 && (
                          <p>{intake.design_style.slice(0, 2).join(", ")}{intake.design_style.length > 2 ? ` +${intake.design_style.length - 2}` : ""}</p>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 mt-3">
                        {new Date(project.created_at).toLocaleDateString("en-IN", {
                          day: "numeric", month: "short", year: "numeric",
                        })}
                      </p>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
