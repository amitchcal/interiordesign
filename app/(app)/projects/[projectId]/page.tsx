import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import FloorplanSection from './FloorplanSection';
import type { Project } from '@/types';

export const metadata = { title: 'Project — Interior Design' };

type Props = { params: Promise<{ projectId: string }> };

export default async function ProjectPage({ params }: Props) {
  const { projectId } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: project } = await supabase
    .from('projects')
    .select('*')
    .eq('id', projectId)
    .eq('user_id', user.id)
    .single();

  if (!project) redirect('/projects');

  const p = project as Project;
  const areaUnit = (p.intake as { area_unit?: string } | null)?.area_unit ?? 'sq ft';

  // Fetch existing rooms
  const { data: rooms } = await supabase
    .from('rooms')
    .select('id, name, area, area_unit, notes')
    .eq('project_id', projectId)
    .order('created_at');

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-3xl mx-auto px-4 py-8">
        <Link
          href="/projects"
          className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 mb-6 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to projects
        </Link>

        <div className="mb-8">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold text-slate-900">{p.name}</h1>
            <span className="text-xs bg-slate-100 text-slate-600 rounded-full px-2.5 py-0.5 font-medium capitalize">
              {p.status}
            </span>
          </div>
          {p.intake && (
            <p className="text-slate-500 text-sm mt-1">
              {(p.intake as { property_type?: string }).property_type} ·{' '}
              {(p.intake as { total_area?: number }).total_area} {areaUnit} ·{' '}
              {p.market_profile_id}
            </p>
          )}
        </div>

        {/* Floor plan section */}
        <FloorplanSection
          projectId={projectId}
          areaUnit={areaUnit}
          initialRooms={(rooms ?? []) as Array<{ id: string; name: string; area: number | null; area_unit: string; notes: string | null }>}
        />
      </div>
    </div>
  );
}
