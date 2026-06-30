import { createClient } from '@/lib/supabase/server'
import { DnaStudio } from './DnaStudio'
import type { DnaProfileRow } from '@/types/dna'

export default async function DnaPage() {
  const supabase = createClient()

  const { data: profiles } = await supabase
    .from('designer_dna_profiles')
    .select('*')
    .order('created_at', { ascending: false })

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-10">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8">
          <h1 className="text-2xl font-semibold text-gray-900">Designer DNA Studio</h1>
          <p className="mt-1 text-sm text-gray-500">
            Upload past project photos to extract your signature style. Apply a DNA profile
            to any project so the AI generates concepts that reflect your aesthetic — not
            a generic style.
          </p>
        </div>

        <DnaStudio initialProfiles={(profiles ?? []) as DnaProfileRow[]} />
      </div>
    </main>
  )
}
