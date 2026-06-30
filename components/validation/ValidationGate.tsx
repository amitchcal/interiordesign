'use client'

import { useState, useTransition } from 'react'
import { MissingFieldsBanner } from './MissingFieldsBanner'
import { CulturalConfirmationsPanel } from './CulturalConfirmationsPanel'
import type { ValidationResult, CulturalOverrides } from '@/types/validation'

interface Props {
  projectId: string
  initialResult: ValidationResult | null
  initialOverrides: CulturalOverrides
  /** Called when validation returns valid=true, so parent can unlock concept step */
  onValidated: () => void
}

export function ValidationGate({
  projectId,
  initialResult,
  initialOverrides,
  onValidated,
}: Props) {
  const [result, setResult] = useState<ValidationResult | null>(initialResult)
  const [overrides, setOverrides] = useState<CulturalOverrides>(initialOverrides)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function handleToggle(id: string, value: boolean) {
    setOverrides((prev) => ({ ...prev, [id]: value }))
  }

  async function handleValidate() {
    setError(null)
    startTransition(async () => {
      try {
        const res = await fetch(`/api/projects/${projectId}/validate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ cultural_overrides: overrides }),
        })
        if (!res.ok) {
          const body = await res.json().catch(() => ({}))
          throw new Error(body.error ?? `HTTP ${res.status}`)
        }
        const data: ValidationResult = await res.json()
        setResult(data)
        if (data.valid) onValidated()
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unexpected error')
      }
    })
  }

  const confirmations = result?.cultural_confirmations ?? []
  const unconfirmedCount = confirmations.filter(
    (c) => c.requires_confirmation && overrides[c.id] === undefined && c.current === null
  ).length

  return (
    <div className="mx-auto max-w-2xl space-y-5 py-6">
      <div>
        <h2 className="text-xl font-semibold text-gray-900">Project checklist</h2>
        <p className="mt-1 text-sm text-gray-500">
          Complete all fields and confirm your preferences before we build concepts.
        </p>
      </div>

      {/* Missing mandatory fields */}
      {result && <MissingFieldsBanner missing={result.missing} />}

      {/* Cultural confirmations */}
      <CulturalConfirmationsPanel
        confirmations={
          confirmations.length > 0
            ? confirmations
            : DEFAULT_CONFIRMATIONS
        }
        overrides={overrides}
        onChange={handleToggle}
      />

      {/* Summary from last run */}
      {result && (
        <p
          className={`text-sm font-medium ${
            result.valid ? 'text-green-700' : 'text-amber-700'
          }`}
        >
          {result.valid ? '✓ ' : '⚠ '}
          {result.summary}
        </p>
      )}

      {error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
      )}

      <button
        type="button"
        onClick={handleValidate}
        disabled={isPending}
        className="w-full rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
      >
        {isPending
          ? 'Checking…'
          : result?.valid
          ? 'Re-validate'
          : unconfirmedCount > 0
          ? `Confirm ${unconfirmedCount} preference${unconfirmedCount > 1 ? 's' : ''} & validate`
          : 'Validate project'}
      </button>

      {result?.valid && (
        <div className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          All checks passed — you can now proceed to concept generation.
        </div>
      )}
    </div>
  )
}

// Shown before first validation run so the user can set preferences upfront
const DEFAULT_CONFIRMATIONS = [
  { id: 'vastu_compliance',     label: 'Apply Vastu Shastra principles',        default: true,  current: null, requires_confirmation: true },
  { id: 'feng_shui',            label: 'Apply Feng Shui principles',             default: false, current: null, requires_confirmation: true },
  { id: 'no_leather',           label: 'Avoid all leather / animal-hide materials', default: false, current: null, requires_confirmation: true },
  { id: 'vegetarian_kitchen',   label: 'Design kitchen for pure-vegetarian use', default: false, current: null, requires_confirmation: true },
  { id: 'pooja_room_mandatory', label: 'Include a dedicated Pooja / prayer room', default: false, current: null, requires_confirmation: true },
  { id: 'shoe_rack_entry',      label: 'Dedicated shoe storage at all entries',  default: true,  current: null, requires_confirmation: true },
]
