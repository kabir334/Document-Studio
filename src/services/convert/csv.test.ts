import { describe, expect, it } from 'vitest'
import { csvEscape, extractHtmlTables, htmlToCsv, pdfTextToCsv, rowsToCsv } from './csv'

describe('csvEscape', () => {
  it('quotes commas quotes and newlines', () => {
    expect(csvEscape('plain')).toBe('plain')
    expect(csvEscape('a,b')).toBe('"a,b"')
    expect(csvEscape('say "hi"')).toBe('"say ""hi"""')
    expect(csvEscape('a\nb')).toBe('"a\nb"')
  })
})

describe('htmlToCsv', () => {
  it('uses the first table including empty cells', () => {
    const html = `
      <p>Intro</p>
      <table>
        <tr><th>Item</th><th>Amount</th></tr>
        <tr><td>Widget, large</td><td></td></tr>
        <tr><td>Gadget</td><td>10</td></tr>
      </table>
      <table><tr><td>ignored</td></tr></table>
    `
    const csv = htmlToCsv(html)
    expect(csv).toContain('Item,Amount')
    expect(csv).toContain('"Widget, large",')
    expect(csv).toContain('Gadget,10')
    expect(csv).not.toContain('ignored')
  })

  it('falls back to paragraph label value dump', () => {
    const csv = htmlToCsv('<p>Hello</p><p>World</p>')
    expect(csv).toContain('label,value')
    expect(csv).toContain('p1,Hello')
    expect(csv).toContain('p2,World')
  })
})

describe('extractHtmlTables', () => {
  it('returns empty when there is no table', () => {
    expect(extractHtmlTables('<p>none</p>')).toEqual([])
  })
})

describe('pdfTextToCsv', () => {
  it('uses line numbers for plain text', () => {
    const csv = pdfTextToCsv('Alpha\n\nBeta')
    expect(csv).toBe('line,text\n1,Alpha\n2,Beta')
  })

  it('splits tab-delimited first line as headers', () => {
    const csv = pdfTextToCsv('Name\tQty\nA\t2')
    expect(csv).toBe('Name,Qty\nA,2')
  })
})

describe('rowsToCsv', () => {
  it('joins cells', () => {
    expect(rowsToCsv([['a', 'b'], ['c', 'd']])).toBe('a,b\nc,d')
  })
})
