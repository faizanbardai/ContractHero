import { Copy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { PDF_EXTRACTION_MESSAGES } from '@/constants/pdf'
import { copyText } from '@/helpers/copy-text'

export function CopyTextButton({
  text,
  label,
  accessibleLabel,
  variant = 'outline',
}: {
  text: string
  label: string
  accessibleLabel?: string
  variant?: 'outline' | 'ghost'
}) {
  const [status, setStatus] = useState<
    'idle' | 'copying' | 'copied' | 'failed'
  >('idle')

  useEffect(() => {
    if (status !== 'copied') return
    const timeout = window.setTimeout(() => setStatus('idle'), 2500)
    return () => window.clearTimeout(timeout)
  }, [status])

  async function handleCopy() {
    if (!text || status === 'copying') return
    setStatus('copying')

    try {
      await copyText(text)
      setStatus('copied')
    } catch {
      setStatus('failed')
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={handleCopy}
        disabled={!text}
        aria-disabled={status === 'copying' || undefined}
        aria-label={accessibleLabel}
        className={`inline-flex min-h-11 items-center gap-2 py-2 text-sm font-semibold text-neutral-900 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-wait ${
          variant === 'outline'
            ? 'rounded-full border border-neutral-300 bg-white px-3 enabled:hover:bg-neutral-50'
            : 'rounded-lg px-2 enabled:hover:bg-neutral-100 sm:px-3'
        }`}
      >
        <Copy className="size-4 shrink-0" aria-hidden="true" />
        {label}
      </button>
      <p role="status" className="order-last w-full text-sm empty:sr-only">
        {status === 'copied' && (
          <span className="text-emerald-700">Copied to clipboard.</span>
        )}
        {status === 'failed' && (
          <span className="text-red-700">
            {PDF_EXTRACTION_MESSAGES.COPY_FAILED}
          </span>
        )}
      </p>
    </>
  )
}
