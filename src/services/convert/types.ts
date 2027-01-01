export type ConvertSource = 'docx' | 'pdf'
export type ConvertTarget = 'pdf' | 'png' | 'csv' | 'md' | 'docx'

export const CONVERT_PAIRS: Record<ConvertSource, ConvertTarget[]> = {
  docx: ['pdf', 'png', 'csv', 'md'],
  pdf: ['docx', 'png', 'csv', 'md'],
}

export const MAX_CONVERT_BYTES = 8 * 1024 * 1024
