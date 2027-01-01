import { describe, expect, it } from 'vitest'
import { wrapPrintHtml } from './wrapHtml'

describe('wrapPrintHtml', () => {
  it('wraps body in a printable html document', () => {
    const html = wrapPrintHtml('<p>Hi</p>', 'Letter')
    expect(html).toContain('<!DOCTYPE html>')
    expect(html).toContain('<p>Hi</p>')
    expect(html).toContain('<title>Letter</title>')
    expect(html).toContain('@page')
  })
})
