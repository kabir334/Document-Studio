import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { TemplatePicker } from '../components/TemplatePicker'
import { JsonEditor } from '../components/JsonEditor'
import { DocumentPreview } from '../components/DocumentPreview'
import { BlockList } from '../components/BlockList'
import { BlockProperties } from '../components/BlockProperties'
import { getTemplateById, templates } from '../templates'
import { useAllTemplates } from '../hooks/useAllTemplates'
import { parseJson } from '../services/parseJson'
import { buildDocument } from '../services/buildDocument'
import { renderHtml } from '../services/renderHtml'
import { enqueueConversion } from '../services/conversionQueue'
import { toast } from 'sonner'
import { loadDraftSession, saveDraftSession } from '../services/draftSession'
import { getDataSource, loadDataFromSource, parseUploadedFile } from '../services/dataSources'
import { loadPreferences } from '../services/preferences'
import { saveDocument } from '../services/savedDocuments'
import { resolveStatus, validateDocument } from '../services/validateDocument'
import { createBlock, documentTitle } from '../domain/blocks'
import { ColorPicker } from '../components/ColorPicker'
import { HEX_COLOR_RE } from '../domain/customTemplate'
import type { Block, CertificateAccent, DocumentModel, DocumentStatus } from '../domain/document'
import {
  initHistory,
  pushHistory,
  redoHistory,
  resetHistory,
  undoHistory,
  type HistoryState,
} from '../hooks/documentHistory'

type LocationState = {
  json?: string
  document?: DocumentModel
  status?: DocumentStatus
} | null

