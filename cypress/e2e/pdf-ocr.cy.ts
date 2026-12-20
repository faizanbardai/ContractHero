import {
  completed,
  downloadText,
  holdOcrWorker,
  navigate,
  page,
  selectPdf,
  singlePage,
  stubClipboard,
  summary,
} from '../support/pdf'

const recognizedText = /ORCHID HARBOR/i

describe('Real OCR extraction and privacy', () => {
  let releaseWorker: (() => void) | undefined

  afterEach(() => {
    releaseWorker?.()
    releaseWorker = undefined
  })

  it('communicates OCR progress and lets the user copy and download recognized text', () => {
    // Keep the real worker response pending until its progress UI is observable.
    releaseWorker = holdOcrWorker()
    cy.intercept('GET', '/ocr/core/*.wasm.js').as('ocrCore')
    cy.intercept('GET', '/ocr/lang/eng.traineddata.gz').as('ocrModel')
    cy.visit('/', { onBeforeLoad: stubClipboard })
    selectPdf('scan', 'ocr.pdf')
    cy.get('progress[aria-label="OCR initialization on page 1"]', {
      timeout: 15_000,
    }).should('be.visible')
    cy.then(() => {
      releaseWorker?.()
    })
    for (const asset of ['@heldOcrWorker', '@ocrCore', '@ocrModel'] as const) {
      cy.wait(asset, { requestTimeout: 20_000 })
        .its('response.statusCode')
        .should('eq', 200)
    }
    completed()
    singlePage(recognizedText)
    summary('OCR', 1)
    cy.contains('summary', /^OCR confidence estimate \d+%$/).should(
      'be.visible',
    )
    cy.contains('button', /^Copy text$/).click()
    cy.get('@clipboard')
      .should('have.been.calledOnce')
      .its('firstCall.args.0')
      .should('match', recognizedText)
    cy.contains('[role="status"]', 'Copied to clipboard.').should('be.visible')
    downloadText('ocr.txt').should(
      'match',
      /^--- Page 1 ---\n\n[\s\S]*ORCHID HARBOR/i,
    )
  })

  it('extracts mixed pages in order using only local assets and leaves document storage empty', () => {
    const origin = new URL(Cypress.config('baseUrl')!).origin
    const requests: {
      method: string
      url: URL
      body: unknown
      headers: unknown
    }[] = []
    cy.intercept({ url: '**', middleware: true }, (request) => {
      const { method, url, body, headers } = request
      requests.push({ method, url: new URL(url), body, headers })
    })
    cy.visit('/')
    selectPdf('mixed', 'QUARTZ-PRIVATE-FIXTURE.pdf')
    completed()
    cy.contains('· 4 pages').should('be.visible')
    summary('Embedded text', 2)
    summary('OCR', 1)
    summary('No text', 1)
    summary('Failed', 0)
    page(1, 'EMBEDDED QUARTZ LEDGER', 'Embedded text')
    navigate('Next page').click()
    page(2, recognizedText, 'OCR')
    navigate('Next page').click()
    page(3, 'Final embedded entry', 'Embedded text')
    navigate('Next page').click()
    page(4, 'This page has no extractable text.', 'No text')

    cy.then(() => {
      const allowedAsset =
        /^(?:\/|\/favicon\.ico|\/_next\/static\/[\w./-]+|\/pdfjs\/(?:cmaps|iccs|standard_fonts|wasm)\/[\w.-]+|\/ocr\/(?:worker\.min\.js|core\/tesseract-core(?:-simd|-relaxedsimd)?-lstm\.wasm\.js|lang\/eng\.traineddata\.gz))$/
      for (const { method, url, body, headers } of requests) {
        expect(method, url.href).to.equal('GET')
        expect(url.origin, url.href).to.equal(origin)
        expect(url.pathname, url.href).to.match(allowedAsset)
        // Next.js fingerprints the favicon in its query string.
        if (url.pathname === '/favicon.ico' && url.search) {
          expect(url.search, url.href).to.match(/^\?favicon\.[a-z0-9]+\.ico$/)
        } else {
          expect(url.search, url.href).to.equal('')
        }
        expect(body ?? '', url.href).to.equal('')
        expect(JSON.stringify(headers)).not.to.match(/QUARTZ|ORCHID|HARBOR/i)
      }
      const paths = requests.map(({ url }) => url.pathname)
      expect(paths).to.include('/ocr/worker.min.js')
      expect(paths).to.include('/ocr/lang/eng.traineddata.gz')
      expect(
        paths.some((path) => path.startsWith('/ocr/core/')),
        'OCR core requested',
      ).to.equal(true)
    })
    cy.window().then(async (win) => {
      expect(win.localStorage.length, 'local storage entries').to.equal(0)
      expect(win.sessionStorage.length, 'session storage entries').to.equal(0)
      expect(
        await win.indexedDB.databases(),
        'IndexedDB databases',
      ).to.have.length(0)
      expect(await win.caches.keys(), 'Cache Storage names').to.have.length(0)
      expect(win.document.cookie, 'document cookies').to.equal('')
    })
  })
})
