import { describe, expect, it } from 'vitest'
import { conversionError, isSupportedConversion, sourceFromFilename, targetsForSource } from './pairs'

describe('isSupportedConversion', () => {
  it('allows docx to pdf png csv md', () => {
    expect(isSupportedConversion('docx', 'pdf')).toBe(true)
    expect(isSupportedConversion('docx', 'png')).toBe(true)
    expect(isSupportedConversion('docx', 'csv')).toBe(true)
    expect(isSupportedConversion('docx', 'md')).toBe(true)
  })

  it('allows pdf to docx png csv md', () => {
    expect(isSupportedConversion('pdf', 'docx')).toBe(true)
    expect(isSupportedConversion('pdf', 'png')).toBe(true)
    expect(isSupportedConversion('pdf', 'csv')).toBe(true)
    expect(isSupportedConversion('pdf', 'md')).toBe(true)
  })

  it('rejects same-format and unknown pairs', () => {
    expect(isSupportedConversion('docx', 'docx')).toBe(false)
    expect(isSupportedConversion('pdf', 'pdf')).toBe(false)
    expect(isSupportedConversion('docx', 'html')).toBe(false)
    expect(isSupportedConversion('txt', 'pdf')).toBe(false)
  })
})

describe('conversionError', () => {
  it('explains invalid source', () => {
    expect(conversionError('txt', 'pdf')).toMatch(/docx or .pdf/i)
  })

  it('explains same-type conversion', () => {
    expect(conversionError('pdf', 'pdf')).toContain('Cannot convert pdf to pdf')
  })

  it('returns null for valid pairs', () => {
    expect(conversionError('docx', 'md')).toBeNull()
  })
})

describe('sourceFromFilename', () => {
  it('detects docx and pdf', () => {
    expect(sourceFromFilename('Letter.DOCX')).toBe('docx')
    expect(sourceFromFilename('scan.pdf')).toBe('pdf')
    expect(sourceFromFilename('notes.txt')).toBeNull()
  })
})

describe('targetsForSource', () => {
  it('lists targets without self conversion', () => {
    expect(targetsForSource('docx')).not.toContain('docx')
    expect(targetsForSource('pdf')).not.toContain('pdf')
  })
})
