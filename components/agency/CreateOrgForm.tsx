"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function CreateOrgForm() {
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setLoading(true);
    setError(null);
    const res = await fetch("/api/orgs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim() }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) setError(json.error?.message ?? "Could not create the organisation.");
    else router.refresh();
    setLoading(false);
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-end text-left">
      <div className="flex-1 space-y-1.5">
        <Label htmlFor="org_name">Studio name</Label>
        <Input id="org_name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Acme Interiors" required />
      </div>
      <Button type="submit" disabled={loading} className="shrink-0">
        {loading ? "Creating…" : "Create organisation"}
      </Button>
      {error && <p className="text-xs text-red-500">{error}</p>}
    </form>
  );
}
