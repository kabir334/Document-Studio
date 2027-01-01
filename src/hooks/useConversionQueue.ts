import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  listConversionJobs,
  nextQueuedJob,
  patchConversionJob,
  resetStuckConversions,
  subscribeConversionQueue,
  type ConversionJob,
} from '../services/conversionQueue'
import { recordExport } from '../services/exportHistory'
import { downloadHtmlFile, triggerDownload } from '../services/exportPdf'
import type { PdfFetchResponse } from '../workers/pdfFetch.worker'

export function useConversionQueueProcessor() {
  const [jobs, setJobs] = useState<ConversionJob[]>(() => listConversionJobs())
  const workerRef = useRef<Worker | null>(null)
  const busyRef = useRef(false)

  useEffect(() => resetStuckConversions(), [])

  useEffect(() => subscribeConversionQueue(setJobs), [])

  useEffect(() => {
    const worker = new Worker(new URL('../workers/pdfFetch.worker.ts', import.meta.url), {
      type: 'module',
    })
    workerRef.current = worker
    worker.onmessage = (event: MessageEvent<PdfFetchResponse>) => {
      busyRef.current = false
      const result = event.data
      if (result.ok) {
        const blob = new Blob([result.buffer], { type: 'application/pdf' })
        triggerDownload(blob, result.filename)
        const job = patchConversionJob(result.id, { status: 'complete' })
        if (job) {
          recordExport({ title: job.title, format: 'pdf', templateId: job.templateId })
          toast.success(`${job.title} PDF is ready`)
        }
      } else {
        const job = patchConversionJob(result.id, { status: 'failed', error: result.error })
        toast.error(job ? `${job.title} failed: ${result.error}` : result.error)
      }
    }
    worker.onerror = () => {
      busyRef.current = false
      toast.error('Conversion worker failed')
    }
    return () => {
      worker.terminate()
      workerRef.current = null
    }
  }, [])

  useEffect(() => {
    if (busyRef.current) return
    const next = nextQueuedJob()
    if (!next) return

    patchConversionJob(next.id, { status: 'converting', error: undefined })

    if (next.kind === 'html') {
      try {
        downloadHtmlFile(next.html, next.filename)
        patchConversionJob(next.id, { status: 'complete' })
        recordExport({ title: next.title, format: 'html', templateId: next.templateId })
        toast.success(`${next.title} HTML is ready`)
      } catch (err) {
        const message = err instanceof Error ? err.message : 'HTML export failed'
        patchConversionJob(next.id, { status: 'failed', error: message })
        toast.error(`${next.title} failed: ${message}`)
      }
      return
    }

    busyRef.current = true
    workerRef.current?.postMessage({
      id: next.id,
      html: next.html,
      filename: next.filename,
    })
  }, [jobs])

  return jobs
}
