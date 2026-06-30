'use client';

import { useState, useRef, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Upload, Plus, Trash2, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ParsedRoom } from '@/lib/engines/floorplan';

interface RoomDraft {
  name: string;
  area: string;
  area_unit: string;
  notes: string;
  confidence?: number; // from parse; undefined = manual
}

interface FloorplanUploaderProps {
  projectId: string;
  areaUnit: string;
  onConfirm: (rooms: RoomDraft[]) => void;
}

export default function FloorplanUploader({ projectId, areaUnit, onConfirm }: FloorplanUploaderProps) {
  const [step, setStep] = useState<'upload' | 'confirm' | 'manual'>('upload');
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [parseNotes, setParseNotes] = useState('');
  const [rooms, setRooms] = useState<RoomDraft[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = useCallback(async (file: File) => {
    setError(null);
    setPreviewUrl(URL.createObjectURL(file));
    setUploading(true);

    const fd = new FormData();
    fd.append('file', file);

    try {
      const res = await fetch(`/api/projects/${projectId}/floorplan`, { method: 'POST', body: fd });
      const json = await res.json();

      if (!res.ok) {
        setError(json.error?.message ?? 'Upload failed.');
        setStep('manual');
        return;
      }

      const parsed = json.result as { rooms: ParsedRoom[]; parse_notes: string; area_unit: string };
      setParseNotes(parsed.parse_notes);

      if (!parsed.rooms.length) {
        setError('No rooms detected. Please enter them manually.');
        setRooms([emptyRoom(areaUnit)]);
        setStep('manual');
        return;
      }

      setRooms(
        parsed.rooms.map(r => ({
          name: r.name,
          area: r.area != null ? String(r.area) : '',
          area_unit: parsed.area_unit || areaUnit,
          notes: r.notes,
          confidence: r.confidence,
        }))
      );
      setStep('confirm');
    } catch {
      setError('Network error. Please try again or enter rooms manually.');
      setRooms([emptyRoom(areaUnit)]);
      setStep('manual');
    } finally {
      setUploading(false);
    }
  }, [projectId, areaUnit]);

  const onInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  const updateRoom = (i: number, key: keyof RoomDraft, value: string) => {
    setRooms(prev => prev.map((r, idx) => idx === i ? { ...r, [key]: value } : r));
  };

  const removeRoom = (i: number) => {
    setRooms(prev => prev.filter((_, idx) => idx !== i));
  };

  const addRoom = () => {
    setRooms(prev => [...prev, emptyRoom(areaUnit)]);
  };

  const handleConfirm = () => {
    const valid = rooms.filter(r => r.name.trim());
    if (!valid.length) { setError('Add at least one room.'); return; }
    onConfirm(valid);
  };

  // ── render ─────────────────────────────────────────────────────────────────

  if (step === 'upload') {
    return (
      <div className="space-y-4">
        <div
          className={cn(
            'border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-colors',
            dragging ? 'border-indigo-400 bg-indigo-50' : 'border-slate-200 hover:border-indigo-300 hover:bg-slate-50'
          )}
          onDragOver={e => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          onClick={() => fileRef.current?.click()}
        >
          {uploading ? (
            <div className="flex flex-col items-center gap-3">
              <Loader2 className="h-8 w-8 text-indigo-500 animate-spin" />
              <p className="text-slate-600 text-sm">Uploading and parsing floor plan…</p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3">
              <Upload className="h-8 w-8 text-slate-400" />
              <div>
                <p className="text-slate-700 font-medium">Drop floor plan here</p>
                <p className="text-slate-400 text-sm mt-0.5">JPEG, PNG, or WebP · max 10 MB</p>
              </div>
              <Button variant="outline" size="sm" type="button">Browse file</Button>
            </div>
          )}
        </div>

        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onInputChange} />

        {error && (
          <p className="text-sm text-red-600 flex items-center gap-1.5">
            <AlertCircle className="h-4 w-4 flex-shrink-0" />{error}
          </p>
        )}

        <button
          type="button"
          className="text-sm text-indigo-600 hover:underline"
          onClick={() => { setRooms([emptyRoom(areaUnit)]); setStep('manual'); }}
        >
          Skip upload — enter rooms manually
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Preview + parse notes */}
      {previewUrl && (
        <div className="flex gap-4 items-start">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previewUrl} alt="Floor plan preview" className="w-32 h-24 object-cover rounded-lg border border-slate-200 flex-shrink-0" />
          {parseNotes && (
            <p className="text-xs text-slate-500 mt-1">{parseNotes}</p>
          )}
        </div>
      )}

      {step === 'confirm' && (
        <div className="flex items-center gap-2 text-sm text-indigo-700 bg-indigo-50 rounded-lg px-3 py-2">
          <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
          AI detected {rooms.length} room{rooms.length !== 1 ? 's' : ''}. Review and confirm below.
        </div>
      )}

      {error && (
        <p className="text-sm text-amber-700 bg-amber-50 rounded-lg px-3 py-2 flex items-center gap-1.5">
          <AlertCircle className="h-4 w-4 flex-shrink-0" />{error}
        </p>
      )}

      {/* Room list */}
      <div className="space-y-2">
        {rooms.map((room, i) => (
          <Card key={i} className={cn('border', room.confidence != null && room.confidence < 0.7 && 'border-amber-300')}>
            <CardContent className="p-3">
              <div className="flex gap-2 items-start">
                <div className="flex-1 grid grid-cols-2 gap-2">
                  <div>
                    <Label className="text-xs text-slate-500 mb-0.5 block">Room name</Label>
                    <Input
                      value={room.name}
                      onChange={e => updateRoom(i, 'name', e.target.value)}
                      placeholder="e.g. Living Room"
                      className="h-8 text-sm"
                    />
                  </div>
                  <div>
                    <Label className="text-xs text-slate-500 mb-0.5 block">Area ({room.area_unit})</Label>
                    <Input
                      type="number"
                      value={room.area}
                      onChange={e => updateRoom(i, 'area', e.target.value)}
                      placeholder="e.g. 220"
                      className="h-8 text-sm"
                    />
                  </div>
                </div>
                <button type="button" onClick={() => removeRoom(i)} className="mt-5 text-slate-400 hover:text-red-500 transition-colors">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              {room.confidence != null && room.confidence < 0.7 && (
                <p className="text-xs text-amber-600 mt-1.5 flex items-center gap-1">
                  <AlertCircle className="h-3 w-3" />
                  Low confidence ({Math.round(room.confidence * 100)}%) — please verify
                </p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <button
        type="button"
        onClick={addRoom}
        className="flex items-center gap-1.5 text-sm text-indigo-600 hover:text-indigo-800"
      >
        <Plus className="h-4 w-4" /> Add room
      </button>

      <div className="flex gap-3 pt-2">
        <Button onClick={handleConfirm} className="flex-1">
          Confirm rooms
        </Button>
        <Button
          variant="ghost"
          onClick={() => { setStep('upload'); setPreviewUrl(null); setError(null); setRooms([]); }}
        >
          Re-upload
        </Button>
      </div>
    </div>
  );
}

function emptyRoom(areaUnit: string): RoomDraft {
  return { name: '', area: '', area_unit: areaUnit, notes: '' };
}
