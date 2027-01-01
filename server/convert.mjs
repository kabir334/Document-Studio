import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import mammothImport from 'mammoth'

const mammoth = mammothImport.default ?? mammothImport
import { PDFParse } from 'pdf-parse'
import { Document, Packer, Paragraph, TextRun } from 'docx'

const MAX_BYTES = 8 * 1024 * 1024
const PAIRS = {
  docx: ['pdf', 'png', 'csv', 'md'],
  pdf: ['docx', 'png', 'csv', 'md'],
}

const MIME = {
  pdf: 'application/pdf',
  png: 'image/png',
  csv: 'text/csv; charset=utf-8',
  md: 'text/markdown; charset=utf-8',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
}

const PRINT_STYLES = `
  @page { size: A4; margin: 12mm; }
  body { font-family: "Segoe UI", system-ui, sans-serif; color: #111; line-height: 1.55; padding: 40px 48px; }
  table { width: 100%; border-collapse: collapse; }
  th { background: #1e3a5f; color: #fff; text-align: left; padding: 8px; }
  td { padding: 8px; border-bottom: 1px solid #dde3ea; }
`

function wrapPrintHtml(bodyHtml, title = 'Document') {
  const safe = String(title).replace(/</g, '')
  return `<!DOCTYPE html><html><head><meta charset="UTF-8"/><title>${safe}</title><style>${PRINT_STYLES}</style></head><body>${bodyHtml}</body></html>`
}

function stripHtml(html) {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .trim()
}

function csvEscape(value) {
  const text = String(value ?? '').replace(/\r\n/g, '\n')
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`
  return text
}

function rowsToCsv(rows) {
  return rows.map((row) => row.map((cell) => csvEscape(cell)).join(',')).join('\n')
}

function htmlToCsv(html) {
  const tables = []
  const tableRe = /<table\b[^>]*>([\s\S]*?)<\/table>/gi
  let tableMatch
  while ((tableMatch = tableRe.exec(html)) !== null) {
    const rows = []
    const rowRe = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi
    let rowMatch
    while ((rowMatch = rowRe.exec(tableMatch[1])) !== null) {
      const cells = []
      const cellRe = /<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi
      let cellMatch
      while ((cellMatch = cellRe.exec(rowMatch[1])) !== null) {
        cells.push(stripHtml(cellMatch[1]))
      }
      if (cells.length) rows.push(cells)
    }
    if (rows.length) tables.push(rows)
  }
  if (tables[0]) return rowsToCsv(tables[0])
  const parts = html.split(/<\/(?:p|h1|h2|h3|li|div)>/i).map((p) => stripHtml(p)).filter(Boolean)
  const rows = [['label', 'value']]
  if (parts.length === 0) rows.push(['content', ''])
  parts.forEach((text, i) => rows.push([`p${i + 1}`, text]))
  return rowsToCsv(rows)
}

function pdfTextToCsv(text) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  const rows = [['line', 'text']]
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

function pdfTextToMarkdown(text) {
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  const out = []
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed) {
      out.push('')
      continue
    }
    if (/^[A-Z][A-Z0-9 \-:]{8,}$/.test(trimmed)) out.push(`## ${trimmed}`)
    else out.push(trimmed)
  }
  return `${out.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`
}

function outputFilename(original, target) {
  const base =
    String(original || 'document')
      .replace(/[/\\?%*:|"<>]/g, '-')
      .replace(/\.(docx|pdf|html|png|csv|md)$/i, '')
      .trim() || 'document'
  return `${base}.${target}`
}

function decodeBase64File(fileBase64) {
  const cleaned = fileBase64.includes(',') ? fileBase64.split(',').pop() ?? '' : fileBase64
  return Buffer.from(cleaned, 'base64')
}

function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify(body))
}

async function htmlToPdfPng(getBrowser, html, target) {
  const browser = await getBrowser()
  const page = await browser.newPage()
  await page.setContent(html, { waitUntil: 'networkidle' })
  let bytes
  if (target === 'pdf') {
    bytes = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: { top: '12mm', right: '12mm', bottom: '12mm', left: '12mm' },
    })
  } else {
    await page.setViewportSize({ width: 794, height: 1123 })
    bytes = await page.screenshot({ type: 'png', fullPage: true })
  }
  await page.close()
  return Buffer.from(bytes)
}

