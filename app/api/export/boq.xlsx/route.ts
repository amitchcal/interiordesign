import { NextRequest, NextResponse } from 'next/server'
import ExcelJS from 'exceljs'
import { requireUser } from '@/lib/auth'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import type { BoqItem, BoqSummary, BoqOverall, ValueEngineeringOption } from '@/types/boq'

// Convert paise integer → INR display string  e.g. 150050 → "₹1,500.50"
function fmt(paise: number): string {
  const inr = paise / 100
  return '₹' + inr.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

// Excel number value in INR (for formula cells / number formatting)
function inr(paise: number): number {
  return paise / 100
}

const INR_FORMAT = '₹#,##,##0.00'

const COLORS = {
  headerBg:   '4F46E5',  // indigo-600
  headerFg:   'FFFFFF',
  summaryBg:  'EEF2FF',  // indigo-50
  totalBg:    'C7D2FE',  // indigo-200
  overBudget: 'FEE2E2',  // red-100
  underBudget:'D1FAE5',  // green-100
  amber:      'FEF3C7',  // amber-100
}

function applyHeaderStyle(row: ExcelJS.Row) {
  row.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FF' + COLORS.headerFg }, size: 10 }
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + COLORS.headerBg } }
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
    cell.border = {
      bottom: { style: 'thin', color: { argb: 'FFE0E7FF' } },
    }
  })
  row.height = 28
}

function applyMoneyCell(cell: ExcelJS.Cell, paise: number) {
  cell.value = inr(paise)
  cell.numFmt = INR_FORMAT
  cell.alignment = { horizontal: 'right' }
}

