import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { enqueueConversion } from '../services/conversionQueue'
import { conversionError, sourceFromFilename, targetsForSource } from '../services/convert/pairs'
import { MAX_CONVERT_BYTES, type ConvertSource, type ConvertTarget } from '../services/convert/types'
import { outputFilename } from '../services/convert/filenames'

const TARGET_LABEL: Record<ConvertTarget, string> = {
  pdf: 'PDF',
  png: 'PNG',
  csv: 'CSV',
  md: 'Markdown',
  docx: 'Word (.docx)',
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = String(reader.result ?? '')
      const comma = result.indexOf(',')
      resolve(comma >= 0 ? result.slice(comma + 1) : result)
    }
    reader.onerror = () => reject(new Error('Could not read the file'))
    reader.readAsDataURL(file)
  })
}

export function Convert() {
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const source: ConvertSource | null = file ? sourceFromFilename(file.name) : null
  const targets = useMemo(() => (source ? targetsForSource(source) : []), [source])

  const handleFile = (next: File | null) => {
    setError(null)
    if (!next) {
      setFile(null)
      return
    }
    if (!sourceFromFilename(next.name)) {
      setError('Upload a .docx or .pdf file')
      setFile(null)
      return
    }
    if (next.size > MAX_CONVERT_BYTES) {
      setError('File is larger than 8 MB')
      setFile(null)
      return
    }
    setFile(next)
  }

  const queueTarget = async (target: ConvertTarget) => {
    if (!file || !source) return
    const pairError = conversionError(source, target)
    if (pairError) {
      setError(pairError)
      return
    }
    setBusy(true)
    setError(null)
    try {
      const fileBase64 = await fileToBase64(file)
      const job = enqueueConversion({
        title: file.name,
        filename: outputFilename(file.name, target),
        kind: 'convert',
        templateId: 'convert',
        source,
        target,
        fileBase64,
      })
      toast.info(`${job.title} → ${TARGET_LABEL[target]} added to the queue`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not queue conversion')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="page-shell">
      <div>
        <p className="text-sm text-app-subtle">Workspace / Convert</p>
        <h2 className="mt-1 text-xl font-semibold text-app-heading md:text-2xl">Convert files</h2>
        <p className="mt-1 max-w-2xl text-app-muted">
          Convert Word (.docx) to PDF, PNG, CSV, or Markdown, and PDF to Word, PNG, CSV, or
          Markdown. Jobs run in the existing queue so template PDF/HTML exports keep working.
        </p>
      </div>

      <div className="max-w-xl rounded-xl border border-app bg-app-card p-4 md:p-6">
        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border border-dashed border-app-dashed px-4 py-8 text-center hover:bg-app-hover">
          <span className="text-sm font-medium text-app-heading">
            {file ? file.name : 'Drop or choose a .docx or .pdf'}
          </span>
          <span className="text-xs text-app-subtle">Max 8 MB</span>
          <input
            type="file"
            accept=".docx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="sr-only"
            onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
          />
        </label>

        {error && <p className="mt-3 text-sm text-red-400">{error}</p>}

        {source && (
          <div className="mt-5">
            <p className="text-sm text-app">Convert {source.toUpperCase()} to</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {targets.map((target) => (
                <button
                  key={target}
                  type="button"
                  disabled={busy}
                  onClick={() => void queueTarget(target)}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-40"
                >
                  {TARGET_LABEL[target]}
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs text-app-subtle">
              CSV and Markdown from PDF use text extraction, not original layout. Docx CSV uses the
              first table, or paragraph rows if there is no table.
            </p>
          </div>
        )}
      </div>

      <Link to="/queue" className="w-fit text-sm text-blue-400 hover:text-blue-300">
        Open conversion queue
      </Link>
    </div>
  )
}
