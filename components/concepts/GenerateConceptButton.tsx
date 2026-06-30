"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Sparkles } from "lucide-react";

export function GenerateConceptButton({ projectId, hasValidation, validationOk }: {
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
      const res = await fetch(`/api/projects/${projectId}/concept`, { method: "POST" });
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
        <Sparkles className="h-4 w-4" />
        {loading ? "Generating concept…" : "Generate concept"}
      </Button>
      {blocked && (
        <p className="text-xs text-red-500">
          Project validation failed. Fix the issues below before generating.
        </p>
      )}
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  );
}
