import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function BillingSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string }>;
}) {
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center">
      <div className="text-center max-w-sm px-4">
        <div className="text-5xl mb-4">🎉</div>
        <h1 className="text-2xl font-semibold text-slate-900 mb-2">
          Payment successful
        </h1>
        <p className="text-slate-500 text-sm mb-6">
          Your plan has been upgraded. It may take a moment to reflect.
        </p>
        <div className="flex gap-3 justify-center">
          <Link href="/projects">
            <Button variant="default">Go to projects</Button>
          </Link>
          <Link href="/billing">
            <Button variant="outline">View billing</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
