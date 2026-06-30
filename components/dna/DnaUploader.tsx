'use client'

import { useState, useRef, useTransition } from 'react'

interface UploadedAsset {
  id:            string
  original_name: string
  status:        string
}

interface Props {
  dnaId:     string
  onReady?:  () => void   // called after engine run completes
}

export function DnaUploader({ dnaId, onReady }: Props) {
  const [assets,    setAssets]    = useState<UploadedAsset[]>([])
  const [running,   setRunning]   = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error,     setError]     = useState<string | null>(null)
  const [, startTransition] = useTransition()
  const inputRef = useRef<HTMLInputElement>(null)

  async function handleFiles(files: FileList) {
    setError(null)
    setUploading(true)

    for (const file of Array.from(files)) {
      const form = new FormData()
      form.append('dna_id', dnaId)
      form.append('file', file)

      try {
        const res = await fetch('/api/dna/assets', { method: 'POST', body: form })
        const body = await res.json() as { asset?: UploadedAsset; error?: string }

        if (!res.ok) throw new Error(body.error ?? `HTTP ${res.status}`)
        if (body.asset) setAssets((prev) => [...prev, body.asset!])
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Upload failed')
      }
    }

    setUploading(false)
  }

  async function handleRunEngine() {
    setError(null)
    setRunning(true)

    startTransition(async () => {
      try {
        const res = await fetch('/api/dna', {
          method:  'POST',
          headers: { 'Content-Type': 'application/json' },
          body:    JSON.stringify({ dna_id: dnaId }),
        })
        const body = await res.json() as { error?: string; detail?: string }

        if (!res.ok) {
          throw new Error(body.detail ?? body.error ?? `HTTP ${res.status}`)
        }

        onReady?.()
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Engine failed')
      } finally {
        setRunning(false)
      }
    })
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault()
    if (e.dataTransfer.files.length > 0) handleFiles(e.dataTransfer.files)
  }

  return (
    <div className="space-y-4">
      {/* Drop zone */}
      <div
        onDrop={onDrop}
        onDragOver={(e) => e.preventDefault()}
        onClick={() => inputRef.current?.click()}
        className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-indigo-300 bg-indigo-50 px-6 py-10 transition hover:bg-indigo-100"
      >
        <div className="text-3xl">🖼️</div>
        <p className="text-sm font-medium text-indigo-700">
          {uploading ? 'Uploading…' : 'Drop project photos here or click to browse'}
        </p>
        <p className="text-xs text-indigo-500">JPEG, PNG, WEBP — max 20 MB each</p>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="hidden"
          onChange={(e) => e.target.files && handleFiles(e.target.files)}
        />
      </div>

      {/* Uploaded list */}
      {assets.length > 0 && (
        <ul className="space-y-1.5">
          {assets.map((a) => (
            <li key={a.id} className="flex items-center gap-2 rounded-lg bg-gray-50 px-3 py-2 text-sm">
              <span className="text-green-500">✓</span>
              <span className="flex-1 truncate text-gray-700">{a.original_name}</span>
              <span className="text-xs text-gray-400">{a.status}</span>
            </li>
          ))}
        </ul>
      )}

      {error && (
        <p className="rounded-lg bg-red-50 border border-red-100 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      {assets.length > 0 && (
        <button
          type="button"
          onClick={handleRunEngine}
          disabled={running || uploading}
          className="w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
        >
          {running ? 'Analysing portfolio…' : `Analyse ${assets.length} image${assets.length > 1 ? 's' : ''}`}
        </button>
      )}

      {assets.length > 0 && assets.length < 4 && !running && (
        <p className="text-xs text-amber-700 bg-amber-50 rounded-lg px-3 py-2">
          Tip: Upload 4+ images for a higher-confidence DNA profile.
        </p>
      )}
    </div>
  )
}
