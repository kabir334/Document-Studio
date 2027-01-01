import { kvSetSync } from './browserStore'

export function persistJson(key: string, value: unknown): void {
  kvSetSync(key, JSON.stringify(value))
}

export function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw || raw === 'null') return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}
