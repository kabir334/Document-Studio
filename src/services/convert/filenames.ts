import type { ConvertTarget } from './types'

const EXT: Record<ConvertTarget, string> = {
  pdf: '.pdf',
  png: '.png',
  csv: '.csv',
  md: '.md',
  docx: '.docx',
}

const MIME: Record<ConvertTarget, string> = {
  pdf: 'application/pdf',
  png: 'image/png',
  csv: 'text/csv; charset=utf-8',
  md: 'text/markdown; charset=utf-8',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
}

export function outputExtension(target: ConvertTarget): string {
  return EXT[target]
}

export function outputMime(target: ConvertTarget): string {
  return MIME[target]
}

export function outputFilename(original: string, target: ConvertTarget): string {
  const base = String(original || 'document')
    .replace(/[/\\?%*:|"<>]/g, '-')
    .replace(/\.(docx|pdf|html|png|csv|md)$/i, '')
    .trim() || 'document'
  return `${base}${EXT[target]}`
}
