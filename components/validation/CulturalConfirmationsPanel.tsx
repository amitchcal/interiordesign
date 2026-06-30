'use client'

import type { CulturalConfirmation, CulturalOverrides } from '@/types/validation'

interface Props {
  confirmations: CulturalConfirmation[]
  overrides: CulturalOverrides
  onChange: (id: string, value: boolean) => void
}

// Maps rule IDs to a short explainer shown below the toggle
const HINTS: Record<string, string> = {
  vastu_compliance:
    'Room orientations, door placements, and colour zones will follow Vastu Shastra guidelines.',
  feng_shui:
    'Energy flow, furniture placement, and décor will incorporate Feng Shui principles.',
  no_leather:
    'All upholstery, handles, and accessories will use non-leather / cruelty-free materials.',
  vegetarian_kitchen:
    'Kitchen layout and material choices will be optimised for pure-vegetarian cooking.',
  pooja_room_mandatory:
    'A dedicated Pooja / prayer room will be included in the space plan.',
  shoe_rack_entry:
    'All entry points will have built-in or designated shoe storage.',
}

export function CulturalConfirmationsPanel({ confirmations, overrides, onChange }: Props) {
  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 p-5">
      <h3 className="mb-1 text-sm font-semibold text-amber-800">
        Cultural &amp; lifestyle preferences
      </h3>
      <p className="mb-4 text-xs text-amber-700">
        Please confirm each preference before we generate concepts. You can change these later.
      </p>

      <div className="space-y-4">
        {confirmations.map((c) => {
          const value = overrides[c.id] ?? c.current ?? c.default
          const isUnconfirmed = overrides[c.id] === undefined && c.current === null

          return (
            <div
              key={c.id}
              className={`rounded-lg border bg-white p-3 transition-all ${
                isUnconfirmed ? 'border-amber-400 ring-1 ring-amber-300' : 'border-gray-200'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex-1">
                  <p className="text-sm font-medium text-gray-800">{c.label}</p>
                  {HINTS[c.id] && (
                    <p className="mt-0.5 text-xs text-gray-500">{HINTS[c.id]}</p>
                  )}
                </div>

                {/* Toggle */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={value}
                  onClick={() => onChange(c.id, !value)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 ${
                    value ? 'bg-indigo-600' : 'bg-gray-200'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ${
                      value ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {isUnconfirmed && (
                <p className="mt-2 text-xs font-medium text-amber-600">
                  Please confirm your preference above
                </p>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
