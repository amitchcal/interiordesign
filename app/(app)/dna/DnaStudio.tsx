'use client'

import { useState } from 'react'
import { DnaUploader } from '@/components/dna/DnaUploader'
import { DnaProfileCard } from '@/components/dna/DnaProfileCard'
import type { DnaProfileRow } from '@/types/dna'

interface Props { initialProfiles: DnaProfileRow[] }

export function DnaStudio({ initialProfiles }: Props) {
  const [profiles,    setProfiles]    = useState<DnaProfileRow[]>(initialProfiles)
  const [activeDnaId, setActiveDnaId] = useState<string | null>(null)
  const [creating,    setCreating]    = useState(false)
  const [newName,     setNewName]     = useState('')
  const [error,       setError]       = useState<string | null>(null)

  async function createProfile() {
    if (!newName.trim()) return
    setError(null)
    setCreating(true)
    try {
      const res = await fetch('/api/dna', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ action: 'create', name: newName.trim() }),
      })
      const body = await res.json() as DnaProfileRow & { error?: string }
      if (!res.ok) throw new Error(body.error ?? `HTTP ${res.status}`)
      setProfiles((prev) => [body as DnaProfileRow, ...prev])
      setActiveDnaId(body.id)
      setNewName('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create profile')
    } finally {
      setCreating(false)
    }
  }

  async function refreshProfile(id: string) {
    const res = await fetch(`/api/dna/${id}`)
    if (!res.ok) return
    const body = await res.json() as { profile: DnaProfileRow }
    setProfiles((prev) => prev.map((p) => (p.id === id ? body.profile : p)))
  }

  return (
    <div className="space-y-8">
      {/* Create new profile */}
      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-gray-800 mb-3">New DNA profile</h2>
        <div className="flex gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && createProfile()}
            placeholder="e.g. My Luxury Residential Style"
            className="flex-1 rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
          />
          <button
            type="button"
            onClick={createProfile}
            disabled={!newName.trim() || creating}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {creating ? 'Creating…' : 'Create'}
          </button>
        </div>
        {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
      </div>

      {/* Upload panel for active profile */}
      {activeDnaId && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-5">
          <h2 className="text-sm font-semibold text-indigo-900 mb-1">
            Upload project photos
          </h2>
          <p className="text-xs text-indigo-700 mb-4">
            Add images of your past work. The more you add, the higher the confidence score.
          </p>
          <DnaUploader
            dnaId={activeDnaId}
            onReady={() => refreshProfile(activeDnaId)}
          />
        </div>
      )}

      {/* Existing profiles */}
      {profiles.length > 0 && (
        <div>
          <h2 className="text-sm font-semibold text-gray-800 mb-3">
            Your DNA profiles ({profiles.length})
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {profiles.map((p) => (
              <DnaProfileCard
                key={p.id}
                profile={p}
                selected={activeDnaId === p.id}
                onSelect={(id) => setActiveDnaId(id === activeDnaId ? null : id)}
              />
            ))}
          </div>
        </div>
      )}

      {profiles.length === 0 && !activeDnaId && (
        <div className="rounded-xl border border-dashed border-gray-300 py-16 text-center">
          <p className="text-sm text-gray-500">No DNA profiles yet — create one above.</p>
        </div>
      )}
    </div>
  )
}
