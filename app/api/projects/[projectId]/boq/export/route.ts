import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase-server';
import * as XLSX from 'xlsx';

type Params = { params: Promise<{ projectId: string }> };

function formatMoney(minor: number, currency: string): string {
  const major = minor / 100;
  return `${currency} ${major.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
}

export async function GET(_request: NextRequest, { params }: Params) {
  const user = await requireUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: { code: 'unauthorized', message: 'Please sign in to continue.' } }, { status: 401 });
  }

  const { projectId } = await params;
  const supabase = createSupabaseServerClient();

  const { data: project } = await supabase
    .from('projects')
    .select('id, name')
    .eq('id', projectId)
    .eq('user_id', user.id)
    .single();

  if (!project) {
    return NextResponse.json({ error: { code: 'not_found', message: 'Project not found.' } }, { status: 404 });
  }

  const [{ data: items }, { data: summary }] = await Promise.all([
    supabase.from('boq_items').select('*').eq('project_id', projectId).eq('version', 1).order('room'),
    supabase.from('boq_summaries').select('*').eq('project_id', projectId).eq('version', 1).maybeSingle(),
  ]);

  if (!items?.length || !summary) {
    return NextResponse.json({ error: { code: 'not_found', message: 'No BOQ found. Generate one first.' } }, { status: 404 });
  }

  const currency = summary.currency as string;

  // Build rows
  const rows = items.map((item: Record<string, unknown>, i: number) => ({
    '#': i + 1,
    Room: item.room,
    Spec: item.spec,
    'Item Code': item.item_code ?? '',
    Qty: item.qty,
    Unit: item.unit,
    'Rate (minor)': item.rate_minor,
    Rate: formatMoney(item.rate_minor as number, currency),
    'Amount (minor)': item.amount_minor,
    Amount: formatMoney(item.amount_minor as number, currency),
    Tier: item.tier,
  }));

  const ws = XLSX.utils.json_to_sheet(rows);

  // Add summary rows
  const summaryRows = [
    {},
    { '#': '', Room: '', Spec: 'Subtotal', Amount: formatMoney(summary.subtotal_minor as number, currency) },
    { '#': '', Room: '', Spec: 'Tax', Amount: formatMoney(summary.tax_minor as number, currency) },
    { '#': '', Room: '', Spec: 'TOTAL', Amount: formatMoney(summary.total_minor as number, currency) },
  ];
  XLSX.utils.sheet_add_json(ws, summaryRows, { skipHeader: true, origin: -1 });

  // Column widths
  ws['!cols'] = [
    { wch: 4 }, { wch: 20 }, { wch: 40 }, { wch: 12 }, { wch: 8 }, { wch: 8 },
    { wch: 0 }, { wch: 16 }, { wch: 0 }, { wch: 16 }, { wch: 10 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'BOQ');

  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  const filename = `BOQ-${(project.name as string).replace(/[^a-zA-Z0-9]/g, '-')}.xlsx`;

  return new NextResponse(buf, {
    status: 200,
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  });
}
