export const PRINT_STYLES = `
  @page { size: A4; margin: 12mm; }
  * { box-sizing: border-box; }
  body {
    font-family: "Segoe UI", system-ui, sans-serif;
    background: #ffffff;
    color: #111111;
    line-height: 1.55;
    padding: 40px 48px;
    max-width: 800px;
    margin: 0 auto;
  }
  h1, h2, h3 { color: #111111; font-weight: 700; }
  h1 { font-size: 28px; margin-bottom: 12px; }
  h2 { font-size: 17px; margin: 24px 0 12px; }
  p { color: #222222; font-size: 14px; margin-bottom: 12px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; margin: 8px 0 20px; }
  th { background: #1e3a5f; color: #ffffff; text-align: left; padding: 10px 12px; }
  td { padding: 10px 12px; border-bottom: 1px solid #dde3ea; }
  ul, ol { margin: 8px 0 16px 22px; }
`

export function wrapPrintHtml(bodyHtml: string, title = 'Document'): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeAttr(title)}</title>
  <style>${PRINT_STYLES}</style>
</head>
<body>
  ${bodyHtml}
</body>
</html>`
}

function escapeAttr(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
}