async function pdfFirstPagePng(parser, getBrowser, pdfBuffer) {
  try {
    const shots = await parser.getScreenshot({ imageBuffer: true, first: true, scale: 2 })
    const page = shots.pages?.[0] ?? shots[0]
    const data = page?.data
    if (data) return Buffer.from(data)
  } catch {
    /* fall through to Playwright */
  }
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'doc-studio-'))
  const filePath = path.join(dir, 'source.pdf')
  await fs.writeFile(filePath, pdfBuffer)
  try {
    const browser = await getBrowser()
    const page = await browser.newPage()
    await page.goto(pathToFileURL(filePath).href, { waitUntil: 'networkidle' })
    await page.setViewportSize({ width: 794, height: 1123 })
    const bytes = await page.screenshot({ type: 'png', fullPage: true })
    await page.close()
    return Buffer.from(bytes)
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
}

async function textToDocx(text, title) {
  const paragraphs = text
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((p) => p.replace(/\n/g, ' ').trim())
    .filter(Boolean)
  const blocks = paragraphs.length ? paragraphs : ['']
  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            children: [new TextRun({ text: title, bold: true, size: 28 })],
            spacing: { after: 240 },
          }),
          ...blocks.map(
            (p) =>
              new Paragraph({
                children: [new TextRun({ text: p, size: 22 })],
                spacing: { after: 200 },
              }),
          ),
        ],
      },
    ],
  })
  return Buffer.from(await Packer.toBuffer(doc))
}

export async function handleConvert(req, res, { getBrowser, readBody }) {
  let payload
  try {
    const raw = await readBody(req)
    payload = JSON.parse(raw)
  } catch {
    json(res, 400, { error: 'Invalid JSON body' })
    return
  }

  const source = payload.source
  const target = payload.target
  const fileBase64 = payload.fileBase64
  if (!PAIRS[source]?.includes(target)) {
    json(res, 400, { error: `Cannot convert ${source} to ${target}` })
    return
  }
  if (typeof fileBase64 !== 'string' || fileBase64.trim() === '') {
    json(res, 400, { error: 'fileBase64 is required' })
    return
  }

  let buffer
  try {
    buffer = decodeBase64File(fileBase64)
  } catch {
    json(res, 400, { error: 'Invalid file data' })
    return
  }
  if (buffer.length === 0) {
    json(res, 400, { error: 'File is empty' })
    return
  }
  if (buffer.length > MAX_BYTES) {
    json(res, 413, { error: 'File is larger than 8 MB' })
    return
  }

  const filename = outputFilename(payload.filename, target)
  const title = String(payload.filename || 'document').replace(/\.(docx|pdf)$/i, '')

  try {
    let out
    if (source === 'docx') {
      if (target === 'md') {
        const result = await mammoth.convertToMarkdown({ buffer })
        out = Buffer.from(result.value || '', 'utf8')
      } else if (target === 'csv') {
        const result = await mammoth.convertToHtml({ buffer })
        out = Buffer.from(htmlToCsv(result.value || ''), 'utf8')
      } else {
        const result = await mammoth.convertToHtml({ buffer })
        const html = wrapPrintHtml(result.value || '<p></p>', title)
        out = await htmlToPdfPng(getBrowser, html, target)
      }
    } else {
      const parser = new PDFParse({ data: buffer })
      try {
        if (target === 'png') {
          out = await pdfFirstPagePng(parser, getBrowser, buffer)
        } else {
          const textResult = await parser.getText()
          const text = textResult.text || textResult.pages?.map((p) => p.text).join('\n\n') || ''
          if (target === 'md') out = Buffer.from(pdfTextToMarkdown(text), 'utf8')
          else if (target === 'csv') out = Buffer.from(pdfTextToCsv(text), 'utf8')
          else out = await textToDocx(text, title)
        }
      } finally {
        await parser.destroy().catch(() => {})
      }
    }

    res.writeHead(200, {
      'Content-Type': MIME[target],
      'Content-Disposition': `attachment; filename="${filename}"`,
    })
    res.end(out)
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Conversion failed'
    json(res, 500, { error: message })
  }
}
