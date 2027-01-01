export type PdfFetchRequest = {
  id: string
  html: string
  filename: string
}

export type PdfFetchResponse =
  | { id: string; ok: true; buffer: ArrayBuffer; filename: string }
  | { id: string; ok: false; error: string }

self.onmessage = async (event: MessageEvent<PdfFetchRequest>) => {
  const { id, html, filename } = event.data
  try {
    const response = await fetch('/api/pdf', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ html, filename }),
    })
    if (!response.ok) {
      let detail = `PDF export failed (${response.status})`
      try {
        const body = (await response.json()) as { error?: string }
        if (body.error) detail = body.error
      } catch {
        /* ignore */
      }
      const fail: PdfFetchResponse = { id, ok: false, error: detail }
      self.postMessage(fail)
      return
    }
    const buffer = await response.arrayBuffer()
    const ok: PdfFetchResponse = { id, ok: true, buffer, filename }
    self.postMessage(ok, { transfer: [buffer] })
  } catch {
    const fail: PdfFetchResponse = {
      id,
      ok: false,
      error: 'PDF server is not running. Start the app with npm run dev (Vite + PDF server).',
    }
    self.postMessage(fail)
  }
}
