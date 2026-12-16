import IntakeForm from "@/components/projects/IntakeForm";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";

export const metadata = { title: "New Project — Interior Design" };

export default function NewProjectPage({ searchParams }: { searchParams: { org?: string } }) {
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-2xl mx-auto px-4 py-8">
        <Link
          href="/projects"
          className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 mb-6 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to projects
        </Link>

        <div className="mb-8">
          <h1 className="text-2xl font-semibold text-slate-900">New project</h1>
          <p className="text-slate-500 mt-1">
            Fill in the intake details — your market selection drives units, currency, and cultural guidelines.
          </p>
        </div>

        <IntakeForm orgId={searchParams.org ?? null} />
      </div>
    </div>
  );
}
