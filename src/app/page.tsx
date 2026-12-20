import { FileText, LockKeyhole } from 'lucide-react'
import githubIcon from '@/assets/github.svg'
import { PdfUpload } from '@/components/pdf-upload'
import { ThemeToggle } from '@/components/theme-toggle'

export default function Home() {
  return (
    <>
      <header className="border-divider bg-surface border-b px-4 sm:px-6">
        <div className="mx-auto flex min-h-14 max-w-6xl items-center justify-between gap-3">
          <span className="flex items-center gap-2 text-sm font-semibold">
            <FileText className="text-accent size-4" aria-hidden="true" />
            ContractHero
          </span>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <a
              href="https://github.com/faizanbardai/ContractHero"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="GitHub repository (opens in a new tab)"
              title="GitHub repository"
              className="icon-control"
            >
              <span
                aria-hidden="true"
                className="size-4 shrink-0 bg-current mask-contain mask-center mask-no-repeat"
                style={{ maskImage: `url(${githubIcon.src})` }}
              />
            </a>
          </div>
        </div>
      </header>

      <PdfUpload>
        <h1 className="mb-4 text-2xl font-semibold tracking-tight sm:text-3xl">
          Extract text from a PDF
        </h1>
      </PdfUpload>

      <footer className="border-divider border-t px-4 py-3 sm:px-6">
        <p className="text-muted mx-auto flex max-w-6xl items-center gap-2 text-xs">
          <LockKeyhole className="size-3.5 shrink-0" aria-hidden="true" />
          Your PDF stays in your browser.
        </p>
      </footer>
    </>
  )
}
