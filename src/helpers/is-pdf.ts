import { PDF_MIME_TYPE } from '@/constants/pdf'

export function isPdf(file: File) {
  return file.type === PDF_MIME_TYPE || file.name.toLowerCase().endsWith('.pdf')
}
