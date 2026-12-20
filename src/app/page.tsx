import { ShieldCheck } from 'lucide-react'
import githubIcon from '@/assets/github.svg'
import { PdfUpload } from '@/components/pdf-upload'

export default function Home() {
  return (
    <>
      <header className="border-b border-slate-200 bg-white px-3 sm:px-6">
        <div className="mx-auto flex min-h-12 max-w-7xl items-center justify-between gap-3 py-2">
          <span className="flex items-center gap-2 text-sm font-semibold text-blue-700">
            <span
              className="size-2 rounded-full bg-blue-600"
              aria-hidden="true"
            />
            ContractHero
          </span>
          <a
            href="https://github.com/faizanbardai/ContractHero"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub repository (opens in a new tab)"
            className="inline-flex size-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
          >
            <span
              aria-hidden="true"
              className="size-4 shrink-0 bg-current mask-contain mask-center mask-no-repeat"
              style={{ maskImage: `url(${githubIcon.src})` }}
            />
          </a>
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

      <footer className="sticky bottom-0 z-10 border-t border-slate-200 bg-white px-3 py-1.5">
        <p className="flex items-center justify-center gap-1.5 text-xs text-slate-600">
          <ShieldCheck
            className="size-4 shrink-0 text-emerald-700"
            aria-hidden="true"
          />
          Your PDF stays in your browser
        </p>
      </footer>
    </>
  )
}
