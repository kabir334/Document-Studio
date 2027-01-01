import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  clearFinishedConversions,
  deleteConversionJob,
  listConversionJobs,
  subscribeConversionQueue,
  type ConversionJob,
  type ConversionStatus,
} from '../services/conversionQueue'

const STATUS_LABEL: Record<ConversionStatus, string> = {
  queued: 'Queued',
  converting: 'Converting',
  complete: 'Complete',
  failed: 'Failed',
}

function statusClass(status: ConversionStatus): string {
  switch (status) {
    case 'queued':
      return 'bg-app-nav-active text-app'
    case 'converting':
      return 'bg-blue-900/70 text-blue-300'
    case 'complete':
      return 'bg-emerald-900/70 text-emerald-300'
    case 'failed':
      return 'bg-red-900/70 text-red-300'
  }
}

export function ConversionQueue() {
  const [jobs, setJobs] = useState<ConversionJob[]>(() => listConversionJobs())

  useEffect(() => subscribeConversionQueue(setJobs), [])

  const active = jobs.filter((j) => j.status === 'queued' || j.status === 'converting').length

  return (
    <div className="page-shell">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-app-subtle">Workspace / Queue</p>
          <h2 className="mt-1 text-xl font-semibold text-app-heading md:text-2xl">
            Conversion queue
          </h2>
          <p className="mt-1 max-w-2xl text-app-muted">
            Studio PDF/HTML exports and uploaded Docx/PDF conversions run one at a time in the
            background. A toast appears when each job finishes or fails.
          </p>
        </div>
        <button
          type="button"
          onClick={() => clearFinishedConversions()}
          className="rounded-lg border border-app-dashed px-4 py-2 text-sm text-app hover:bg-app-hover"
        >
          Clear finished
        </button>
      </div>

      <p className="text-sm text-app-muted">
        {active} in progress · {jobs.length} total
      </p>

      {jobs.length === 0 ? (
        <div className="max-w-lg rounded-xl border border-dashed border-app bg-app-card p-8 text-center">
          <p className="text-sm text-app-muted">No conversions yet.</p>
          <Link
            to="/convert"
            className="mt-4 inline-flex rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500"
          >
            Convert a file
          </Link>
        </div>
      ) : (
        <ul className="flex max-w-3xl flex-col gap-3">
          {jobs.map((job) => (
            <li
              key={job.id}
              className="flex flex-col gap-2 rounded-xl border border-app bg-app-card p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="truncate font-medium text-app-heading">{job.title}</p>
                <p className="mt-0.5 text-xs text-app-subtle">
                  {(job.target ?? job.kind).toUpperCase()}
                  {job.source && job.source !== 'studio' ? ` from ${job.source.toUpperCase()}` : ''}{' '}
                  · {job.downloadName ?? job.filename} ·{' '}
                  {new Date(job.createdAt).toLocaleString()}
                </p>
                {job.error && <p className="mt-1 text-xs text-red-400">{job.error}</p>}
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium ${statusClass(job.status)}`}
                >
                  {STATUS_LABEL[job.status]}
                </span>
                <button
                  type="button"
                  onClick={() => deleteConversionJob(job.id)}
                  className="rounded-lg border border-app-dashed px-3 py-1.5 text-xs text-app-muted hover:text-app"
                >
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
