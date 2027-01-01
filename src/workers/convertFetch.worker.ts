export type ConvertFetchRequest = {
  id: string
  source: string
  target: string
  filename: string
  fileBase64: string
}

export type ConvertFetchResponse =
  | { id: string; ok: true; buffer: ArrayBuffer; filename: string; mime: string }
  | { id: string; ok: false; error: string }

self.onmessage = async (event: MessageEvent<ConvertFetchRequest>) => {
  const { id, source, target, filename, fileBase64 } = event.data
  try {
    const response = await fetch('/api/convert', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ source, target, filename, fileBase64 }),
    })
    if (response.status === 413) {
      const fail: ConvertFetchResponse = { id, ok: false, error: 'File is larger than 8 MB' }
      self.postMessage(fail)
      return
    }
    if (!response.ok) {
      let detail = `Conversion failed (${response.status})`
      try {
        const body = (await response.json()) as { error?: string }
        if (body.error) detail = body.error
      } catch {
        /* ignore */
      }
      const fail: ConvertFetchResponse = { id, ok: false, error: detail }
      self.postMessage(fail)
      return
    }
    const mime = response.headers.get('Content-Type') || 'application/octet-stream'
    const headerName = response.headers.get('Content-Disposition')
    const match = headerName?.match(/filename="([^"]+)"/)
    const buffer = await response.arrayBuffer()
    const ok: ConvertFetchResponse = {
      id,
      ok: true,
      buffer,
      filename: match?.[1] ?? filename,
      mime,
    }
    self.postMessage(ok, { transfer: [buffer] })
  } catch {
    const fail: ConvertFetchResponse = {
      id,
      ok: false,
      error: 'Convert server is not running. Start the app with npm run dev.',
    }
    self.postMessage(fail)
  }
}
