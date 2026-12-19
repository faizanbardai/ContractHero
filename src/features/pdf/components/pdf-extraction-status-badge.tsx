import {
  CircleAlert,
  CircleCheck,
  File,
  FileText,
  LoaderCircle,
  ScanText,
} from 'lucide-react'

const indicators = {
  extracted: {
    label: 'Extracted',
    Icon: CircleCheck,
    colors: 'bg-emerald-100 text-emerald-800',
  },
  embedded: {
    label: 'PDF.js',
    Icon: FileText,
    colors: 'bg-emerald-100 text-emerald-800',
  },
  ocr: {
    label: 'OCR',
    Icon: ScanText,
    colors: 'bg-violet-100 text-violet-800',
  },
  'no-text': {
    label: 'No text',
    Icon: File,
    colors: 'bg-slate-100 text-slate-700',
  },
  failed: {
    label: 'Failed',
    Icon: CircleAlert,
    colors: 'bg-red-100 text-red-800',
  },
  processing: {
    label: 'Processing',
    Icon: LoaderCircle,
    colors: 'bg-blue-100 text-blue-800',
  },
} as const

export function PdfExtractionStatusBadge({
  indicator,
}: {
  indicator: keyof typeof indicators
}) {
  const { label, Icon, colors } = indicators[indicator]

  return (
    <span
      className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${colors}`}
    >
      <Icon
        aria-hidden="true"
        className={`size-3.5 shrink-0 ${indicator === 'processing' ? 'motion-safe:animate-spin' : ''}`}
      />
      {label}
    </span>
  )
}
