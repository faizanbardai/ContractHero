import { PdfUpload } from '@/components/pdf-upload'

export default function Home() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 sm:px-6">
      <section className="mx-auto w-full max-w-2xl text-center">
        <div className="mb-10 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-white px-3 py-1.5 text-sm font-semibold text-blue-700 shadow-sm">
          <span
            className="size-2 rounded-full bg-blue-600"
            aria-hidden="true"
          />
          ContractHero
        </div>

        <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
          Start with a PDF.
          <span className="mt-1 block text-blue-600">
            Keep it in your hands.
          </span>
        </h1>

        <p className="mx-auto mt-5 max-w-lg text-base leading-7 text-slate-600 sm:text-lg">
          Choose a document to get started. Your file is only selected in this
          browser; it is not sent anywhere by this page.
        </p>

        <div className="mt-9 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm sm:p-6">
          <PdfUpload />
        </div>
      </section>
    </main>
  )
}
