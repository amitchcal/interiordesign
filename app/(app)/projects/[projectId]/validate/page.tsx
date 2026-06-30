import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { ValidationGateClient } from './ValidationGateClient';
import type { ValidationResult, CulturalOverrides } from '@/types/validation';

interface PageProps {
  params: Promise<{ projectId: string }>;
}

export default async function ValidatePage({ params }: PageProps) {
  const { projectId } = await params;
  const supabase = createClient();

  const { data: project, error } = await supabase
    .from('projects')
    .select('id, name, status, validation_result, cultural_overrides')
    .eq('id', projectId)
    .single();

  if (error || !project) redirect('/dashboard');

  if (project.status === 'concept' || project.status === 'complete') {
    redirect(`/projects/${projectId}/concept`);
  }

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-10">
      <div className="mx-auto max-w-2xl">
        <p className="mb-1 text-xs font-medium uppercase tracking-widest text-indigo-500">
          Step 2 of 4
        </p>
        <h1 className="mb-6 text-2xl font-semibold text-gray-900">
          {project.name ?? 'Your project'} — Validation
        </h1>
      </div>

      <ValidationGateClient
        projectId={projectId}
        initialResult={(project.validation_result as ValidationResult) ?? null}
        initialOverrides={(project.cultural_overrides as CulturalOverrides) ?? {}}
        redirectTo={`/projects/${projectId}/concept`}
      />
    </main>
  );
}
