import { describe, expect, it } from 'vitest'
import { htmlToMarkdown, paragraphsFromPdfText, pdfTextToMarkdown } from './markdown'

describe('htmlToMarkdown', () => {
  it('converts headings lists and paragraphs', () => {
    const html = `
      <h1>Title</h1>
      <p>Intro <strong>bold</strong> and <em>italic</em>.</p>
      <h2>Steps</h2>
      <ul><li>One</li><li>Two</li></ul>
    `
    const md = htmlToMarkdown(html)
    expect(md).toContain('# Title')
    expect(md).toContain('**bold**')
    expect(md).toContain('*italic*')
    expect(md).toContain('## Steps')
    expect(md).toContain('- One')
    expect(md).toContain('- Two')
  })

  it('converts tables to markdown tables', () => {
    const html = `<table><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></table>`
    const md = htmlToMarkdown(html)
    expect(md).toContain('| A | B |')
    expect(md).toContain('| --- | --- |')
    expect(md).toContain('| 1 | 2 |')
  })
})

describe('pdfTextToMarkdown', () => {
  it('promotes all-caps lines to headings', () => {
    const md = pdfTextToMarkdown('INVOICE SUMMARY\n\nThanks for your business.')
    expect(md).toContain('## INVOICE SUMMARY')
    expect(md).toContain('Thanks for your business.')
  })
})

describe('paragraphsFromPdfText', () => {
  it('splits on blank lines', () => {
    expect(paragraphsFromPdfText('A\nA2\n\nB')).toEqual(['A A2', 'B'])
  })
})
