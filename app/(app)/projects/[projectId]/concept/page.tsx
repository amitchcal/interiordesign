import { createClient } from '@/lib/supabase/server';
import { notFound } from 'next/navigation';
import { getMarket } from '@/lib/market-profiles';
import { ColourPalette } from '@/components/concepts/ColourPalette';
import { MaterialPalette } from '@/components/concepts/MaterialPalette';
import { RoomConceptCard } from '@/components/concepts/RoomConceptCard';
import { CulturalNotes } from '@/components/concepts/CulturalNotes';
import { GenerateConceptButton } from '@/components/concepts/GenerateConceptButton';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ArrowLeft, Clock, Zap } from 'lucide-react';
import Link from 'next/link';
import type { MarketId } from '@/types';
import type { ConceptOutput } from '@/lib/engines/concept-schema';

export const dynamic = 'force-dynamic';

interface ConceptRow {
  id: string;
  version: number;
  created_at: string;
  input_tokens: number | null;
  output_tokens: number | null;
  concept: ConceptOutput;
}

export default async function ProjectConceptPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  const supabase = createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) notFound();

  const { data: project } = await supabase
    .from('projects')
    .select('id, name, market_profile_id, intake, status')
    .eq('id', projectId)
    .single();

  if (!project) notFound();

  const { data: validation } = await supabase
    .from('project_validations')
    .select('ok, issues')
    .eq('project_id', projectId)
    .maybeSingle();

  const { data: concepts } = await supabase
    .from('design_concepts')
    .select('id, version, created_at, input_tokens, output_tokens, concept')
    .eq('project_id', projectId)
    .order('version', { ascending: false });

  const latest = concepts?.[0] as ConceptRow | undefined;
  const market = getMarket(project.market_profile_id as MarketId);

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-4xl mx-auto px-4 py-8">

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
              Design concept · {market.label} · {market.currencySymbol}
            </p>
          </div>
          <GenerateConceptButton
            projectId={projectId}
            hasValidation={!!validation}
            validationOk={validation?.ok ?? true}
          />
        </div>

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

        {concepts && concepts.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-2 mb-6">
            {(concepts as ConceptRow[]).map((c) => (
              <span
                key={c.id}
                className={`shrink-0 text-xs px-3 py-1 rounded-full border ${
                  c.id === latest?.id
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                v{c.version} · {new Date(c.created_at).toLocaleDateString()}
              </span>
            ))}
          </div>
        )}

        {!latest && (
          <div className="text-center py-20 text-slate-400">
            <Zap className="h-10 w-10 mx-auto mb-3 opacity-40" />
            <p className="font-medium text-slate-600">No concept generated yet</p>
            <p className="text-sm mt-1">Click &quot;Generate concept&quot; to create the first version.</p>
          </div>
        )}

        {latest && (() => {
          const c: ConceptOutput = latest.concept;
          return (
            <div className="space-y-6">
              <div className="flex flex-wrap gap-3 items-center text-xs text-slate-500">
                <span>Version <strong className="text-slate-800">v{latest.version}</strong></span>
                <span>·</span>
                <span className="flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {new Date(latest.created_at).toLocaleString()}
                </span>
                {latest.input_tokens && (
                  <>
                    <span>·</span>
                    <span>{((latest.input_tokens ?? 0) + (latest.output_tokens ?? 0)).toLocaleString()} tokens</span>
                  </>
                )}
                <div className="flex gap-1 ml-auto flex-wrap">
                  {c.tags.map((tag) => (
                    <Badge key={tag} variant="outline">{tag}</Badge>
                  ))}
                </div>
              </div>

              <Card>
                <CardHeader><CardTitle>Concept narrative</CardTitle></CardHeader>
                <CardContent>
                  <p className="text-slate-700 leading-relaxed">{c.concept_narrative}</p>
                  <p className="text-xs text-slate-400 mt-3">
                    Estimated timeline: <strong>{c.estimated_timeline_weeks} weeks</strong>
                  </p>
                </CardContent>
              </Card>

              <div className="grid gap-6 md:grid-cols-2">
                <Card>
                  <CardHeader><CardTitle>Colour palette</CardTitle></CardHeader>
                  <CardContent><ColourPalette colours={c.colour_palette} /></CardContent>
                </Card>
                <Card>
                  <CardHeader><CardTitle>Material palette</CardTitle></CardHeader>
                  <CardContent><MaterialPalette materials={c.material_palette} /></CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader><CardTitle>Cultural &amp; design rules</CardTitle></CardHeader>
                <CardContent><CulturalNotes notes={c.cultural_notes} /></CardContent>
              </Card>

              <div>
                <h2 className="text-lg font-semibold text-slate-900 mb-4">Room concepts</h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  {c.rooms.map((room) => (
                    <RoomConceptCard key={room.room_name} room={room} />
                  ))}
                </div>
              </div>
            </div>
          );
        })()}

      </div>
    </div>
  );
}
