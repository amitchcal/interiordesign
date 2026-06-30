'use client'

import type { MissingField } from '@/types/validation'

interface Props {
  missing: MissingField[]
}

export function MissingFieldsBanner({ missing }: Props) {
  if (missing.length === 0) return null

  return (
    <div className="rounded-xl border border-red-200 bg-red-50 p-4">
      <p className="mb-2 text-sm font-semibold text-red-700">
        {missing.length} required {missing.length === 1 ? 'field' : 'fields'} missing — fill these
        in before proceeding
      </p>
      <ul className="space-y-1">
        {missing.map((f) => (
          <li key={f.field} className="flex items-start gap-2 text-sm text-red-600">
            <span className="mt-0.5 h-4 w-4 shrink-0 rounded-full bg-red-200 text-center text-[10px] font-bold leading-4 text-red-700">
              !
            </span>
            <span>
              <span className="font-medium capitalize">{f.field.replace(/_/g, ' ')}</span>
              {' — '}
              {f.message}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
