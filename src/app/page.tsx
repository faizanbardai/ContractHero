import { ShieldCheck } from 'lucide-react'
import { PdfUpload } from '@/components/pdf-upload'

export default function Home() {
  return (
    <>
      <header className="border-b border-slate-200 bg-white px-3 sm:px-6">
        <div className="mx-auto flex min-h-12 max-w-7xl flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2">
          <span className="flex items-center gap-2 text-sm font-semibold text-blue-700">
            <span
              className="size-2 rounded-full bg-blue-600"
              aria-hidden="true"
            />
            ContractHero
          </span>
          <p className="flex items-center gap-1.5 text-xs text-slate-600">
            <ShieldCheck
              className="size-4 shrink-0 text-emerald-700"
              aria-hidden="true"
            />
            PDFs stay in your browser
          </p>
        </div>
      </header>

      <PdfUpload>
        <div className="mb-6 text-center sm:mb-8">
          <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            Start with a PDF.
            <span className="mt-1 block text-blue-600">
              Keep it in your hands.
            </span>
          </h1>
          <p className="mt-4 text-base leading-7 text-slate-600 sm:text-lg">
            Choose a PDF to extract its text.
          </p>
        </div>
      </PdfUpload>
    </>
  )
}
