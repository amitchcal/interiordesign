import Anthropic from '@anthropic-ai/sdk';
import fs from 'fs';
import path from 'path';
import { getRates } from '@/lib/market';
import { BoqEngineOutputSchema, type BoqEngineOutput } from '@/types/boq';
import type { ProjectIntake } from '@/types/validation';
import type { RateRow } from '@/types/market';

export type { BoqEngineOutput };
export { BoqEngineOutputSchema };

const client = new Anthropic();

function readPrompt(filename: string): string {
  return fs.readFileSync(path.join(process.cwd(), 'docs', 'prompts', filename), 'utf-8');
}

function inrToPaise(inr: number): number {
  return Math.round(inr * 100);
}

function reconcile(output: BoqEngineOutput): BoqEngineOutput {
  const items = output.boq_items.map((item) => {
    const tax_minor = Math.floor((item.amount_minor * item.tax_rate_bps) / 10000);
    const total_minor = item.amount_minor + tax_minor;
    return { ...item, tax_minor, total_minor };
  });

  const categoryMap = new Map<string, { subtotal: number; tax: number; total: number; count: number }>();
  for (const item of items) {
    const prev = categoryMap.get(item.category) ?? { subtotal: 0, tax: 0, total: 0, count: 0 };
    categoryMap.set(item.category, {
      subtotal: prev.subtotal + item.amount_minor,
      tax:      prev.tax + item.tax_minor,
      total:    prev.total + item.total_minor,
      count:    prev.count + 1,
    });
  }

  const boq_summaries = Array.from(categoryMap.entries()).map(([category, v]) => ({
    category,
    subtotal_minor: v.subtotal,
    tax_minor:      v.tax,
    total_minor:    v.total,
    item_count:     v.count,
  }));

  const subtotal_minor = boq_summaries.reduce((s, r) => s + r.subtotal_minor, 0);
  const tax_minor      = boq_summaries.reduce((s, r) => s + r.tax_minor, 0);
  const total_minor    = subtotal_minor + tax_minor;
  const budget_minor   = output.overall.budget_minor;
  const budget_delta_minor = total_minor - budget_minor;

  const value_engineering = budget_delta_minor > 0
    ? output.value_engineering
        .map((ve) => ({ ...ve, saving_minor: Math.round(ve.saving_minor) }))
        .sort((a, b) => a.rank - b.rank)
        .slice(0, 3)
    : [];

  return {
    boq_items: items,
    boq_summaries,
    overall: { subtotal_minor, tax_minor, total_minor, budget_minor, budget_delta_minor },
    value_engineering,
  };
}

export async function generateBoq(
  intake: ProjectIntake,
  marketCode = 'IN'
): Promise<BoqEngineOutput> {
  const masterPrompt = readPrompt('master.md');
  const boqPrompt    = readPrompt('boq-engine.md');
  const systemPrompt = `${masterPrompt}\n\n---\n\n${boqPrompt}`;

  const rates: RateRow[] = await getRates(marketCode);

  const budget_inr   = Number(intake.budget_inr ?? 0);
  const budget_minor = inrToPaise(budget_inr);

  const userMessage = `
Project brief:
${JSON.stringify({ ...intake, budget_minor }, null, 2)}

Rate library (${rates.length} items):
${JSON.stringify(
  rates.map((r) => ({
    item_code:    r.item_code,
    category:     r.category,
    sub_category: r.sub_category,
    label:        r.label,
    unit:         r.unit,
    tier:         r.tier,
    region:       r.region,
    rate_min:     r.rate_min,
    rate_typical: r.rate_typical,
    rate_max:     r.rate_max,
  })),
  null,
  2
)}

Generate the BOQ. Use budget_minor = ${budget_minor} in the overall object.
`.trim();

  const response = await client.messages.create({
    model:       'claude-haiku-4-5-20251001',
    max_tokens:  8192,
    temperature: 0.2,
    system:      systemPrompt,
    messages:    [{ role: 'user', content: userMessage }],
  });

  const text = response.content
    .filter((b): b is Anthropic.TextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('')
    .trim();

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error(`BOQ engine returned non-JSON: ${text.slice(0, 300)}`);
  }

  const parsed = BoqEngineOutputSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(`BOQ schema validation failed: ${parsed.error.message}`);
  }

  return reconcile({ ...parsed.data, overall: { ...parsed.data.overall, budget_minor } });
}
