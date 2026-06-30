'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import FloorplanUploader from '@/components/projects/FloorplanUploader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { CheckCircle2, Edit2 } from 'lucide-react';

interface Room {
  id: string;
  name: string;
  area: number | null;
  area_unit: string;
  notes: string | null;
}

interface Props {
  projectId: string;
  areaUnit: string;
  initialRooms: Room[];
}

export default function FloorplanSection({ projectId, areaUnit, initialRooms }: Props) {
  const router = useRouter();
  const [rooms, setRooms] = useState<Room[]>(initialRooms);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(initialRooms.length > 0);
  const [editing, setEditing] = useState(initialRooms.length === 0);
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = async (drafts: Array<{ name: string; area: string; area_unit: string; notes: string }>) => {
    setSaving(true);
    setError(null);

    try {
      const res = await fetch(`/api/projects/${projectId}/rooms`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rooms: drafts.map(d => ({
            name: d.name.trim(),
            area: d.area ? Number(d.area) : null,
            area_unit: d.area_unit,
            notes: d.notes || null,
          })),
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        setError(json.error?.message ?? 'Failed to save rooms.');
        return;
      }

      setRooms(json.rooms);
      setSaved(true);
      setEditing(false);
      router.refresh();
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (!editing && saved && rooms.length > 0) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-green-500" />
              Floor Plan — {rooms.length} room{rooms.length !== 1 ? 's' : ''}
            </CardTitle>
            <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
              <Edit2 className="h-3.5 w-3.5 mr-1" /> Edit
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="divide-y divide-slate-100">
            {rooms.map(r => (
              <div key={r.id} className="py-2.5 flex justify-between text-sm">
                <span className="font-medium text-slate-800">{r.name}</span>
                <span className="text-slate-500">
                  {r.area != null ? `${r.area} ${r.area_unit}` : '—'}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Floor Plan</CardTitle>
        <p className="text-sm text-slate-500">Upload a floor plan image to auto-detect rooms, or enter them manually.</p>
      </CardHeader>
      <CardContent>
        {error && <p className="text-sm text-red-600 mb-4">{error}</p>}
        <FloorplanUploader
          projectId={projectId}
          areaUnit={areaUnit}
          onConfirm={handleConfirm}
        />
        {saving && <p className="text-sm text-slate-500 mt-3">Saving rooms…</p>}
      </CardContent>
    </Card>
  );
}
