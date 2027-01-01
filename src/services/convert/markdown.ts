import { stripHtml } from './csv'

export function htmlToMarkdown(html: string): string {
  let text = html
    .replace(/\r\n/g, '\n')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')

  text = text.replace(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi, (_, inner) => `\n# ${inline(inner)}\n`)
  text = text.replace(/<h2\b[^>]*>([\s\S]*?)<\/h2>/gi, (_, inner) => `\n## ${inline(inner)}\n`)
  text = text.replace(/<h3\b[^>]*>([\s\S]*?)<\/h3>/gi, (_, inner) => `\n### ${inline(inner)}\n`)
  text = text.replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi, (_, inner) => `- ${inline(inner)}\n`)
  text = text.replace(/<\/(?:ul|ol)>/gi, '\n')
  text = text.replace(/<(?:ul|ol)\b[^>]*>/gi, '\n')
  text = text.replace(/<p\b[^>]*>([\s\S]*?)<\/p>/gi, (_, inner) => `${inline(inner)}\n\n`)
  text = text.replace(/<br\s*\/?>/gi, '\n')
  text = text.replace(/<table[\s\S]*?<\/table>/gi, (table) => `\n${tableToMarkdown(table)}\n`)
  text = stripHtml(text)
  return text.replace(/\n{3,}/g, '\n\n').trim() + '\n'
}

function inline(html: string): string {
  return stripHtml(
    html
      .replace(/<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi, '**$2**')
      .replace(/<(em|i)\b[^>]*>([\s\S]*?)<\/\1>/gi, '*$2*'),
  )
}

function tableToMarkdown(tableHtml: string): string {
  const rows: string[][] = []
  const rowRe = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi
  let rowMatch: RegExpExecArray | null
  while ((rowMatch = rowRe.exec(tableHtml)) !== null) {
    const cells: string[] = []
    const cellRe = /<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi
    let cellMatch: RegExpExecArray | null
    while ((cellMatch = cellRe.exec(rowMatch[1])) !== null) {
      cells.push(inline(cellMatch[1]).replace(/\|/g, '\\|'))
    }
    if (cells.length) rows.push(cells)
  }
  if (rows.length === 0) return ''
  const header = rows[0]
  const sep = header.map(() => '---')
  const lines = [
    `| ${header.join(' | ')} |`,
    `| ${sep.join(' | ')} |`,
    ...rows.slice(1).map((row) => `| ${row.join(' | ')} |`),
  ]
  return lines.join('\n')
}

export function pdfTextToMarkdown(text: string): string {
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  const out: string[] = []
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed) {
      out.push('')
      continue
    }
    if (/^[A-Z][A-Z0-9 \-:]{8,}$/.test(trimmed)) {
      out.push(`## ${trimmed}`)
      continue
    }
    out.push(trimmed)
  }
  return `${out.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`
}

export function paragraphsFromPdfText(text: string): string[] {
  return text
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((p) => p.replace(/\n/g, ' ').trim())
    .filter((p) => p.length > 0)
}
