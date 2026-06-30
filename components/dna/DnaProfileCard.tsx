'use client'

import type { DnaProfileRow } from '@/types/dna'

interface Props {
  profile:     DnaProfileRow
  selected?:   boolean
  onSelect?:   (id: string) => void
}

export function DnaProfileCard({ profile, selected, onSelect }: Props) {
  const confidencePct = Math.round(profile.confidence_score * 100)

  const statusStyles: Record<DnaProfileRow['status'], string> = {
    draft:      'bg-gray-100 text-gray-600',
    processing: 'bg-blue-100 text-blue-700',
    ready:      'bg-green-100 text-green-700',
    failed:     'bg-red-100 text-red-700',
  }

  return (
    <div
      onClick={() => profile.status === 'ready' && onSelect?.(profile.id)}
      className={`rounded-xl border p-4 transition cursor-pointer
        ${selected ? 'border-indigo-500 ring-2 ring-indigo-300 bg-indigo-50' : 'border-gray-200 bg-white hover:border-indigo-300'}
        ${profile.status !== 'ready' ? 'opacity-60 cursor-default' : ''}
      `}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 mb-3">
        <div>
          <h3 className="text-sm font-semibold text-gray-900">{profile.name}</h3>
          <p className="text-xs text-gray-500 mt-0.5">
            {profile.asset_count} image{profile.asset_count !== 1 ? 's' : ''}
          </p>
        </div>
        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusStyles[profile.status]}`}>
          {profile.status}
        </span>
      </div>

      {/* Ready state: show extracted DNA */}
      {profile.status === 'ready' && (
        <div className="space-y-2.5">
          {/* Styles */}
          {profile.dominant_styles.length > 0 && (
            <div>
              <p className="text-xs font-medium text-gray-500 mb-1">Dominant styles</p>
              <div className="flex flex-wrap gap-1">
                {profile.dominant_styles.map((s) => (
                  <span key={s} className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs text-indigo-700">
                    {s}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Colour palette swatches */}
          {profile.colour_palette.length > 0 && (
            <div>
              <p className="text-xs font-medium text-gray-500 mb-1">Colour palette</p>
              <div className="flex gap-1.5">
                {profile.colour_palette.slice(0, 8).map((c) => (
                  <div
                    key={c.hex}
                    title={`${c.name} (${c.role})`}
                    className="h-6 w-6 rounded-full border border-white shadow-sm ring-1 ring-gray-200"
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Signature elements */}
          {profile.signature_elements.length > 0 && (
            <div>
              <p className="text-xs font-medium text-gray-500 mb-1">Signature elements</p>
              <p className="text-xs text-gray-700 leading-relaxed">
                {profile.signature_elements.slice(0, 4).join(' · ')}
              </p>
            </div>
          )}

          {/* Confidence bar */}
          <div>
            <div className="flex items-center justify-between mb-0.5">
              <p className="text-xs font-medium text-gray-500">Confidence</p>
              <p className="text-xs font-semibold text-gray-700">{confidencePct}%</p>
            </div>
            <div className="h-1.5 rounded-full bg-gray-100">
              <div
                className={`h-full rounded-full transition-all ${
                  confidencePct >= 70 ? 'bg-green-500' : 'bg-amber-400'
                }`}
                style={{ width: `${confidencePct}%` }}
              />
            </div>
            {profile.confidence_note && (
              <p className="mt-1 text-xs text-amber-700 bg-amber-50 rounded px-2 py-1">
                ⚠ {profile.confidence_note}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Processing state */}
      {profile.status === 'processing' && (
        <div className="flex items-center gap-2 mt-2">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" />
          <p className="text-xs text-gray-500">Analysing portfolio…</p>
        </div>
      )}

      {/* Failed */}
      {profile.status === 'failed' && profile.error && (
        <p className="mt-2 text-xs text-red-600">{profile.error}</p>
      )}

      {/* Selected indicator */}
      {selected && (
        <p className="mt-3 text-xs font-semibold text-indigo-600">✓ Applied to this project</p>
      )}
    </div>
  )
}