export async function GET(req: NextRequest) {
  const user = await requireUser().catch(() => null)
  if (!user) {
    return NextResponse.json({ error: { code: 'unauthorized', message: 'Please sign in to continue.' } }, { status: 401 })
  }

  const { searchParams } = new URL(req.url)
  const projectId = searchParams.get('project_id')

  if (!projectId) {
    return NextResponse.json({ error: 'project_id query param required' }, { status: 400 })
  }

  const supabase = createSupabaseServerClient()

  const [{ data: items, error: e1 }, { data: summaries, error: e2 }, { data: project, error: e3 }] =
    await Promise.all([
      supabase
        .from('boq_items')
        .select('*')
        .eq('project_id', projectId)
        .order('sort_order'),
      supabase
        .from('boq_summaries')
        .select('*')
        .eq('project_id', projectId)
        .order('category'),
      supabase
        .from('projects')
        .select('name, boq_meta, intake')
        .eq('id', projectId)
        .single(),
    ])

  if (e1 ?? e2 ?? e3) {
    return NextResponse.json({ error: 'Failed to load BOQ data' }, { status: 500 })
  }

  const boqItems    = (items ?? []) as BoqItem[]
  const boqSummaries = (summaries ?? []) as BoqSummary[]
  const meta         = (project?.boq_meta ?? {}) as BoqOverall & {
    value_engineering?: ValueEngineeringOption[]
    generated_at?: string
  }
  const projectName  = (project?.name as string) ?? 'Interior Design Project'
  const intake       = (project?.intake ?? {}) as Record<string, unknown>

  // ── Build workbook ────────────────────────────────────────────────────────
  const wb = new ExcelJS.Workbook()
  wb.creator  = 'Interior Design AI Platform'
  wb.created  = new Date()
  wb.modified = new Date()

  // ── Sheet 1: BOQ Detail ───────────────────────────────────────────────────
  const ws = wb.addWorksheet('BOQ Detail', {
    pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true },
  })

  ws.columns = [
    { key: 'sno',          width: 5  },
    { key: 'item_code',    width: 14 },
    { key: 'category',     width: 18 },
    { key: 'label',        width: 40 },
    { key: 'unit',         width: 7  },
    { key: 'quantity',     width: 10 },
    { key: 'rate',         width: 14 },
    { key: 'amount',       width: 16 },
    { key: 'gst',          width: 14 },
    { key: 'total',        width: 16 },
    { key: 'notes',        width: 30 },
  ]

  // Title block
  ws.mergeCells('A1:K1')
  const titleCell = ws.getCell('A1')
  titleCell.value    = projectName + ' — Bill of Quantities'
  titleCell.font     = { bold: true, size: 14, color: { argb: 'FF1E1B4B' } }
  titleCell.alignment = { horizontal: 'center' }
  ws.getRow(1).height = 32

  ws.mergeCells('A2:K2')
  const subCell = ws.getCell('A2')
  subCell.value = [
    intake.space_type,
    intake.location_city,
    meta.generated_at ? `Generated ${new Date(meta.generated_at).toLocaleDateString('en-IN')}` : '',
  ].filter(Boolean).join('  •  ')
  subCell.font      = { size: 10, color: { argb: 'FF6366F1' } }
  subCell.alignment = { horizontal: 'center' }
  ws.getRow(2).height = 18

  ws.addRow([])   // spacer row 3

  // Column headers row 4
  const headerRow = ws.addRow([
    'S.No', 'Item Code', 'Category', 'Description', 'Unit',
    'Qty', 'Rate (₹)', 'Amount (₹)', 'GST @18%', 'Total (₹)', 'Notes',
  ])
  applyHeaderStyle(headerRow)

  // Group items by category, add category sub-header rows
  const categories = [...new Set(boqItems.map((i) => i.category))]
  let sno = 1

  for (const cat of categories) {
    const catItems = boqItems.filter((i) => i.category === cat)

    // Category label row
    const catRow = ws.addRow([cat, '', '', '', '', '', '', '', '', '', ''])
    ws.mergeCells(`A${catRow.number}:K${catRow.number}`)
    catRow.getCell(1).font = { bold: true, size: 10, color: { argb: 'FF4338CA' } }
    catRow.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0E7FF' } }
    catRow.height = 18

    for (const item of catItems) {
      const row = ws.addRow([
        sno++,
        item.item_code,
        item.category,
        item.label,
        item.unit,
        item.quantity,
        null,        // rate — set as number below
        null,        // amount
        null,        // tax
        null,        // total
        item.notes ?? '',
      ])
      applyMoneyCell(row.getCell(7),  item.rate_minor)
      applyMoneyCell(row.getCell(8),  item.amount_minor)
      applyMoneyCell(row.getCell(9),  item.tax_minor)
      applyMoneyCell(row.getCell(10), item.total_minor)
      row.getCell(6).alignment  = { horizontal: 'center' }
      row.getCell(5).alignment  = { horizontal: 'center' }
      row.height = 16
    }

    // Category subtotal row
    const summary = boqSummaries.find((s) => s.category === cat)
    if (summary) {
      const sumRow = ws.addRow([
        '', '', '', `${cat} Subtotal`, '', '', '', null, null, null, '',
      ])
      applyMoneyCell(sumRow.getCell(8),  summary.subtotal_minor)
      applyMoneyCell(sumRow.getCell(9),  summary.tax_minor)
      applyMoneyCell(sumRow.getCell(10), summary.total_minor)
      sumRow.eachCell((c) => {
        c.font = { bold: true, size: 9 }
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + COLORS.summaryBg } }
      })
      sumRow.height = 16
    }

    ws.addRow([]) // spacer between categories
  }

  // Grand total row
  ws.addRow([])
  const grandRow = ws.addRow([
    '', '', '', 'GRAND TOTAL (excl. GST)', '', '', '', null, null, null, '',
  ])
  ws.mergeCells(`D${grandRow.number}:G${grandRow.number}`)
  applyMoneyCell(grandRow.getCell(8),  meta.subtotal_minor ?? 0)
  applyMoneyCell(grandRow.getCell(9),  meta.tax_minor ?? 0)
  applyMoneyCell(grandRow.getCell(10), meta.total_minor ?? 0)
  grandRow.eachCell((c) => {
    c.font = { bold: true, size: 11, color: { argb: 'FF1E1B4B' } }
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + COLORS.totalBg } }
  })
  grandRow.height = 22

  // Budget vs. actual row
  const isOverBudget = (meta.budget_delta_minor ?? 0) > 0
  const budgetRow = ws.addRow([
    '', '', '', isOverBudget ? '⚠ OVER BUDGET BY' : '✓ UNDER BUDGET BY',
    '', '', '', '', '', null, '',
  ])
  ws.mergeCells(`D${budgetRow.number}:I${budgetRow.number}`)
  applyMoneyCell(budgetRow.getCell(10), Math.abs(meta.budget_delta_minor ?? 0))
  budgetRow.eachCell((c) => {
    c.font = { bold: true, size: 10 }
    c.fill = {
      type: 'pattern', pattern: 'solid',
      fgColor: { argb: 'FF' + (isOverBudget ? COLORS.overBudget : COLORS.underBudget) },
    }
  })
  budgetRow.height = 20

  // ── Sheet 2: Summary ──────────────────────────────────────────────────────
  const ws2 = wb.addWorksheet('Summary')
  ws2.columns = [
    { key: 'label',  width: 30 },
    { key: 'amount', width: 20 },
  ]

  const s = (label: string, paise: number | undefined, bold = false) => {
    const r = ws2.addRow([label, null])
    applyMoneyCell(r.getCell(2), paise ?? 0)
    if (bold) r.eachCell((c) => { c.font = { bold: true } })
    return r
  }

  ws2.addRow(['Category', 'Total (incl. GST)'])
  applyHeaderStyle(ws2.getRow(ws2.lastRow!.number))

  for (const sum of boqSummaries) {
    s(sum.category, sum.total_minor)
  }
  ws2.addRow([])
  s('Subtotal (excl. GST)', meta.subtotal_minor)
  s('GST @ 18%',            meta.tax_minor)
  s('TOTAL (incl. GST)',    meta.total_minor, true)
  s('Client Budget',        meta.budget_minor)
  const deltaRow = s('Budget Delta',       Math.abs(meta.budget_delta_minor ?? 0), true)
  deltaRow.getCell(1).value = isOverBudget ? '⚠ Over budget by' : '✓ Under budget by'
  deltaRow.eachCell((c) => {
    c.fill = {
      type: 'pattern', pattern: 'solid',
      fgColor: { argb: 'FF' + (isOverBudget ? COLORS.overBudget : COLORS.underBudget) },
    }
  })

  // ── Sheet 3: Value Engineering (only when over budget) ────────────────────
  const veOptions = (meta as Record<string, unknown>).value_engineering as ValueEngineeringOption[] | undefined
  if (isOverBudget && veOptions && veOptions.length > 0) {
    const ws3 = wb.addWorksheet('Value Engineering')
    ws3.columns = [
      { key: 'rank',        width: 6  },
      { key: 'title',       width: 40 },
      { key: 'description', width: 60 },
      { key: 'items',       width: 30 },
      { key: 'saving',      width: 18 },
    ]

    const veHeader = ws3.addRow(['Rank', 'Option', 'Description', 'Items Affected', 'Saving (₹)'])
    applyHeaderStyle(veHeader)

    for (const ve of veOptions) {
      const r = ws3.addRow([
        ve.rank,
        ve.title,
        ve.description,
        ve.item_codes_affected.join(', '),
        null,
      ])
      applyMoneyCell(r.getCell(5), ve.saving_minor)
      r.getCell(2).font = { bold: true }
      r.getCell(3).alignment = { wrapText: true }
      r.height = 40
      r.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + COLORS.amber } }
    }
  }

  // ── Stream response ───────────────────────────────────────────────────────
  const buffer = await wb.xlsx.writeBuffer()
  const slug   = projectName.replace(/[^a-z0-9]/gi, '-').toLowerCase().slice(0, 40)
  const filename = `boq-${slug}-${Date.now()}.xlsx`

  return new NextResponse(buffer as unknown as BodyInit, {
    status: 200,
    headers: {
      'Content-Type':        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control':       'no-store',
    },
  })
}
