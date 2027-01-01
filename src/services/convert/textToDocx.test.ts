import { describe, expect, it } from 'vitest'
import { textToDocxBuffer } from './textToDocx'

describe('textToDocxBuffer', () => {
  it('builds a docx zip buffer', async () => {
    const buf = await textToDocxBuffer('Hello world\n\nSecond paragraph', 'From PDF')
    expect(buf.length).toBeGreaterThan(100)
    expect(buf.subarray(0, 2).toString()).toBe('PK')
  })

  it('handles empty text', async () => {
    const buf = await textToDocxBuffer('')
    expect(buf.length).toBeGreaterThan(100)
  })
})
