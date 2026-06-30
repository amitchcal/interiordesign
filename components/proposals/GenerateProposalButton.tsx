"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { FileText } from "lucide-react";

export function GenerateProposalButton({
  projectId,
  hasValidation,
  validationOk,
}: {
  projectId: string;
  hasValidation: boolean;
  validationOk: boolean;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const blocked = hasValidation && !validationOk;

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/proposal`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Generation failed. Please try again.");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error. Please check your connection.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-2">
      <Button
        onClick={handleGenerate}
        disabled={loading || blocked}
        variant="amber"
        size="lg"
        className="gap-2"
      >
        <FileText className="h-4 w-4" />
        {loading ? "Generating proposal & PDF…" : "Generate proposal"}
      </Button>
      {blocked && (
        <p className="text-xs text-red-500">
          Validation failed — fix issues before generating a proposal.
        </p>
      )}
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  );
}
