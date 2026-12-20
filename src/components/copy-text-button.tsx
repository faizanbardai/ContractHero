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
        className={`button aria-disabled:cursor-wait ${
          variant === 'outline' ? 'button-outline' : 'button-ghost text-muted'
        }`}
      >
        <Copy className="size-4 shrink-0" aria-hidden="true" />
        {label}
      </button>
      <p role="status" className="order-last w-full text-sm empty:sr-only">
        {status === 'copied' && (
          <span className="text-success">Copied to clipboard.</span>
        )}
        {status === 'failed' && (
          <span className="text-danger">
            {PDF_EXTRACTION_MESSAGES.COPY_FAILED}
          </span>
        )}
      </p>
    </>
  )
}
