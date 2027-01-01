import { persistJson } from './persist'

export interface EnvVariable {
  key: string
  value: string
}

const STORAGE_KEY = 'document-studio-env'

function isEnvVariable(item: unknown): item is EnvVariable {
  if (typeof item !== 'object' || item === null) return false
  const row = item as EnvVariable
  return typeof row.key === 'string' && typeof row.value === 'string'
}

export function loadEnvVariables(): EnvVariable[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter(isEnvVariable)
  } catch {
    return []
  }
}

export function saveEnvVariables(variables: EnvVariable[]): void {
  const cleaned = variables
    .map((row) => ({ key: row.key.trim(), value: row.value }))
    .filter((row) => row.key !== '')
  persistJson(STORAGE_KEY, cleaned)
}

export function envVariablesToRecord(variables: EnvVariable[]): Record<string, string> {
  const record: Record<string, string> = {}
  for (const row of variables) {
    const key = row.key.trim()
    if (key) record[key] = row.value
  }
  return record
}
