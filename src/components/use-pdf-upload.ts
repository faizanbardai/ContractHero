'use client'

import {
  useCallback,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type KeyboardEvent,
} from 'react'
import { PDF_ACCEPT, PDF_VALIDATION_MESSAGES } from '@/constants/pdf'
import { validatePdf } from '@/helpers/validate-pdf'

export function usePdfUpload() {
  const inputRef = useRef<HTMLInputElement>(null)
  const dragDepth = useRef(0)
  const validationId = useRef(0)
  const [selectedPdf, setSelectedPdf] = useState<{
    file: File
    pageCount: number
  } | null>(null)
  const [validating, setValidating] = useState(false)
  const [dragActive, setDragActive] = useState(false)
  const [error, setError] = useState('')

  const chooseFile = useCallback(async (nextFile?: File) => {
    if (!nextFile) return
    const requestId = ++validationId.current
    setError('')
    setSelectedPdf(null)
    setValidating(true)

    try {
      const result = await validatePdf(nextFile)
      if (requestId !== validationId.current) return
      if (!result.valid) {
        setError(PDF_VALIDATION_MESSAGES[result.error])
        return
      }
      setSelectedPdf({ file: nextFile, pageCount: result.pageCount })
    } catch {
      if (requestId === validationId.current) {
        setError(PDF_VALIDATION_MESSAGES.UNKNOWN_ERROR)
      }
    } finally {
      if (requestId === validationId.current) setValidating(false)
    }
  }, [])

  function openPicker() {
    inputRef.current?.click()
  }

  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    chooseFile(event.currentTarget.files?.[0])
    event.currentTarget.value = ''
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      openPicker()
    }
  }

  function handleDragEnter(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    dragDepth.current += 1
    setDragActive(true)
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    dragDepth.current = Math.max(0, dragDepth.current - 1)
    if (dragDepth.current === 0) setDragActive(false)
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    dragDepth.current = 0
    setDragActive(false)
    chooseFile(event.dataTransfer.files[0])
  }

  function handleRemove() {
    validationId.current += 1
    setSelectedPdf(null)
    setValidating(false)
    setError('')
    if (inputRef.current) inputRef.current.value = ''
  }

  return {
    accept: PDF_ACCEPT,
    error,
    file: selectedPdf?.file ?? null,
    pageCount: selectedPdf?.pageCount ?? null,
    validating,
    dragActive,
    inputRef,
    openPicker,
    handleInputChange,
    handleKeyDown,
    handleDragEnter,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handleRemove,
  }
}
