export function csvEscape(value: string): string {
  const text = value.replace(/\r\n/g, '\n').replace(/\r/g, '\n')
  if (/[",\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`
  }
  return text
}

export function rowsToCsv(rows: string[][]): string {
  return rows.map((row) => row.map((cell) => csvEscape(cell ?? '')).join(',')).join('\n')
}

export function extractHtmlTables(html: string): string[][][] {
  const tables: string[][][] = []
  const tableRe = /<table\b[^>]*>([\s\S]*?)<\/table>/gi
  let tableMatch: RegExpExecArray | null
  while ((tableMatch = tableRe.exec(html)) !== null) {
    const body = tableMatch[1]
    const rows: string[][] = []
    const rowRe = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi
    let rowMatch: RegExpExecArray | null
    while ((rowMatch = rowRe.exec(body)) !== null) {
      const cells: string[] = []
      const cellRe = /<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi
      let cellMatch: RegExpExecArray | null
      while ((cellMatch = cellRe.exec(rowMatch[1])) !== null) {
        cells.push(stripHtml(cellMatch[1]))
      }
      if (cells.length > 0) rows.push(cells)
    }
    if (rows.length > 0) tables.push(rows)
  }
  return tables
}

export function htmlToCsv(html: string): string {
  const tables = extractHtmlTables(html)
  if (tables.length > 0) {
    return rowsToCsv(tables[0])
  }
  const paragraphs = htmlToParagraphs(html)
  if (paragraphs.length === 0) {
    return rowsToCsv([
      ['label', 'value'],
      ['content', ''],
    ])
  }
  const rows: string[][] = [['label', 'value']]
  paragraphs.forEach((text, index) => {
    rows.push([`p${index + 1}`, text])
  })
  return rowsToCsv(rows)
}

export function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\s+\n/g, '\n')
    .trim()
}

export function htmlToParagraphs(html: string): string[] {
  const blocks = html.split(/<\/(?:p|h1|h2|h3|li|div)>/i)
  return blocks
    .map((part) => stripHtml(part))
    .filter((text) => text.length > 0)
}

export function pdfTextToCsv(text: string): string {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
  const rows: string[][] = [['line', 'text']]
  if (lines.length === 0) {
    rows.push(['1', ''])
    return rowsToCsv(rows)
  }
  lines.forEach((line, index) => {
    if (line.includes('\t')) {
      const cols = line.split('\t').map((c) => c.trim())
      if (index === 0 && rows.length === 1) {
        rows[0] = cols
        return
      }
      rows.push(cols)
      return
    }
    rows.push([String(index + 1), line])
  })
  return rowsToCsv(rows)
}
