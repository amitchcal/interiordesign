import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { getMarket } from "@/lib/market-profiles";
import { GenerateProposalButton } from "@/components/proposals/GenerateProposalButton";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Download, Clock, FileText } from "lucide-react";
import Link from "next/link";
import type { MarketId } from "@/types";
import type { ProposalOutput } from "@/lib/engines/proposal-schema";
import { DISCLAIMER_TEXT } from "@/lib/engines/proposal-schema";

export const dynamic = "force-dynamic";

interface ProposalRow {
  id: string;
  version: number;
  created_at: string;
  pdf_url: string;
  boq_total: number;
  currency_symbol: string;
  currency_code: string;
  input_tokens: number;
  output_tokens: number;
  proposal: ProposalOutput;
}

export default async function ProjectProposalPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  const supabase = createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) notFound();

  const { data: project } = await supabase
    .from("projects")
    .select("id, name, market_profile_id, intake")
    .eq("id", projectId)
    .single();
  if (!project) notFound();

  const { data: validation } = await supabase
    .from("project_validations")
    .select("ok, issues")
    .eq("project_id", projectId)
    .maybeSingle();

  const { data: proposals } = await supabase
    .from("proposals")
    .select("*")
    .eq("project_id", projectId)
    .order("version", { ascending: false });

  const latest = proposals?.[0] as ProposalRow | undefined;
  const market = getMarket(project.market_profile_id as MarketId);

  const fmt = (n: number, symbol: string) =>
    `${symbol}${n.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-4xl mx-auto px-4 py-8">

        {/* Header */}
        <Link
          href={`/projects/${projectId}`}
          className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 mb-6 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to project
        </Link>

        <div className="flex items-start justify-between gap-4 mb-8 flex-wrap">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">{project.name}</h1>
            <p className="text-slate-500 mt-1 text-sm">
              Client proposal · {market.label} · {market.currencySymbol}
            </p>
          </div>
          <GenerateProposalButton
            projectId={projectId}
            hasValidation={!!validation}
            validationOk={validation?.ok ?? true}
          />
        </div>

        {/* Validation issues */}
        {validation && !validation.ok && Array.isArray(validation.issues) && validation.issues.length > 0 && (
          <div className="rounded-xl bg-red-50 border border-red-200 p-4 mb-6">
            <p className="text-sm font-medium text-red-800 mb-2">Validation issues — fix before generating</p>
            <ul className="space-y-1">
              {(validation.issues as { field: string; message: string }[]).map((issue, i) => (
                <li key={i} className="text-xs text-red-700">
                  <span className="font-medium">{issue.field}:</span> {issue.message}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Version history */}
        {proposals && proposals.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-2 mb-6">
            {(proposals as ProposalRow[]).map((p) => (
              <span
                key={p.id}
                className={`shrink-0 text-xs px-3 py-1 rounded-full border ${
                  p.id === latest?.id
                    ? "bg-indigo-600 text-white border-indigo-600"
                    : "bg-white text-slate-600 border-slate-200"
                }`}
              >
                v{p.version} · {new Date(p.created_at).toLocaleDateString()}
              </span>
            ))}
          </div>
        )}

        {/* Empty state */}
        {!latest && (
          <div className="text-center py-20 text-slate-400">
            <FileText className="h-10 w-10 mx-auto mb-3 opacity-40" />
            <p className="font-medium text-slate-600">No proposal generated yet</p>
            <p className="text-sm mt-1">Click &quot;Generate proposal&quot; to create a client-ready PDF.</p>
          </div>
        )}

        {/* Proposal content */}
        {latest && (() => {
          const p: ProposalOutput = latest.proposal;
          return (
            <div className="space-y-6">

              {/* Meta + download bar */}
              <div className="flex flex-wrap gap-3 items-center">
                <span className="text-xs text-slate-500">
                  Version <strong className="text-slate-800">v{latest.version}</strong>
                </span>
                <span className="text-xs text-slate-400">·</span>
                <span className="flex items-center gap-1 text-xs text-slate-500">
                  <Clock className="h-3 w-3" />
                  {new Date(latest.created_at).toLocaleString()}
                </span>
                <span className="text-xs text-slate-400">·</span>
                <span className="text-xs text-slate-500">
                  BOQ Total:{" "}
                  <strong className="text-slate-900 text-sm">
                    {fmt(latest.boq_total, latest.currency_symbol)}
                  </strong>{" "}
                  {latest.currency_code}
                </span>
                {latest.pdf_url && (
                  <a href={latest.pdf_url} target="_blank" rel="noopener noreferrer" className="ml-auto">
                    <Button variant="default" size="sm" className="gap-1.5">
                      <Download className="h-3.5 w-3.5" />
                      Download PDF
                    </Button>
                  </a>
                )}
              </div>

              {/* Design vision pull-quote */}
              <div className="rounded-xl bg-indigo-50 border-l-4 border-indigo-500 px-5 py-4">
                <p className="text-indigo-900 font-semibold text-base italic leading-relaxed">
                  &ldquo;{p.design_vision}&rdquo;
                </p>
              </div>

              {/* Executive summary */}
              <Card>
                <CardHeader><CardTitle>Executive Summary</CardTitle></CardHeader>
                <CardContent>
                  <p className="text-slate-700 text-sm leading-relaxed">{p.executive_summary}</p>
                </CardContent>
              </Card>

              {/* Scope */}
              <Card>
                <CardHeader><CardTitle>Scope of Work</CardTitle></CardHeader>
                <CardContent className="divide-y divide-slate-100">
                  {p.scope_of_work.map((s) => (
                    <div key={s.category} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                      <span className={`mt-0.5 text-sm font-bold ${s.included ? "text-indigo-600" : "text-slate-300"}`}>
                        {s.included ? "✓" : "–"}
                      </span>
                      <div>
                        <p className="text-sm font-medium text-slate-900">{s.category}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{s.description}</p>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              {/* BOQ */}
              <Card>
                <CardHeader><CardTitle>Bill of Quantities — Summary</CardTitle></CardHeader>
                <CardContent className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-indigo-600 text-white">
                        <th className="text-left px-3 py-2 rounded-tl-lg">Item</th>
                        <th className="text-right px-3 py-2">Qty</th>
                        <th className="text-center px-3 py-2">Unit</th>
                        <th className="text-right px-3 py-2">Rate</th>
                        <th className="text-right px-3 py-2 rounded-tr-lg">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {p.boq_summary.items.map((line, i) => (
                        <tr key={i} className={i % 2 === 0 ? "bg-white" : "bg-slate-50"}>
                          <td className="px-3 py-2 text-slate-700">
                            {line.item}
                            {line.notes && <span className="block text-slate-400 text-xs">{line.notes}</span>}
                          </td>
                          <td className="px-3 py-2 text-right text-slate-600">{line.quantity}</td>
                          <td className="px-3 py-2 text-center text-slate-600">{line.unit}</td>
                          <td className="px-3 py-2 text-right text-slate-600">{fmt(line.rate, p.boq_summary.currency_symbol)}</td>
                          <td className="px-3 py-2 text-right text-slate-700 font-medium">{fmt(line.amount, p.boq_summary.currency_symbol)}</td>
                        </tr>
                      ))}
                      <tr className="bg-indigo-50">
                        <td colSpan={4} className="px-3 py-2 text-slate-700 font-medium">Subtotal</td>
                        <td className="px-3 py-2 text-right font-medium">{fmt(p.boq_summary.subtotal, p.boq_summary.currency_symbol)}</td>
                      </tr>
                      <tr className="bg-indigo-50">
                        <td colSpan={4} className="px-3 py-2 text-slate-500">Contingency ({p.boq_summary.contingency_pct}%)</td>
                        <td className="px-3 py-2 text-right text-slate-500">{fmt(p.boq_summary.contingency_amount, p.boq_summary.currency_symbol)}</td>
                      </tr>
                      <tr className="bg-indigo-600 text-white">
                        <td colSpan={4} className="px-3 py-2.5 font-semibold rounded-bl-lg">Total Estimated Cost</td>
                        <td className="px-3 py-2.5 text-right font-semibold rounded-br-lg">{fmt(p.boq_summary.total, p.boq_summary.currency_symbol)}</td>
                      </tr>
                    </tbody>
                  </table>
                </CardContent>
              </Card>

              {/* Timeline + Payment side-by-side */}
              <div className="grid gap-6 md:grid-cols-2">
                <Card>
                  <CardHeader><CardTitle>Project Timeline</CardTitle></CardHeader>
                  <CardContent className="space-y-3">
                    {p.timeline_milestones.map((m) => (
                      <div key={m.phase} className="flex gap-3">
                        <Badge variant="default" className="shrink-0 text-xs">
                          {m.duration_weeks}w
                        </Badge>
                        <div>
                          <p className="text-sm font-medium text-slate-900">{m.phase}</p>
                          <p className="text-xs text-slate-500 mt-0.5">{m.description}</p>
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader><CardTitle>Payment Schedule</CardTitle></CardHeader>
                  <CardContent className="divide-y divide-slate-100">
                    {p.payment_schedule.map((pay) => (
                      <div key={pay.milestone} className="flex justify-between items-start py-2.5 first:pt-0 last:pb-0 gap-2">
                        <div>
                          <p className="text-sm text-slate-900">{pay.milestone}</p>
                          {pay.notes && <p className="text-xs text-slate-400 mt-0.5">{pay.notes}</p>}
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-xs text-slate-500">{pay.percentage}%</p>
                          <p className="text-sm font-semibold text-slate-900">{fmt(pay.amount, p.boq_summary.currency_symbol)}</p>
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </div>

              {/* Disclaimer */}
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-4">
                <p className="text-xs font-semibold text-amber-800 uppercase tracking-wide mb-2">
                  Advisory Disclaimer
                </p>
                <p className="text-xs text-amber-900 leading-relaxed">{DISCLAIMER_TEXT}</p>
              </div>

              {/* PDF download CTA */}
              {latest.pdf_url && (
                <div className="flex justify-center pb-8">
                  <a href={latest.pdf_url} target="_blank" rel="noopener noreferrer">
                    <Button variant="amber" size="lg" className="gap-2">
                      <Download className="h-4 w-4" />
                      Download client PDF
                    </Button>
                  </a>
                </div>
              )}

            </div>
          );
        })()}

      </div>
    </div>
  );
}
