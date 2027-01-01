import type { CertificateAccent, DocumentModel } from '../domain/document'
import type { Template } from '../domain/template'
import { HEX_COLOR_RE } from '../domain/customTemplate'
import sampleCertificate from '../data/sampleCertificate.json'
import { optionalString, requireString, slugFilename } from './helpers'

const ACCENTS: CertificateAccent[] = ['navy', 'forest', 'burgundy', 'gold', 'custom']

function parseAccent(data: Record<string, unknown>): {
  accent: CertificateAccent
  accentColor?: string
} {
  const raw = optionalString(data, 'color').trim()
  if (HEX_COLOR_RE.test(raw)) {
    return { accent: 'custom', accentColor: raw }
  }
  const named = raw.toLowerCase()
  if (ACCENTS.includes(named as CertificateAccent) && named !== 'custom') {
    return { accent: named as CertificateAccent }
  }
  return { accent: 'navy' }
}

function build(data: Record<string, unknown>): DocumentModel {
  const recipientName = requireString(data, 'recipientName')
  const courseTitle = requireString(data, 'courseTitle')
  const completionDate = requireString(data, 'completionDate')
  const issuerName = requireString(data, 'issuerName')
  const issuerTitle = requireString(data, 'issuerTitle')
  const citation = requireString(data, 'citation')
  const { accent, accentColor } = parseAccent(data)

  return {
    theme: 'certificate',
    filename: `certificate-${slugFilename(recipientName)}.pdf`,
    accent,
    accentColor,
    blocks: [
      { type: 'paragraph', text: 'Certificate of Completion' },
      { type: 'heading', text: recipientName, level: 1 },
      { type: 'paragraph', text: 'has successfully completed' },
      { type: 'heading', text: courseTitle, level: 2 },
      { type: 'callout', text: citation },
      {
        type: 'meta',
        items: [
          { label: 'Date', value: completionDate },
          { label: 'Issued by', value: issuerName },
          { label: 'Title', value: issuerTitle },
        ],
      },
    ],
  }
}

export const certificateTemplate: Template = {
  id: 'certificate',
  name: 'Certificate of Completion',
  description: 'Formal certificate for course or program completion.',
  fields: [],
  sampleData: sampleCertificate as Record<string, unknown>,
  build,
}
