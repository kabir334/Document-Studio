import { persistJson, readJson } from './persist'
import type { ConvertSource, ConvertTarget } from './convert/types'

export type ConversionKind = 'pdf' | 'html' | 'convert'

export type ConversionStatus = 'queued' | 'converting' | 'complete' | 'failed'

export type ConversionSource = 'studio' | ConvertSource

export type ConversionTarget = ConvertTarget | 'html'

export interface ConversionJob {
  id: string
  title: string
  filename: string
  kind: ConversionKind
  html?: string
  templateId: string
  status: ConversionStatus
  error?: string
  source?: ConversionSource
  target?: ConversionTarget
  fileBase64?: string
  downloadName?: string
  createdAt: string
  updatedAt: string
}

const STORAGE_KEY = 'document-studio-conversion-queue'
const MAX_STORED_BASE64 = 200_000

type Listener = (jobs: ConversionJob[]) => void

const listeners = new Set<Listener>()

function readJobs(): ConversionJob[] {
  const jobs = readJson<ConversionJob[]>(STORAGE_KEY, [])
  return Array.isArray(jobs) ? jobs : []
}

function writeJobs(jobs: ConversionJob[]): ConversionJob[] {
  persistJson(STORAGE_KEY, jobs)
  listeners.forEach((fn) => fn(jobs))
  return jobs
}

function compactJob(job: ConversionJob): ConversionJob {
  const fileBase64 =
    job.status === 'queued' || job.status === 'converting' ? job.fileBase64 : undefined
  const html =
    job.status === 'queued' || job.status === 'converting' ? job.html : undefined
  return { ...job, fileBase64, html }
}

export function listConversionJobs(): ConversionJob[] {
  return readJobs().sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  )
}

export function subscribeConversionQueue(listener: Listener): () => void {
  listeners.add(listener)
  listener(listConversionJobs())
  return () => {
    listeners.delete(listener)
  }
}

export function enqueueConversion(
  job: Omit<ConversionJob, 'id' | 'status' | 'createdAt' | 'updatedAt' | 'error'>,
): ConversionJob {
  const now = new Date().toISOString()
  const fileBase64 =
    job.fileBase64 && job.fileBase64.length > MAX_STORED_BASE64
      ? job.fileBase64
      : job.fileBase64
  const entry: ConversionJob = {
    ...job,
    fileBase64,
    id: crypto.randomUUID(),
    status: 'queued',
    createdAt: now,
    updatedAt: now,
  }
  writeJobs([entry, ...readJobs()].map(compactJob).map((j) => (j.id === entry.id ? entry : j)))
  return entry
}

export function patchConversionJob(
  id: string,
  patch: Partial<Pick<ConversionJob, 'status' | 'error' | 'fileBase64' | 'html' | 'downloadName'>>,
): ConversionJob | undefined {
  const jobs = readJobs()
  const index = jobs.findIndex((j) => j.id === id)
  if (index < 0) return undefined
  const next: ConversionJob = {
    ...jobs[index],
    ...patch,
    updatedAt: new Date().toISOString(),
  }
  const done = next.status === 'complete' || next.status === 'failed'
  if (done) {
    next.fileBase64 = undefined
    next.html = undefined
  }
  jobs[index] = next
  writeJobs(jobs)
  return next
}

export function deleteConversionJob(id: string): void {
  writeJobs(readJobs().filter((j) => j.id !== id))
}

export function clearFinishedConversions(): void {
  writeJobs(readJobs().filter((j) => j.status === 'queued' || j.status === 'converting'))
}

export function resetStuckConversions(): void {
  const jobs = readJobs().map((job) =>
    job.status === 'converting'
      ? { ...job, status: 'queued' as const, updatedAt: new Date().toISOString() }
      : job,
  )
  writeJobs(jobs)
}

export function nextQueuedJob(): ConversionJob | undefined {
  const jobs = readJobs()
  if (jobs.some((j) => j.status === 'converting')) return undefined
  for (let i = jobs.length - 1; i >= 0; i--) {
    if (jobs[i].status === 'queued') return jobs[i]
  }
  return undefined
}
