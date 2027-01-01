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
import { downloadBlob, downloadHtmlFile, triggerDownload } from '../services/exportPdf'
import type { ConvertFetchResponse } from '../workers/convertFetch.worker'
import type { PdfFetchResponse } from '../workers/pdfFetch.worker'

export function useConversionQueueProcessor() {
  const [jobs, setJobs] = useState<ConversionJob[]>(() => listConversionJobs())
  const pdfWorkerRef = useRef<Worker | null>(null)
  const convertWorkerRef = useRef<Worker | null>(null)
  const busyRef = useRef(false)

  useEffect(() => resetStuckConversions(), [])

  useEffect(() => subscribeConversionQueue(setJobs), [])

  useEffect(() => {
    const pdfWorker = new Worker(new URL('../workers/pdfFetch.worker.ts', import.meta.url), {
      type: 'module',
    })
    const convertWorker = new Worker(new URL('../workers/convertFetch.worker.ts', import.meta.url), {
      type: 'module',
    })
    pdfWorkerRef.current = pdfWorker
    convertWorkerRef.current = convertWorker

    pdfWorker.onmessage = (event: MessageEvent<PdfFetchResponse>) => {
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
    pdfWorker.onerror = () => {
      busyRef.current = false
      toast.error('Conversion worker failed')
    }

    convertWorker.onmessage = (event: MessageEvent<ConvertFetchResponse>) => {
      busyRef.current = false
      const result = event.data
      if (result.ok) {
        downloadBlob(new Blob([result.buffer], { type: result.mime }), result.filename)
        const job = patchConversionJob(result.id, {
          status: 'complete',
          downloadName: result.filename,
        })
        if (job) {
          const format = job.target && job.target !== 'html' ? job.target : 'pdf'
          recordExport({ title: job.title, format, templateId: job.templateId })
          toast.success(`${job.title} ${String(job.target ?? 'file').toUpperCase()} is ready`)
        }
      } else {
        const job = patchConversionJob(result.id, { status: 'failed', error: result.error })
        toast.error(job ? `${job.title} failed: ${result.error}` : result.error)
      }
    }
    convertWorker.onerror = () => {
      busyRef.current = false
      toast.error('Convert worker failed')
    }

    return () => {
      pdfWorker.terminate()
      convertWorker.terminate()
      pdfWorkerRef.current = null
      convertWorkerRef.current = null
    }
  }, [])

  useEffect(() => {
    if (busyRef.current) return
    const next = nextQueuedJob()
    if (!next) return

    patchConversionJob(next.id, { status: 'converting', error: undefined })

    if (next.kind === 'html') {
      try {
        downloadHtmlFile(next.html ?? '', next.filename)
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

    if (next.kind === 'convert') {
      if (!next.fileBase64 || !next.source || !next.target) {
        patchConversionJob(next.id, {
          status: 'failed',
          error: 'Missing file for conversion. Re-upload and queue again.',
        })
        toast.error(`${next.title} failed: missing file`)
        return
      }
      busyRef.current = true
      convertWorkerRef.current?.postMessage({
        id: next.id,
        source: next.source,
        target: next.target,
        filename: next.filename,
        fileBase64: next.fileBase64,
      })
      return
    }

    busyRef.current = true
    pdfWorkerRef.current?.postMessage({
      id: next.id,
      html: next.html ?? '',
      filename: next.filename,
    })
  }, [jobs])

  return jobs
}
