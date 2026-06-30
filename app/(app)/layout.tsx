import { redirect } from 'next/navigation';
import { getUser } from '@/lib/auth';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  if (!user) redirect('/login');

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white border-b border-gray-100 px-6 py-3 flex items-center justify-between">
        <span className="font-semibold text-indigo-600 text-lg">Interior AI</span>
        <div className="flex items-center gap-6 text-sm text-gray-600">
          <a href="/dashboard" className="hover:text-indigo-600">Projects</a>
          <a href="/dna" className="hover:text-indigo-600">Designer DNA</a>
          <a href="/billing" className="hover:text-indigo-600">Billing</a>
          <a href="/api/auth/logout" className="hover:text-red-500">Log out</a>
        </div>
      </nav>
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">{children}</main>
    </div>
  );
}
