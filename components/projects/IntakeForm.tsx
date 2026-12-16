"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  MARKET_LIST,
  DESIGN_STYLES,
  PROPERTY_TYPES,
  getMarket,
} from "@/lib/market-profiles";
import type { MarketId, IntakeData } from "@/types";

// ── helpers ──────────────────────────────────────────────────────────────────

function buildDefaultCulturalRules(marketId: MarketId): Record<string, boolean> {
  const market = getMarket(marketId);
  return Object.fromEntries(
    market.culturalRules.map((r) => [r.key, r.defaultEnabled])
  );
}

const EMPTY_INTAKE = (marketId: MarketId): IntakeData => ({
  client_name: "",
  project_name: "",
  property_type: "",
  total_area: 0,
  area_unit: getMarket(marketId).areaUnit,
  budget_tier: "",
  budget_min: null,
  budget_max: null,
  currency_code: getMarket(marketId).currencyCode,
  design_style: [],
  start_date: null,
  end_date: null,
  cultural_rules: buildDefaultCulturalRules(marketId),
  special_requirements: "",
});

// ── component ─────────────────────────────────────────────────────────────────

export default function IntakeForm({ orgId }: { orgId?: string | null } = {}) {
  const router = useRouter();

  const [marketId, setMarketId] = useState<MarketId>("IN");
  const [projectName, setProjectName] = useState("");
  const [intake, setIntake] = useState<IntakeData>(() => EMPTY_INTAKE("IN"));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const market = getMarket(marketId);

  // ── market switch — reset market-dependent fields ─────────────────────────
  const handleMarketChange = useCallback((newMarket: MarketId) => {
    setMarketId(newMarket);
    const m = getMarket(newMarket);
    setIntake((prev) => ({
      ...prev,
      area_unit: m.areaUnit,
      currency_code: m.currencyCode,
      budget_tier: "",
      cultural_rules: buildDefaultCulturalRules(newMarket),
    }));
  }, []);

  const setField = <K extends keyof IntakeData>(key: K, value: IntakeData[K]) => {
    setIntake((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => { const e = { ...prev }; delete e[key]; return e; });
  };

  const toggleStyle = (style: string) => {
    setIntake((prev) => ({
      ...prev,
      design_style: prev.design_style.includes(style)
        ? prev.design_style.filter((s) => s !== style)
        : [...prev.design_style, style],
    }));
  };

  const toggleCulturalRule = (key: string) => {
    setIntake((prev) => ({
      ...prev,
      cultural_rules: {
        ...prev.cultural_rules,
        [key]: !prev.cultural_rules[key],
      },
    }));
  };

  // ── validation ────────────────────────────────────────────────────────────
  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (!projectName.trim()) e.projectName = "Project name is required";
    if (!intake.client_name.trim()) e.client_name = "Client name is required";
    if (!intake.property_type) e.property_type = "Select a property type";
    if (!intake.total_area || intake.total_area <= 0) e.total_area = "Enter a valid area";
    if (!intake.budget_tier) e.budget_tier = "Select a budget tier";
    if (intake.design_style.length === 0) e.design_style = "Select at least one style";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  // ── submit ────────────────────────────────────────────────────────────────
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    setApiError(null);

    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: projectName.trim(),
          market_profile_id: marketId,
          intake: { ...intake, project_name: projectName.trim() },
          org_id: orgId ?? null,
        }),
      });

      const json = await res.json();

      if (res.status === 402) {
        setApiError(json.error?.message ?? "Project quota reached. Please upgrade your plan.");
        return;
      }
      if (!res.ok) {
        setApiError(json.error?.message ?? "Something went wrong. Please try again.");
        return;
      }

      router.push(`/projects/${json.project.id}`);
    } catch {
      setApiError("Network error. Please check your connection.");
    } finally {
      setSubmitting(false);
    }
  };

  // ── render ────────────────────────────────────────────────────────────────
  return (
    <form onSubmit={handleSubmit} className="space-y-8 max-w-2xl mx-auto">

      {/* ── Market + project name ── */}
      <Card>
        <CardHeader>
          <CardTitle>Project basics</CardTitle>
          <CardDescription>
            Choose your market — units, currency, and cultural options update automatically.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">

          {/* Market selector */}
          <div className="space-y-1.5">
            <Label htmlFor="market">Market</Label>
            <Select
              id="market"
              value={marketId}
              onChange={(e) => handleMarketChange(e.target.value as MarketId)}
            >
              {MARKET_LIST.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.currencySymbol} · {m.label} · {m.unitSystem} · {m.areaUnit}
                </option>
              ))}
            </Select>
            <p className="text-xs text-slate-500">
              Currency: <strong>{market.currencySymbol} {market.currencyCode}</strong>
              {" · "}Units: <strong>{market.unitSystem} ({market.areaUnit})</strong>
            </p>
          </div>

          {/* Project name */}
          <div className="space-y-1.5">
            <Label htmlFor="project_name">Project name</Label>
            <Input
              id="project_name"
              placeholder="e.g. Sharma Residence — 3BHK"
              value={projectName}
              onChange={(e) => {
                setProjectName(e.target.value);
                setErrors((prev) => { const er = { ...prev }; delete er.projectName; return er; });
              }}
            />
            {errors.projectName && <p className="text-xs text-red-500">{errors.projectName}</p>}
          </div>

          {/* Client name */}
          <div className="space-y-1.5">
            <Label htmlFor="client_name">Client name</Label>
            <Input
              id="client_name"
              placeholder="e.g. Mr. & Mrs. Sharma"
              value={intake.client_name}
              onChange={(e) => setField("client_name", e.target.value)}
            />
            {errors.client_name && <p className="text-xs text-red-500">{errors.client_name}</p>}
          </div>

        </CardContent>
      </Card>

      {/* ── Property + Area ── */}
      <Card>
        <CardHeader>
          <CardTitle>Property details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">

          <div className="space-y-1.5">
            <Label htmlFor="property_type">Property type</Label>
            <Select
              id="property_type"
              value={intake.property_type}
              onChange={(e) => setField("property_type", e.target.value)}
            >
              <option value="">Select…</option>
              {Object.entries(PROPERTY_TYPES).map(([group, types]) => (
                <optgroup key={group} label={group}>
                  {types.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </optgroup>
              ))}
            </Select>
            {errors.property_type && <p className="text-xs text-red-500">{errors.property_type}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="total_area">
              Total area ({market.areaUnit})
            </Label>
            <div className="flex gap-2 items-center">
              <Input
                id="total_area"
                type="number"
                min={1}
                placeholder={market.unitSystem === "metric" ? "e.g. 120" : "e.g. 1400"}
                value={intake.total_area || ""}
                onChange={(e) => setField("total_area", Number(e.target.value))}
                className="flex-1"
              />
              <span className="text-sm text-slate-500 shrink-0">{market.areaUnit}</span>
            </div>
            {errors.total_area && <p className="text-xs text-red-500">{errors.total_area}</p>}
          </div>

        </CardContent>
      </Card>

      {/* ── Budget ── */}
      <Card>
        <CardHeader>
          <CardTitle>Budget</CardTitle>
          <CardDescription>
            Tiers are calibrated for the {market.label} market in {market.currencyCode}.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">

          <div className="space-y-2">
            <Label>Budget tier</Label>
            <div className="grid gap-2">
              {market.tiers.map((tier) => (
                <label
                  key={tier}
                  className={`flex items-center gap-3 rounded-xl border p-3 cursor-pointer transition-colors ${
                    intake.budget_tier === tier
                      ? "border-indigo-500 bg-indigo-50"
                      : "border-slate-200 hover:border-indigo-300"
                  }`}
                >
                  <input
                    type="radio"
                    name="budget_tier"
                    value={tier}
                    checked={intake.budget_tier === tier}
                    onChange={() => {
                      setField("budget_tier", tier);
                    }}
                    className="accent-indigo-600"
                  />
                  <span className="text-sm">{tier}</span>
                </label>
              ))}
            </div>
            {errors.budget_tier && <p className="text-xs text-red-500">{errors.budget_tier}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="budget_min">
                Min budget ({market.currencySymbol})
              </Label>
              <Input
                id="budget_min"
                type="number"
                min={0}
                placeholder="optional"
                value={intake.budget_min ?? ""}
                onChange={(e) => setField("budget_min", e.target.value ? Number(e.target.value) : null)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="budget_max">
                Max budget ({market.currencySymbol})
              </Label>
              <Input
                id="budget_max"
                type="number"
                min={0}
                placeholder="optional"
                value={intake.budget_max ?? ""}
                onChange={(e) => setField("budget_max", e.target.value ? Number(e.target.value) : null)}
              />
            </div>
          </div>

        </CardContent>
      </Card>

      {/* ── Design style ── */}
      <Card>
        <CardHeader>
          <CardTitle>Design style</CardTitle>
          <CardDescription>Select all that apply.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {DESIGN_STYLES.map((style) => {
              const selected = intake.design_style.includes(style);
              return (
                <button
                  key={style}
                  type="button"
                  onClick={() => toggleStyle(style)}
                  className={`rounded-full px-4 py-1.5 text-sm font-medium border transition-colors ${
                    selected
                      ? "bg-indigo-600 text-white border-indigo-600"
                      : "bg-white text-slate-700 border-slate-200 hover:border-indigo-300"
                  }`}
                >
                  {style}
                </button>
              );
            })}
          </div>
          {errors.design_style && (
            <p className="text-xs text-red-500 mt-2">{errors.design_style}</p>
          )}
        </CardContent>
      </Card>

      {/* ── Timeline ── */}
      <Card>
        <CardHeader>
          <CardTitle>Timeline</CardTitle>
          <CardDescription>Optional — helps with scheduling.</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="start_date">Start date</Label>
            <Input
              id="start_date"
              type="date"
              value={intake.start_date ?? ""}
              onChange={(e) => setField("start_date", e.target.value || null)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="end_date">End date</Label>
            <Input
              id="end_date"
              type="date"
              value={intake.end_date ?? ""}
              onChange={(e) => setField("end_date", e.target.value || null)}
            />
          </div>
        </CardContent>
      </Card>

      {/* ── Cultural rules — only shown if market has any ── */}
      {market.culturalRules.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Cultural & design rules</CardTitle>
            <CardDescription>
              Toggle which guidelines the AI should apply for this project.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {market.culturalRules.map((rule) => (
              <label
                key={rule.key}
                className="flex items-start gap-3 rounded-xl border p-3 cursor-pointer hover:bg-slate-50 transition-colors"
              >
                <div className="mt-0.5">
                  <input
                    type="checkbox"
                    checked={!!intake.cultural_rules[rule.key]}
                    onChange={() => toggleCulturalRule(rule.key)}
                    className="h-4 w-4 accent-indigo-600 rounded"
                  />
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-900">{rule.label}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{rule.description}</p>
                </div>
              </label>
            ))}
          </CardContent>
        </Card>
      )}

      {/* ── Special requirements ── */}
      <Card>
        <CardHeader>
          <CardTitle>Special requirements</CardTitle>
          <CardDescription>Any brief notes for the AI to factor in.</CardDescription>
        </CardHeader>
        <CardContent>
          <Textarea
            placeholder="e.g. Client has a toddler — avoid sharp corners and use child-safe materials throughout."
            value={intake.special_requirements}
            onChange={(e) => setField("special_requirements", e.target.value)}
            rows={4}
          />
        </CardContent>
      </Card>

      {/* ── Error banner ── */}
      {apiError && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-700">
          {apiError}
        </div>
      )}

      {/* ── Submit ── */}
      <div className="flex justify-end gap-3 pb-8">
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
        <Button type="submit" variant="amber" size="lg" disabled={submitting}>
          {submitting ? "Creating project…" : "Create project"}
        </Button>
      </div>

    </form>
  );
}
