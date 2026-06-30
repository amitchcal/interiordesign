import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase-server';
import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType } from 'docx';
import type { ProposalOutput } from '@/lib/engines/proposal-schema';

type Params = { params: Promise<{ projectId: string }> };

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

  const { data: proposalRow } = await supabase
    .from('proposals')
    .select('proposal')
    .eq('project_id', projectId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!proposalRow) {
    return NextResponse.json({ error: { code: 'not_found', message: 'No proposal found. Generate one first.' } }, { status: 404 });
  }

  const p = proposalRow.proposal as ProposalOutput;

  const children: Paragraph[] = [
    new Paragraph({
      text: project.name as string,
      heading: HeadingLevel.TITLE,
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 },
    }),
    new Paragraph({
      children: [new TextRun({ text: p.design_vision, italics: true })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 },
    }),
    new Paragraph({ text: 'Executive Summary', heading: HeadingLevel.HEADING_1, spacing: { before: 400, after: 200 } }),
    new Paragraph({ text: p.executive_summary, spacing: { after: 300 } }),
    new Paragraph({ text: 'Scope of Work', heading: HeadingLevel.HEADING_1, spacing: { before: 400, after: 200 } }),
    ...p.scope_of_work.map((s) =>
      new Paragraph({
        children: [
          new TextRun({ text: s.included ? '✓  ' : '–  ', bold: true }),
          new TextRun({ text: `${s.category}: `, bold: true }),
          new TextRun({ text: s.description }),
        ],
        spacing: { after: 100 },
        indent: { left: 360 },
      })
    ),
    new Paragraph({ text: 'Project Timeline', heading: HeadingLevel.HEADING_1, spacing: { before: 400, after: 200 } }),
    ...p.timeline_milestones.map((m) =>
      new Paragraph({
        children: [
          new TextRun({ text: `${m.phase} (${m.duration_weeks}w): `, bold: true }),
          new TextRun({ text: m.description }),
        ],
        spacing: { after: 100 },
        indent: { left: 360 },
      })
    ),
    new Paragraph({ text: 'Payment Schedule', heading: HeadingLevel.HEADING_1, spacing: { before: 400, after: 200 } }),
    ...p.payment_schedule.map((pay) =>
      new Paragraph({
        children: [
          new TextRun({ text: `${pay.milestone} (${pay.percentage}%): `, bold: true }),
          new TextRun({ text: `${p.boq_summary.currency_symbol}${pay.amount.toLocaleString('en-IN')}` }),
        ],
        spacing: { after: 100 },
        indent: { left: 360 },
      })
    ),
    new Paragraph({ text: '', spacing: { before: 600 } }),
    new Paragraph({
      children: [new TextRun({ text: p.disclaimer, italics: true, size: 18, color: '666666' })],
    }),
  ];

  const doc = new Document({
    sections: [{ children }],
    styles: {
      paragraphStyles: [
        { id: 'Normal', name: 'Normal', run: { font: 'Calibri', size: 22 } },
      ],
    },
  });

  const buf = Buffer.from(await Packer.toBuffer(doc));
  const filename = `Proposal-${(project.name as string).replace(/[^a-zA-Z0-9]/g, '-')}.docx`;

  return new NextResponse(buf, {
    status: 200,
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  });
}
