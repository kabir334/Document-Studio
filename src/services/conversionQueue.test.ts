import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearFinishedConversions,
  enqueueConversion,
  listConversionJobs,
  nextQueuedJob,
  patchConversionJob,
} from './conversionQueue'

const store: Record<string, string> = {}

beforeEach(() => {
  Object.keys(store).forEach((k) => delete store[k])
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, value: string) => {
      store[key] = value
    },
    removeItem: (key: string) => {
      delete store[key]
    },
  })
})

describe('conversionQueue', () => {
  it('enqueues and processes jobs in order', () => {
    enqueueConversion({
      title: 'First',
      filename: 'first.pdf',
      kind: 'pdf',
      html: '<p>a</p>',
      templateId: 'invoice',
    })
    enqueueConversion({
      title: 'Second',
      filename: 'second.pdf',
      kind: 'pdf',
      html: '<p>b</p>',
      templateId: 'invoice',
    })
    const next = nextQueuedJob()
    expect(next?.title).toBe('First')
    if (!next) return
    patchConversionJob(next.id, { status: 'converting' })
    expect(nextQueuedJob()).toBeUndefined()
    patchConversionJob(next.id, { status: 'complete' })
    expect(nextQueuedJob()?.title).toBe('Second')
    clearFinishedConversions()
    expect(listConversionJobs()).toHaveLength(1)
  })
})
