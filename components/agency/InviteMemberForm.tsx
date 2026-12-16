"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

export function InviteMemberForm({ orgId }: { orgId: string }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"designer" | "viewer">("designer");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    setError(null);
    setSuccess(false);

    const res = await fetch(`/api/orgs/${orgId}/members`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim(), role }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error?.message ?? "Failed to invite member.");
    } else {
      setSuccess(true);
      setEmail("");
      router.refresh();
    }
    setLoading(false);
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <div className="flex-1 space-y-1.5">
        <Label htmlFor="invite_email">Email address</Label>
        <Input
          id="invite_email"
          type="email"
          placeholder="colleague@studio.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </div>
      <div className="space-y-1.5 w-36">
        <Label htmlFor="invite_role">Role</Label>
        <Select
          id="invite_role"
          value={role}
          onChange={(e) => setRole(e.target.value as "designer" | "viewer")}
        >
          <option value="designer">Designer</option>
          <option value="viewer">Viewer</option>
        </Select>
      </div>
      <Button type="submit" disabled={loading} className="shrink-0">
        {loading ? "Inviting…" : "Invite"}
      </Button>
      {error && <p className="text-xs text-red-500 sm:col-span-3">{error}</p>}
      {success && <p className="text-xs text-green-600">Member invited successfully.</p>}
    </form>
  );
}
