import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase-server';
import {
  Document, Packer, Paragraph, TextRun, HeadingLevel,
  AlignmentType, BorderStyle, Table, TableRow, TableCell, WidthType,
} from 'docx';
import type { ProposalOutput } from '@/lib/engines/proposal';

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
    .select('copy')
    .eq('project_id', projectId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!proposalRow) {
    return NextResponse.json({ error: { code: 'not_found', message: 'No proposal found. Generate one first.' } }, { status: 404 });
  }

  const p = proposalRow.copy as ProposalOutput;

  const children: Paragraph[] = [
    new Paragraph({
      text: p.title,
      heading: HeadingLevel.TITLE,
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 },
    }),
    new Paragraph({ text: p.intro, spacing: { after: 300 } }),
    new Paragraph({ text: 'Rooms & Spaces', heading: HeadingLevel.HEADING_1, spacing: { before: 400, after: 200 } }),
    ...p.rooms.flatMap(room => [
      new Paragraph({ text: room.name, heading: HeadingLevel.HEADING_2, spacing: { before: 200, after: 100 } }),
      new Paragraph({ text: room.summary, spacing: { after: 100 } }),
      ...room.highlights.map(h =>
        new Paragraph({
          children: [new TextRun({ text: `• ${h}` })],
          spacing: { after: 60 },
          indent: { left: 360 },
        })
      ),
    ]),
    new Paragraph({ text: 'Investment Summary', heading: HeadingLevel.HEADING_1, spacing: { before: 400, after: 200 } }),
    new Paragraph({ text: p.investment_summary, spacing: { after: 200 } }),
    ...(p.value_engineering_note
      ? [new Paragraph({
          children: [new TextRun({ text: 'Value Engineering Note: ', bold: true }), new TextRun(p.value_engineering_note)],
          spacing: { after: 200 },
        })]
      : []),
    new Paragraph({ text: 'Next Steps', heading: HeadingLevel.HEADING_1, spacing: { before: 400, after: 200 } }),
    ...p.next_steps.map((step, i) =>
      new Paragraph({
        children: [new TextRun({ text: `${i + 1}. ${step}` })],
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
        {
          id: 'Normal',
          name: 'Normal',
          run: { font: 'Calibri', size: 22 },
        },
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