function StatusBadge({ status }: { status: DocumentStatus }) {
  const styles: Record<DocumentStatus, string> = {
    draft: 'bg-app-nav-active text-app',
    ready: 'bg-emerald-900/70 text-emerald-300',
    exported: 'bg-blue-900/70 text-blue-300',
  }
  return (
    <span className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${styles[status]}`}>
      {status}
    </span>
  )
}

export function NewDocument() {
  const allTemplates = useAllTemplates()
  const [searchParams, setSearchParams] = useSearchParams()
  const location = useLocation()
  const state = location.state as LocationState

  const paramTemplate = searchParams.get('template')
  const paramSource = searchParams.get('source')
  const prefs = loadPreferences()
  const fallbackId = allTemplates[0]?.id ?? templates[0].id
  const initialId =
    paramTemplate && getTemplateById(paramTemplate)
      ? paramTemplate
      : getTemplateById(prefs.defaultTemplateId)
        ? prefs.defaultTemplateId
        : fallbackId

  const restoredDraft = !paramTemplate && !paramSource && !state ? loadDraftSession() : null
  const [templateId, setTemplateId] = useState(restoredDraft?.templateId ?? initialId)
  const [jsonInput, setJsonInput] = useState(restoredDraft?.jsonInput ?? '')
  const [exporting, setExporting] = useState(false)
  const [saveMessage, setSaveMessage] = useState<string | null>(null)
  const [exportError, setExportError] = useState<string | null>(null)
  const [layoutEdited, setLayoutEdited] = useState(Boolean(restoredDraft?.layoutEdited))
  const [exported, setExported] = useState(Boolean(restoredDraft?.exported))
  const [selectedIndex, setSelectedIndex] = useState<number | null>(
    restoredDraft?.document ? 0 : null,
  )
  const [showJson, setShowJson] = useState(true)
  const [history, setHistory] = useState<HistoryState<DocumentModel | null>>(
    initHistory(restoredDraft?.document ?? null),
  )

  const template = getTemplateById(templateId) ?? allTemplates[0] ?? templates[0]

  useEffect(() => {
    if (paramTemplate && getTemplateById(paramTemplate)) {
      setTemplateId(paramTemplate)
    }
  }, [paramTemplate])

  useEffect(() => {
    if (!paramSource) return
    const source = getDataSource(paramSource)
    if (!source) return
    const tid = source.templateId && getTemplateById(source.templateId)
      ? source.templateId
      : templateId
    setTemplateId(tid)
    setSearchParams({ template: tid, source: paramSource })
    const loaded = loadDataFromSource(source, tid)
    if (loaded.ok) {
      setJsonInput(loaded.json)
      setLayoutEdited(false)
      setExported(false)
      setHistory(resetHistory(null))
      setSelectedIndex(0)
    }
  }, [paramSource])

  useEffect(() => {
    if (!state) return
    if (state.json) setJsonInput(state.json)
    if (state.document) {
      setHistory(resetHistory(state.document))
      setLayoutEdited(true)
      setExported(state.status === 'exported')
      setSelectedIndex(0)
    }
    window.history.replaceState({}, '')
  }, [state])

  const jsonResult = useMemo(() => {
    if (!jsonInput.trim()) {
      return { error: undefined as string | undefined, generated: null as DocumentModel | null }
    }
    const parsed = parseJson(jsonInput)
    if (!parsed.ok) {
      return { error: parsed.error, generated: null }
    }
    const built = buildDocument(template, parsed.data)
    if (!built.ok) {
      return { error: built.error, generated: null }
    }
    return { error: undefined, generated: built.document }
  }, [jsonInput, template])

  const working = layoutEdited ? history.present : jsonResult.generated
  const issues = working ? validateDocument(working) : []
  const status = working
    ? resolveStatus(issues, exported)
    : 'draft'

  const html = working
    ? renderHtml(working, { footerText: `Generated by ${prefs.studioName}` })
    : null
  const selectedBlock =
    working && selectedIndex !== null ? working.blocks[selectedIndex] : undefined

  useEffect(() => {
    if (!jsonInput && !working) return
    saveDraftSession({
      templateId,
      jsonInput,
      document: working,
      layoutEdited,
      exported,
      status,
    })
  }, [templateId, jsonInput, working, layoutEdited, exported, status])

  const commit = (next: DocumentModel) => {
    setExported(false)
    setSaveMessage(null)
    setExportError(null)
    setHistory((current) => {
      const seed = layoutEdited && current.present ? current : initHistory(working)
      return pushHistory(seed, next)
    })
    setLayoutEdited(true)
  }

  const updateBlocks = (blocks: Block[]) => {
    if (!working) return
    commit({ ...working, blocks })
  }

  const handleTemplateChange = (id: string) => {
    setTemplateId(id)
    setSearchParams({ template: id })
    setJsonInput('')
    setLayoutEdited(false)
    setExported(false)
    setHistory(resetHistory(null))
    setSelectedIndex(null)
    setSaveMessage(null)
    setExportError(null)
  }

  const handleLoadSample = () => {
    const sample = { ...template.sampleData } as Record<string, unknown>
    if (template.id === 'certificate' && !sample.color) {
      const currentPrefs = loadPreferences()
      sample.color =
        currentPrefs.defaultCertificateAccent === 'custom' && currentPrefs.defaultCertificateColor
          ? currentPrefs.defaultCertificateColor
          : currentPrefs.defaultCertificateAccent
    }
    setJsonInput(JSON.stringify(sample, null, 2))
    setLayoutEdited(false)
    setExported(false)
    setHistory(resetHistory(null))
    setSelectedIndex(0)
    setSaveMessage(null)
  }

  const handleRebuild = () => {
    if (!jsonResult.generated) return
    setLayoutEdited(false)
    setExported(false)
    setHistory(resetHistory(null))
    setSelectedIndex(0)
    setSaveMessage(null)
  }

  const handleLoadFile = (file: File, text: string) => {
    const result = parseUploadedFile(file.name, text, templateId)
    if (!result.ok) {
      setExportError(result.error)
      return
    }
    setJsonInput(result.json)
    setLayoutEdited(false)
    setExported(false)
    setHistory(resetHistory(null))
    setSelectedIndex(0)
    setExportError(null)
  }

  const handleExportPdf = () => {
    if (!working || !html || issues.length > 0) return
    setExportError(null)
    const job = enqueueConversion({
      title: documentTitle(working.blocks, template.name),
      filename: working.filename,
      kind: 'pdf',
      html,
      templateId: template.id,
    })
    setExported(true)
    setExporting(true)
    window.setTimeout(() => setExporting(false), 400)
    toast.info(`${job.title} added to the PDF queue`)
  }

  const handleExportHtml = () => {
    if (!working || !html || issues.length > 0) return
    const job = enqueueConversion({
      title: documentTitle(working.blocks, template.name),
      filename: working.filename,
      kind: 'html',
      html,
      templateId: template.id,
    })
    setExported(true)
    toast.info(`${job.title} added to the HTML queue`)
  }

  const setCertificateAccent = (accent: CertificateAccent, accentColor?: string) => {
    if (!working || working.theme !== 'certificate') return
    commit({
      ...working,
      accent,
      accentColor: accent === 'custom' ? accentColor : undefined,
    })
  }

  const CERT_ACCENTS: { id: CertificateAccent; label: string; className: string }[] = [
    { id: 'navy', label: 'Navy', className: 'bg-[#1e3a5f]' },
    { id: 'forest', label: 'Forest', className: 'bg-[#14532d]' },
    { id: 'burgundy', label: 'Burgundy', className: 'bg-[#7f1d1d]' },
    { id: 'gold', label: 'Gold', className: 'bg-[#92400e]' },
  ]

  const handleSaveDraft = () => {
    if (!working) return
    saveDocument({
      title: documentTitle(working.blocks, template.name),
      templateId: template.id,
      json: jsonInput,
      document: working,
      status,
    })
    setSaveMessage('Draft saved to My documents.')
  }

  const handleAdd = (type: Block['type']) => {
    if (!working) return
    const insertAt = selectedIndex === null ? working.blocks.length : selectedIndex + 1
    const blocks = [...working.blocks]
    blocks.splice(insertAt, 0, createBlock(type))
    updateBlocks(blocks)
    setSelectedIndex(insertAt)
  }

  const handleMove = (index: number, direction: -1 | 1) => {
    if (!working) return
    const next = index + direction
    if (next < 0 || next >= working.blocks.length) return
    const blocks = [...working.blocks]
    const [item] = blocks.splice(index, 1)
    blocks.splice(next, 0, item)
    updateBlocks(blocks)
    setSelectedIndex(next)
  }

  const handleDelete = (index: number) => {
    if (!working) return
    const blocks = working.blocks.filter((_, i) => i !== index)
    updateBlocks(blocks)
    setSelectedIndex(blocks.length === 0 ? null : Math.min(index, blocks.length - 1))
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const mod = event.ctrlKey || event.metaKey
      if (!mod) return
      if (event.key.toLowerCase() === 'z' && !event.shiftKey) {
        event.preventDefault()
        setHistory((current) => undoHistory(current))
        setLayoutEdited(true)
        setExported(false)
      }
      if (event.key.toLowerCase() === 'y' || (event.key.toLowerCase() === 'z' && event.shiftKey)) {
        event.preventDefault()
        setHistory((current) => redoHistory(current))
        setExported(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="page-shell flex h-full min-h-0">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-app-subtle">Workspace / New document</p>
          <div className="mt-1 flex items-center gap-3">
            <h2 className="text-xl font-semibold text-app-heading md:text-2xl">New document</h2>
            <StatusBadge status={status} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setHistory((current) => undoHistory(current))
              setExported(false)
            }}
            disabled={!layoutEdited || history.past.length === 0}
            className="rounded-lg border border-app-dashed px-3 py-2 text-sm text-app hover:bg-app-hover disabled:opacity-40"
          >
            Undo
          </button>
          <button
            type="button"
            onClick={() => {
              setHistory((current) => redoHistory(current))
              setExported(false)
            }}
            disabled={!layoutEdited || history.future.length === 0}
            className="rounded-lg border border-app-dashed px-3 py-2 text-sm text-app hover:bg-app-hover disabled:opacity-40"
          >
            Redo
          </button>
          <button
            type="button"
            onClick={handleSaveDraft}
            disabled={!working}
            className="rounded-lg border border-app-dashed px-4 py-2 text-sm text-app hover:bg-app-hover disabled:opacity-40"
          >
            Save draft
          </button>
          <Link
            to="/queue"
            className="rounded-lg px-4 py-2 text-sm text-app-muted hover:text-app"
          >
            View queue
          </Link>
          <Link
            to="/templates"
            className="rounded-lg px-4 py-2 text-sm text-app-muted hover:text-app"
          >
            Browse templates
          </Link>
        </div>
      </div>

      {saveMessage && <p className="text-sm text-emerald-400">{saveMessage}</p>}
      {layoutEdited && (
        <p className="text-sm text-amber-300">
          Layout edited. Preview follows the block list.{' '}
          <button type="button" className="underline" onClick={handleRebuild} disabled={!jsonResult.generated}>
            Rebuild from JSON
          </button>
        </p>
      )}

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-6 lg:grid-cols-[minmax(300px,38%)_1fr]">
        <div className="flex min-h-0 flex-col gap-4 overflow-auto">
          <div className="rounded-xl border border-app bg-app-card p-4 md:p-5">
            <TemplatePicker
              templates={allTemplates}
              selectedId={templateId}
              onSelect={handleTemplateChange}
            />
            {templateId === 'certificate' && working?.theme === 'certificate' && (
              <div className="mt-4 border-t border-app pt-4">
                <p className="mb-2 text-xs font-medium text-app-muted">Certificate color</p>
                <div className="flex flex-wrap gap-2">
                  {CERT_ACCENTS.map((accent) => (
                    <button
                      key={accent.id}
                      type="button"
                      onClick={() => setCertificateAccent(accent.id)}
                      className={`flex items-center gap-2 rounded-md border px-2 py-1 text-xs ${
                        (working.accent ?? prefs.defaultCertificateAccent) === accent.id
                          ? 'border-blue-500 text-app-heading'
                          : 'border-app text-app-muted'
                      }`}
                    >
                      <span className={`h-3 w-3 rounded-full ${accent.className}`} />
                      {accent.label}
                    </button>
                  ))}
                </div>
                <div className="mt-3">
                  <ColorPicker
                    label="Custom"
                    value={
                      working.accentColor && HEX_COLOR_RE.test(working.accentColor)
                        ? working.accentColor
                        : prefs.defaultCertificateColor ?? '#1e3a5f'
                    }
                    onChange={(hex) => setCertificateAccent('custom', hex)}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-app bg-app-card p-4 md:p-5">
            <button
              type="button"
              className="mb-3 text-sm text-app-muted hover:text-app"
              onClick={() => setShowJson((v) => !v)}
            >
              {showJson ? 'Hide JSON' : 'Show JSON'}
            </button>
            {showJson && (
              <JsonEditor
                value={jsonInput}
                onChange={(v) => {
                  setJsonInput(v)
                  setSaveMessage(null)
                  if (!layoutEdited) setExported(false)
                }}
                onLoadSample={handleLoadSample}
                onLoadFile={handleLoadFile}
                error={jsonResult.error}
              />
            )}
          </div>

          <div className="rounded-xl border border-app bg-app-card p-4 md:p-5">
            <BlockList
              blocks={working?.blocks ?? []}
              selectedIndex={selectedIndex}
              onSelect={setSelectedIndex}
              onMove={handleMove}
              onDelete={handleDelete}
              onAdd={handleAdd}
            />
          </div>

          {selectedBlock && (
            <div className="rounded-xl border border-app bg-app-card p-4 md:p-5">
              <BlockProperties
                block={selectedBlock}
                onChange={(block) => {
                  if (!working || selectedIndex === null) return
                  const blocks = working.blocks.map((item, i) =>
                    i === selectedIndex ? block : item,
                  )
                  updateBlocks(blocks)
                }}
              />
            </div>
          )}
        </div>

        <div className="min-h-[min(420px,70vh)] rounded-xl border border-app bg-app-card p-4 md:min-h-[480px] md:p-5">
          <DocumentPreview
            html={html}
            onExportPdf={handleExportPdf}
            onExportHtml={handleExportHtml}
            exporting={exporting}
            queueing={exporting}
            canExport={Boolean(html) && issues.length === 0}
            issues={working ? issues : ['Load sample JSON or generate a document first.']}
            exportError={exportError}
          />
        </div>
      </div>
    </div>
  )
}
