import { Document, Packer, Paragraph, TextRun } from 'docx'
import { paragraphsFromPdfText } from './markdown'

export async function textToDocxBuffer(text: string, title = 'Converted document'): Promise<Buffer> {
  const paragraphs = paragraphsFromPdfText(text)
  const blocks = paragraphs.length > 0 ? paragraphs : ['']
  const doc = new Document({
    sections: [
      {
        properties: {},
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
