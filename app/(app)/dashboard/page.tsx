import { createSupabaseServerClient } from '@/lib/supabase-server';
import { getUser } from '@/lib/auth';
import Link from 'next/link';

export default async function DashboardPage() {
  const user = await getUser();
  const supabase = createSupabaseServerClient();

  const { data: projects } = await supabase
    .from('projects')
    .select('id, name, status, market_code, created_at')
    .eq('owner_id', user!.id)
    .order('created_at', { ascending: false });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-gray-900">Your Projects</h1>
        <Link href="/projects/new"
          className="inline-flex items-center gap-2 bg-indigo-600 text-white text-sm font-medium px-4 py-2 rounded-xl hover:bg-indigo-700">
          + New Project
        </Link>
      </div>

      {(!projects || projects.length === 0) ? (
        <div className="text-center py-20 text-gray-400">
          <p className="text-lg">No projects yet.</p>
          <p className="text-sm mt-1">Create your first project to get started.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map(p => (
            <Link key={p.id} href={`/projects/${p.id}`}
              className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 hover:shadow-md transition-shadow space-y-2">
              <div className="flex items-start justify-between">
                <h2 className="font-medium text-gray-900 truncate">{p.name}</h2>
                <span className="text-xs text-gray-400 uppercase ml-2 shrink-0">{p.market_code}</span>
              </div>
              <span className="inline-block text-xs font-medium px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                {p.status}
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
