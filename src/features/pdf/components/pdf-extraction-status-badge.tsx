import {
  CircleAlert,
  File,
  FileText,
  LoaderCircle,
  ScanText,
} from 'lucide-react'

const indicators = {
  embedded: {
    label: 'Embedded text',
    Icon: FileText,
    color: 'text-muted',
  },
  ocr: {
    label: 'OCR',
    Icon: ScanText,
    color: 'text-accent',
  },
  'no-text': {
    label: 'No text',
    Icon: File,
    color: 'text-muted',
  },
  failed: {
    label: 'Failed',
    Icon: CircleAlert,
    color: 'text-danger',
  },
  processing: {
    label: 'Processing',
    Icon: LoaderCircle,
    color: 'text-accent',
  },
} as const

export function PdfExtractionStatusBadge({
  indicator,
}: {
  indicator: keyof typeof indicators
}) {
  const { label, Icon, color } = indicators[indicator]

  return (
    <span
      className={`inline-flex w-fit items-center gap-1.5 text-xs font-medium ${color}`}
    >
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
      {label}
    </span>
  )
}
