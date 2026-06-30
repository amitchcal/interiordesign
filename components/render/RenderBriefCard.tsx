'use client'

import { useState } from 'react'
import type { RenderBrief, RenderStatus } from '@/types/render'

interface Props {
  projectId:  string
  room:       string
  roomLabel:  string
  brief:      Partial<RenderBrief>
  /** Pre-existing completed job for this room, if any */
  existingJob?: { jobId: string; status: RenderStatus; output_url: string | null } | null
}

const POLL_INTERVAL_MS = 4000
const MAX_POLLS = 60   // 4 min max polling

export function RenderBriefCard({ projectId, room, roomLabel, brief, existingJob }: Props) {
  const [jobId,      setJobId]      = useState<string | null>(existingJob?.jobId ?? null)  // eslint-disable-line @typescript-eslint/no-unused-vars
  const [status,     setStatus]     = useState<RenderStatus | null>(existingJob?.status ?? null)
  const [outputUrl,  setOutputUrl]  = useState<string | null>(existingJob?.output_url ?? null)
  const [error,      setError]      = useState<string | null>(null)
  const [loading,    setLoading]    = useState(false)
  const [mood,       setMood]       = useState('')
  const [extra,      setExtra]      = useState('')

  async function dispatchRender() {
    setLoading(true)
    setError(null)
    setStatus('queued')
    setOutputUrl(null)

    try {
      const res = await fetch(`/api/projects/${projectId}/render`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({
          ...brief,
          room,
          room_label:          roomLabel,
          mood:                mood || undefined,
          extra_instructions:  extra || undefined,
        }),
      })

      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error ?? `HTTP ${res.status}`)
      }

      const { jobId: newJobId } = await res.json() as { jobId: string }
      setJobId(newJobId)
      startPolling(newJobId)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Dispatch failed')
      setStatus('failed')
      setLoading(false)
    }
  }

  function startPolling(id: string) {
    let polls = 0

    const tick = async () => {
      polls++
      try {
        const res = await fetch(`/api/render/${id}`)
        if (!res.ok) {
          // 502 = provider error — surface but don't crash
          const body = await res.json().catch(() => ({}))
          setError(body.detail ?? body.error ?? `Polling error ${res.status}`)
          setStatus('failed')
          setLoading(false)
          return
        }

        const data = await res.json() as {
          status: RenderStatus
          output_url: string | null
          error: string | null
        }

        setStatus(data.status)

        if (data.status === 'done') {
          setOutputUrl(data.output_url)
          setLoading(false)
          return
        }

        if (data.status === 'failed') {
          setError(data.error ?? 'Render failed')
          setLoading(false)
          return
        }

        if (polls >= MAX_POLLS) {
          setError('Render timed out — check back later')
          setLoading(false)
          return
        }

        setTimeout(tick, POLL_INTERVAL_MS)
      } catch {
        setError('Network error while polling')
        setStatus('failed')
        setLoading(false)
      }
    }

    setTimeout(tick, POLL_INTERVAL_MS)
  }

  const canDispatch = !loading && status !== 'done'

  return (
    <div className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
      {/* Room header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 bg-indigo-50">
        <h3 className="text-sm font-semibold text-indigo-900">{roomLabel}</h3>
        <StatusBadge status={status} />
      </div>

      {/* Render output */}
      {outputUrl && (
        <div className="relative aspect-video bg-gray-100">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={outputUrl}
            alt={`Render of ${roomLabel}`}
            className="w-full h-full object-cover"
          />
          <a
            href={outputUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="absolute bottom-2 right-2 rounded-lg bg-black/60 px-3 py-1 text-xs text-white hover:bg-black/80"
          >
            Open full size ↗
          </a>
        </div>
      )}

      {/* Loading skeleton */}
      {loading && !outputUrl && (
        <div className="aspect-video bg-gradient-to-r from-gray-100 via-gray-200 to-gray-100 animate-pulse flex items-center justify-center">
          <div className="text-center">
            <div className="h-8 w-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            <p className="text-xs text-gray-500">
              {status === 'queued'      && 'Queued…'}
              {status === 'dispatched'  && 'Sent to renderer…'}
              {status === 'processing'  && 'Rendering…'}
            </p>
          </div>
        </div>
      )}

      {/* Controls */}
      <div className="p-4 space-y-3">
        {canDispatch && (
          <>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Mood / atmosphere <span className="font-normal text-gray-400">(optional)</span>
              </label>
              <input
                type="text"
                value={mood}
                onChange={(e) => setMood(e.target.value)}
                placeholder="e.g. warm and cosy, bright and airy"
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Extra instructions <span className="font-normal text-gray-400">(optional)</span>
              </label>
              <textarea
                value={extra}
                onChange={(e) => setExtra(e.target.value)}
                rows={2}
                placeholder="e.g. show the bay window, include the TV unit"
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-indigo-400"
              />
            </div>
          </>
        )}

        {error && (
          <p className="rounded-lg bg-red-50 border border-red-100 px-3 py-2 text-xs text-red-700">
            {error}
          </p>
        )}

        <button
          type="button"
          onClick={dispatchRender}
          disabled={!canDispatch}
          className="w-full rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-amber-600 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {loading
            ? 'Rendering…'
            : outputUrl
            ? 'Re-render'
            : 'Generate render'}
        </button>
      </div>
    </div>
  )
}

function StatusBadge({ status }: { status: RenderStatus | null }) {
  if (!status) return null
  const styles: Record<RenderStatus, string> = {
    queued:      'bg-gray-100 text-gray-600',
    dispatched:  'bg-blue-100 text-blue-700',
    processing:  'bg-amber-100 text-amber-700',
    done:        'bg-green-100 text-green-700',
    failed:      'bg-red-100 text-red-700',
  }
  const labels: Record<RenderStatus, string> = {
    queued:      'Queued',
    dispatched:  'Sent',
    processing:  'Rendering',
    done:        'Done',
    failed:      'Failed',
  }
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${styles[status]}`}>
      {labels[status]}
    </span>
  )
}
