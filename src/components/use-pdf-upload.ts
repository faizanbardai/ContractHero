'use client'

import {
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type KeyboardEvent,
} from 'react'
import { PDF_ACCEPT } from '@/constants/pdf'
import { isPdf } from '@/helpers/is-pdf'

export function usePdfUpload() {
  const inputRef = useRef<HTMLInputElement>(null)
  const dragDepth = useRef(0)
  const [file, setFile] = useState<File | null>(null)
  const [dragActive, setDragActive] = useState(false)
  const [error, setError] = useState('')

  function chooseFile(nextFile?: File) {
    setError('')
    if (!nextFile) return
    if (!isPdf(nextFile)) {
      setError('Please choose a PDF file.')
      return
    }
    setFile(nextFile)
  }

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
    setFile(null)
    setError('')
    if (inputRef.current) inputRef.current.value = ''
  }

  return {
    accept: PDF_ACCEPT,
    error,
    file,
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
