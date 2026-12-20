import { readFileSync } from 'node:fs'
import { makePdf, pdfFixtures } from './pdfs'

// The checked-in raster is 600 x 240 and contains only synthetic printed text.
// ASCII hex keeps the PDF generator's stream lengths and xref offsets byte-safe.
function scanImage() {
  const data = readFileSync('test/fixtures/ocr-scan.jpg').toString('hex') + '>'
  return `<< /Type /XObject /Subtype /Image /Width 600 /Height 240 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length ${data.length} >>\nstream\n${data}\nendstream`
}

const scannedPage = 'q 180 0 0 72 10 64 cm /Scan Do Q'
const longTextPage = `BT /F1 3 Tf 4 TL 20 195 Td ${'(This is a line of extracted text.) Tj T* '.repeat(45)}(End of page.) Tj ET`

export const browserPdfs = {
  single: () => pdfFixtures.text,
  multi: () => pdfFixtures.multiPage,
  corrupt: () => pdfFixtures.corrupted,
  invalidSignature: () => pdfFixtures.invalidSignature,
  locked: pdfFixtures.passwordProtected,
  scan: () => makePdf([scannedPage], scanImage()),
  mixed: () =>
    makePdf(
      [
        'BT /F1 12 Tf 20 160 Td (EMBEDDED QUARTZ LEDGER) Tj ET',
        scannedPage,
        'BT /F1 12 Tf 20 160 Td (Final embedded entry) Tj ET',
        '',
      ],
      scanImage(),
    ),
  large: () =>
    makePdf(
      Array.from(
        { length: 100 },
        (_, index) =>
          `BT /F1 12 Tf 20 160 Td (Ledger entry ${index + 1}) Tj ET`,
      ),
    ),
  longText: () => makePdf([longTextPage]),
  longMulti: () => makePdf([longTextPage, longTextPage]),
  // Octal escapes encode accented text while keeping the source ASCII for byte offsets.
  international: () =>
    makePdf([
      String.raw`BT /F1 12 Tf 20 160 Td (Caf\351 M\374nchen) Tj 0 -18 Td (Cr\350me br\373l\351e) Tj ET`,
      String.raw`BT /F1 12 Tf 20 160 Td (Ma\361ana en Z\374rich) Tj ET`,
    ]),
}
