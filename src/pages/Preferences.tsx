import { useEffect, useState } from 'react'
import { ColorPicker } from '../components/ColorPicker'
import { useAllTemplates } from '../hooks/useAllTemplates'
import { HEX_COLOR_RE } from '../domain/customTemplate'
import type { CertificateAccent } from '../domain/document'
import {
  DEFAULT_PREFERENCES,
  loadPreferences,
  savePreferences,
  type AppPreferences,
} from '../services/preferences'
import {
  loadEnvVariables,
  saveEnvVariables,
  type EnvVariable,
} from '../services/envSettings'

const ACCENTS: { id: CertificateAccent; label: string; className: string }[] = [
  { id: 'navy', label: 'Navy', className: 'bg-[#1e3a5f]' },
  { id: 'forest', label: 'Forest', className: 'bg-[#14532d]' },
  { id: 'burgundy', label: 'Burgundy', className: 'bg-[#7f1d1d]' },
  { id: 'gold', label: 'Gold', className: 'bg-[#92400e]' },
]

export function Preferences() {
  const allTemplates = useAllTemplates()
  const [prefs, setPrefs] = useState<AppPreferences>(DEFAULT_PREFERENCES)
  const [envRows, setEnvRows] = useState<EnvVariable[]>([])
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    setPrefs(loadPreferences())
    const loaded = loadEnvVariables()
    setEnvRows(loaded.length > 0 ? loaded : [{ key: '', value: '' }])
  }, [])

  const handleSave = () => {
    savePreferences(prefs)
    saveEnvVariables(envRows)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  const updateEnvRow = (index: number, patch: Partial<EnvVariable>) => {
    setEnvRows((rows) => rows.map((row, i) => (i === index ? { ...row, ...patch } : row)))
  }

  return (
    <div className="page-shell">
      <div>
        <p className="text-sm text-app-subtle">Settings / Preferences</p>
        <h2 className="mt-1 text-xl font-semibold text-app-heading md:text-2xl">Preferences</h2>
        <p className="mt-1 text-app-muted">
          Defaults, colors, and local env-style keys. Templates, drafts, data sources, queue, and
          these settings persist in this browser (localStorage + IndexedDB) after you close the tab.
        </p>
      </div>

      <div className="flex w-full max-w-lg flex-col gap-5 rounded-xl border border-app bg-app-card p-4 md:p-6">
        <label className="flex flex-col gap-2 text-sm text-app">
          Default template
          <select
            className="rounded-lg border border-app bg-app-input px-3 py-2 text-app"
            value={prefs.defaultTemplateId}
            onChange={(e) => setPrefs({ ...prefs, defaultTemplateId: e.target.value })}
          >
            {allTemplates.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </label>

        <div>
          <p className="text-sm text-app">Default certificate color</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {ACCENTS.map((accent) => (
              <button
                key={accent.id}
                type="button"
                onClick={() => setPrefs({ ...prefs, defaultCertificateAccent: accent.id })}
                className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${
                  prefs.defaultCertificateAccent === accent.id
                    ? 'border-blue-500 text-app-heading'
                    : 'border-app text-app-muted'
                }`}
              >
                <span className={`h-4 w-4 rounded-full ${accent.className}`} />
                {accent.label}
              </button>
            ))}
          </div>
          <div className="mt-3">
            <ColorPicker
              label="Custom accent"
              layout="stack"
              value={
                prefs.defaultCertificateColor && HEX_COLOR_RE.test(prefs.defaultCertificateColor)
                  ? prefs.defaultCertificateColor
                  : '#1e3a5f'
              }
              onChange={(hex) =>
                setPrefs({
                  ...prefs,
                  defaultCertificateAccent: 'custom',
                  defaultCertificateColor: hex,
                })
              }
            />
          </div>
        </div>

        <label className="flex flex-col gap-2 text-sm text-app">
          Footer / studio name
          <input
            className="rounded-lg border border-app bg-app-input px-3 py-2 text-app"
            value={prefs.studioName}
            onChange={(e) => setPrefs({ ...prefs, studioName: e.target.value })}
          />
        </label>

        <div className="border-t border-app pt-5">
          <p className="text-sm font-medium text-app-heading">Environment variables</p>
          <p className="mt-1 text-xs text-app-muted">
            Key/value pairs stored locally (not cookies, not a server .env). Use them later for
            integrations; they stay in this browser until you clear site data.
          </p>
          <div className="mt-3 flex flex-col gap-2">
            {envRows.map((row, index) => (
              <div key={index} className="flex flex-col gap-2 sm:flex-row">
                <input
                  className="flex-1 rounded-lg border border-app bg-app-input px-3 py-2 font-mono text-sm text-app"
                  placeholder="KEY"
                  value={row.key}
                  onChange={(e) => updateEnvRow(index, { key: e.target.value })}
                />
                <input
                  className="flex-[2] rounded-lg border border-app bg-app-input px-3 py-2 text-sm text-app"
                  placeholder="value"
                  value={row.value}
                  onChange={(e) => updateEnvRow(index, { value: e.target.value })}
                />
                <button
                  type="button"
                  className="rounded-lg border border-app-dashed px-3 py-2 text-sm text-app-muted hover:text-app"
                  onClick={() =>
                    setEnvRows((rows) =>
                      rows.length === 1
                        ? [{ key: '', value: '' }]
                        : rows.filter((_, i) => i !== index),
                    )
                  }
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            className="mt-3 rounded-lg border border-app-dashed px-3 py-2 text-sm text-app hover:bg-app-hover"
            onClick={() => setEnvRows((rows) => [...rows, { key: '', value: '' }])}
          >
            Add variable
          </button>
        </div>

        <button
          type="button"
          onClick={handleSave}
          className="self-start rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500"
        >
          Save preferences
        </button>
        {saved && <p className="text-sm text-emerald-400">Saved to localStorage.</p>}
      </div>
    </div>
  )
}