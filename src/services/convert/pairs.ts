import { CONVERT_PAIRS, type ConvertSource, type ConvertTarget } from './types'

export function isConvertSource(value: string): value is ConvertSource {
  return value === 'docx' || value === 'pdf'
}

export function isConvertTarget(value: string): value is ConvertTarget {
  return value === 'pdf' || value === 'png' || value === 'csv' || value === 'md' || value === 'docx'
}

export function isSupportedConversion(source: string, target: string): boolean {
  if (!isConvertSource(source) || !isConvertTarget(target)) return false
  return CONVERT_PAIRS[source].includes(target)
}

export function conversionError(source: string, target: string): string | null {
  if (!isConvertSource(source)) return 'Source must be a .docx or .pdf file'
  if (!isConvertTarget(target)) return `Unsupported target format: ${target}`
  if (source === target) return `Cannot convert ${source} to ${source}`
  if (!isSupportedConversion(source, target)) {
    return `Cannot convert ${source} to ${target}`
  }
  return null
}

export function sourceFromFilename(filename: string): ConvertSource | null {
  const lower = filename.toLowerCase()
  if (lower.endsWith('.docx')) return 'docx'
  if (lower.endsWith('.pdf')) return 'pdf'
  return null
}

export function targetsForSource(source: ConvertSource): ConvertTarget[] {
  return CONVERT_PAIRS[source]
}
