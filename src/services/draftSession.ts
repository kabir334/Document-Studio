import type { DocumentModel, DocumentStatus } from '../domain/document'
import { kvRemove } from './browserStore'
import { persistJson, readJson } from './persist'

const STORAGE_KEY = 'document-studio-draft'

export interface DraftSession {
  templateId: string
  jsonInput: string
  document: DocumentModel | null
  layoutEdited: boolean
  exported: boolean
  status?: DocumentStatus
  updatedAt: string
}

export function loadDraftSession(): DraftSession | null {
  return readJson<DraftSession | null>(STORAGE_KEY, null)
}

export function saveDraftSession(draft: Omit<DraftSession, 'updatedAt'>): void {
  persistJson(STORAGE_KEY, { ...draft, updatedAt: new Date().toISOString() })
}

export function clearDraftSession(): void {
  void kvRemove(STORAGE_KEY)
}
