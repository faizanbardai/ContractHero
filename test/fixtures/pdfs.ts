import { readFileSync } from 'node:fs'

// A 4x4 checkerboard provides an image-only page without external art.
const checkerboard =
  '<< /Type /XObject /Subtype /Image /Width 4 /Height 4 /ColorSpace /DeviceGray /BitsPerComponent 1 /Filter /ASCIIHexDecode /Length 9 >>\nstream\na050a050>\nendstream'

// Streams and objects are ASCII so string offsets are also byte offsets.
export function makePdf(pages: string[], image = checkerboard) {
  const imageId = 4 + pages.length * 2
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, index) => `${4 + index * 2} 0 R`).join(' ')}] >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
  ]
  for (const [index, content] of pages.entries()) {
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Resources << /Font << /F1 3 0 R >> /XObject << /Scan ${imageId} 0 R >> >> /Contents ${5 + index * 2} 0 R >>`,
      `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    )
  }
  objects.push(image)

  let pdf = '%PDF-1.4\n'
  const offsets = objects.map((object, index) => {
    const offset = pdf.length
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`
    return String(offset).padStart(10, '0')
  })

  return (
    pdf +
    `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n` +
    offsets.map((offset) => `${offset} 00000 n \n`).join('') +
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${pdf.length}\n%%EOF\n`
  )
}

const textPage =
  'BT /F1 12 Tf 20 160 Td (First line) Tj 0 -18 Td (Second line) Tj ET'
const minimalTextPage = 'BT /F1 12 Tf 20 160 Td (7) Tj ET'
const scannedPage = 'q 160 0 0 160 20 20 cm /Scan Do Q'

export const pdfFixtures = {
  text: makePdf([textPage]),
  multiPage: makePdf([textPage, minimalTextPage]),
  scanned: makePdf([scannedPage]),
  mixed: makePdf([textPage, scannedPage, minimalTextPage, '']),
  blank: makePdf(['']),
  whitespace: makePdf(['BT /F1 12 Tf 20 160 Td (   ) Tj ET']),
  corrupted: '%PDF-1.4\nThis fixture has no PDF objects.',
  invalidSignature: new Uint8Array([0x25, 0x50, 0x00, 0x46, 0x2d]),
  // Blank PDF generated with Syncfusion. Its user password is fixture-password.
  passwordProtected: () =>
    new Uint8Array(readFileSync('test/fixtures/password-protected.pdf')),
}

export function pdfFile(
  content: BlobPart = pdfFixtures.text,
  name = 'example.pdf',
) {
  return new File([content], name, { type: 'application/pdf' })
}
