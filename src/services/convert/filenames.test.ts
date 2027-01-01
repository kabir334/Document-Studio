import { describe, expect, it } from 'vitest'
import { outputFilename, outputMime } from './filenames'

describe('outputFilename', () => {
  it('replaces extension for each target', () => {
    expect(outputFilename('Report.docx', 'pdf')).toBe('Report.pdf')
    expect(outputFilename('Report.pdf', 'docx')).toBe('Report.docx')
    expect(outputFilename('a/b:c.png', 'csv')).toBe('a-b-c.csv')
  })

  it('falls back when name is empty', () => {
    expect(outputFilename('', 'md')).toBe('document.md')
  })
})

describe('outputMime', () => {
  it('maps targets to mime types', () => {
    expect(outputMime('pdf')).toBe('application/pdf')
    expect(outputMime('png')).toBe('image/png')
    expect(outputMime('csv')).toContain('text/csv')
    expect(outputMime('md')).toContain('text/markdown')
    expect(outputMime('docx')).toContain('wordprocessingml')
  })
})

